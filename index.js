import { ENGINES, normalizeMode, disabled, legacyRunning, settingsFor, saveMode, readOverview } from './core.mjs';
const R = globalThis.__biofusion_runtime__ ??= {started:false,active:'off',logs:[],attempted:false,stop:false};
const folder=decodeURIComponent(new URL('./',import.meta.url).pathname.split('/').filter(Boolean).at(-1));
const ctx=()=>globalThis.SillyTavern?.getContext?.()||globalThis.Luker?.getContext?.();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const by=id=>document.getElementById(id);
function log(s){R.logs.push(new Date().toLocaleTimeString()+' '+s);R.logs=R.logs.slice(-50);if(by('bf-log'))by('bf-log').textContent=R.logs.join('\n');console.info('[BioFusion]',s)}
function btn(label,fn){const n=el('button',label,'menu_button bf-btn');n.type='button';n.onclick=async()=>{n.disabled=true;try{await fn()}catch(e){log(String(e?.message||e))}finally{n.disabled=false}};return n}
function refresh(){
 const root=by('bf-roles');if(!root)return;
 const v=readOverview(ctx());root.replaceChildren();
 by('bf-chat').textContent=v.key?'当前聊天 · '+v.key:'没有可识别的聊天';
 by('bf-source').textContent='Bodycord：'+(v.sources.bodycord?'有存档':'无可读存档')+' ｜ BioTracker：'+(v.sources.biotracker?'有存档':'无可读存档');
 if(!v.rows.length)root.append(el('p','当前聊天没有可读角色。请先在原生面板建档。'));
 for(const row of v.rows){const item=el('div',undefined,'bf-role');item.append(el('strong',row.name),el('span',[row.bodycord.length?'Bodycord ×'+row.bodycord.length:'',row.biotracker.length?'BioTracker ×'+row.biotracker.length:''].filter(Boolean).join(' · ')));if(row.bodycord.length+row.biotracker.length>1)item.append(el('small','同名仅并列显示，未合并身份或数值'));root.append(item)}
 by('bf-time').textContent='Bodycord 虚拟日期：'+(v.time?.bodycord||'未读取')+'；BioTracker 累计分钟：'+(v.time?.biotracker??'未读取');
}
async function load(mode){
 if(mode==='off'||R.stop)return;
 if(R.attempted)throw Error('本页已有加载尝试，请刷新');
 if(legacyRunning(globalThis)||document.querySelector('.bodycord-drawer,#bs-biotracker-modal'))throw Error('检测到原版已运行，请禁用两个原版并刷新');
 R.attempted=true;
 const engine=ENGINES[mode];
 const css=el('link');css.rel='stylesheet';css.href=new URL(engine.css,import.meta.url).href;
 await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('样式加载超时')),12000);css.onload=()=>{clearTimeout(timer);resolve()};css.onerror=()=>{clearTimeout(timer);reject(Error('样式加载失败，请确认完整组装'))};document.head.append(css)});
 if(R.stop||disabled(ctx()?.extensionSettings,folder))return;
 R.active=mode;
 await import(new URL(engine.js,import.meta.url).href);
 log(engine.label+' 已加载，原生面板可能仍在初始化');
}
function openNative(){
 if(R.active==='bodycord'&&globalThis.__bodycord?.openTab){globalThis.__bodycord.openTab('status');return}
 if(R.active==='biotracker'){const entry=by('bs-biotracker-menu-item');if(entry){entry.click();return}}
 log('原生面板尚未就绪，请检查原版入口或控制台');
}
function mount(host){
 if(by('bf-root'))return;
 const root=el('section',undefined,'bf-root');root.id='bf-root';
 const panel=el('details');panel.open=true;panel.append(el('summary','BioFusion · 生理状态整合 v0.3.0'));
 const body=el('div',undefined,'bf-body');const status=el('p','启动中');status.id='bf-status';body.append(status);
 const choice=el('select');choice.id='bf-mode';
 for(const [k,v] of [['off','关闭'],...Object.entries(ENGINES).map(([k,v])=>[k,v.label])]){const o=el('option',v);o.value=k;choice.append(o)}
 choice.value=normalizeMode(settingsFor(ctx()).mode);
 const label=el('label','下次刷新运行的引擎');label.htmlFor=choice.id;body.append(label,choice);
 const actions=el('div',undefined,'bf-actions');actions.append(btn('保存模式（需刷新）',async()=>{const v=await saveMode(ctx(),choice.value);status.textContent='本页：'+(ENGINES[R.active]?.label||'关闭')+'；下次：'+(ENGINES[v]?.label||'关闭');log('已请求保存；结束推演并确认保存后刷新')}),btn('打开原生面板',openNative),btn('刷新角色概览',refresh));body.append(actions,el('small','请勿同时运行旧插件。两套存档独立，切换不会自动转换。'));
 const roles=el('details');roles.open=true;roles.append(el('summary','当前聊天 · 统一角色概览'));
 for(const id of ['bf-chat','bf-source','bf-time','bf-roles']){const node=el(id==='bf-roles'?'div':'p');node.id=id;roles.append(node)}body.append(roles);
 const logs=el('details');logs.append(el('summary','运行日志'));const pre=el('pre',R.logs.join('\n'));pre.id='bf-log';logs.append(pre);body.append(logs);
 panel.append(body);root.append(panel);host.append(root);refresh();
}
async function boot(){
 if(R.started)return;R.started=true;
 let host;
 for(let i=0;i<120;i++){host=document.querySelector('#extensions_settings2,#extensions_settings');if(host&&ctx()?.extensionSettings)break;await sleep(500)}
 if(!host||!ctx()?.extensionSettings){log('宿主未就绪');return}
 mount(host);
 const c=ctx(),source=c?.eventSource,events=c?.eventTypes||c?.event_types||{};
 let refreshTimer;
 for(const k of ['CHAT_CHANGED','MESSAGE_RECEIVED','MESSAGE_EDITED','MESSAGE_DELETED','GENERATION_ENDED']){
  if(events[k]&&source?.on){source.on(events[k],()=>{clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(!R.stop)refresh()},300)})}
 }
 try{await sleep(1000);if(disabled(ctx()?.extensionSettings,folder)||R.stop){by('bf-status').textContent='已禁用';return}
 await load(normalizeMode(settingsFor(ctx()).mode));by('bf-status').textContent='本页：'+(ENGINES[R.active]?.label||'关闭');refresh()
 }catch(e){by('bf-status').textContent='启动异常，请检查日志';log(String(e?.message||e))}
}
export async function onDisable(){
 R.stop=true;
 if(R.active==='bodycord'){try{const m=await import('./bodycord-entry.js');await m.onDisable?.()}catch(e){log(String(e?.message||e))}}
 if(R.active==='biotracker'){
  try{const c=ctx();for(const k of ['bs_biotracker_mainflow','bs_biotracker_mainflow_cues'])c?.setExtensionPrompt?.(k,'',1,1,false)}catch(e){log(String(e?.message||e))}
 }
 log('已请求禁用；必须刷新后才算完全停止，刷新前不要生成正文');
 if(by('bf-status'))by('bf-status').textContent='已禁用，必须刷新';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void boot(),{once:true});else void boot();
