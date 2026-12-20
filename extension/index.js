import { ENGINES, normalizeMode, disabled, legacyRunning, settingsFor, saveMode, readOverview, linksFor, changeLink, sourceRecords, validateApi } from './core.mjs';
import {planFor} from './gate.mjs';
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
 const c=ctx(),v=readOverview(c);root.replaceChildren();
 by('bf-chat').textContent=v.key?'当前聊天 · '+v.key:'没有可识别的聊天';
 by('bf-source').textContent='Bodycord：'+(v.sources.bodycord?'有存档':'无可读存档')+' ｜ BioTracker：'+(v.sources.biotracker?'有存档':'无可读存档');
 if(!v.rows.length)root.append(el('p','当前聊天没有可读角色。请先在原生面板建档。'));
 for(const row of v.rows){const item=el('div',undefined,'bf-role');item.append(el('strong',row.name),el('span',[row.bodycord.length?'Bodycord ×'+row.bodycord.length:'',row.biotracker.length?'BioTracker ×'+row.biotracker.length:''].filter(Boolean).join(' · ')));if(row.bodycord.length+row.biotracker.length>1)item.append(el('small','同名仅并列显示，未合并身份或数值'));root.append(item)}
 renderLinks(c);
 by('bf-time').textContent='Bodycord 虚拟日期：'+(v.time?.bodycord||'未读取')+'；BioTracker 累计分钟：'+(v.time?.biotracker??'未读取');
}
async function load(mode){
 if(mode==='off'||R.stop)return;
 if(R.attempted)throw Error('本页已有加载尝试，请刷新');
 if(legacyRunning(globalThis)||document.querySelector('.bodycord-drawer,#bs-biotracker-modal'))throw Error('检测到原版已运行，请禁用两个原版并刷新');
 R.attempted=true;
 const saved=settingsFor(ctx());
 R.plan=planFor(mode,saved.primary);
 R.allowSecondaryManual=saved.allowSecondaryManual===true;
 for(const name of R.plan.engines){
  if(R.stop||disabled(ctx()?.extensionSettings,folder))return;
  const engine=ENGINES[name];
  const css=el('link');css.rel='stylesheet';css.href=new URL(engine.css,import.meta.url).href;
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('样式加载超时')),12000);css.onload=()=>{clearTimeout(timer);resolve()};css.onerror=()=>{clearTimeout(timer);reject(Error('样式加载失败，请确认完整组装'))};document.head.append(css)});
  if(R.stop||disabled(ctx()?.extensionSettings,folder))return;
  await import(new URL(engine.js,import.meta.url).href);
  log(engine.label+' 模块已加载');
 }
 R.active=mode;
 document.body.classList.toggle('bf-fusion-active',mode==='fusion');
}
function openNative(name){
 if(!R.plan?.engines.includes(name)){log('请先选择包含此引擎的模式并刷新');return}
 if(name==='bodycord'&&globalThis.__bodycord?.openTab){globalThis.__bodycord.openTab('status');return}
 if(name==='biotracker'&&globalThis.__biofusion_open_biotracker__){globalThis.__biofusion_open_biotracker__();return}
 log('原生面板尚未就绪，请检查控制台');
}
function selectRecords(items){const n=el('select');const blank=el('option','选择角色');blank.value='';n.append(blank);for(const x of items){const o=el('option',x.name+' ['+x.id+']');o.value=x.id;n.append(o)}return n}
function recordText(rec,source){
 if(!rec)return '源档案不可用';
 if(source==='bodycord')return [rec.stage,rec.detail].filter(Boolean).join(' · ')||'未记录';
 return [rec.stage,rec.race,rec.days==null?'':'阶段天数 '+rec.days,rec.vitality==null?'':'活力 '+rec.vitality,rec.stress==null?'':'压力 '+rec.stress].filter(Boolean).join(' · ')||'未记录';
}
function renderLinks(c){
 const box=by('bf-links');if(!box)return;
 const records=sourceRecords(c), links=linksFor(c);
 box.replaceChildren();
 for(const pair of links){
  const a=records.bodycord.find(x=>x.id===pair.b),b=records.biotracker.find(x=>x.id===pair.s);
  const row=el('div',undefined,'bf-role');
  row.append(el('strong',(a?.name||pair.b)+' ↔ '+(b?.name||pair.s)),el('span','Bodycord：'+recordText(a,'bodycord')),el('span','BioTracker：'+recordText(b,'biotracker')),btn('解除关联',async()=>{if(ctx()!==c&&String(ctx()?.chatId)!==String(c?.chatId))throw Error('聊天已切换');await changeLink(ctx(),pair.b,pair.s,true);refresh()}));
  box.append(row);
 }
 const a=selectRecords(records.bodycord),b=selectRecords(records.biotracker);
 const key=readOverview(c).key;
 box.append(el('small','手动关联两个角色身份；原始数值和计算口径分别保留。'),a,b,btn('关联选中角色',async()=>{if(!a.value||!b.value)throw Error('请选择两边的角色');if(readOverview(ctx()).key!==key)throw Error('聊天已切换，请刷新');await changeLink(ctx(),a.value,b.value);refresh()}));
}
async function applySharedApi(){
 if(R.lease)throw Error('推演进行中，请结束后再修改接口');
 if(R.active!=='fusion')throw Error('请先启动双面板融合模式');
 const keyInput=by('bf-api-key'), cfg=validateApi(by('bf-api-url').value,by('bf-api-model').value,keyInput.value);
 if(!globalThis.confirm('将覆盖两个引擎当前选用的 OpenAI 兼容接口地址、密钥和模型。旧的其他渠道保留，空密钥也会覆盖。是否继续？'))return;
 const B=await import('./src/settings.js'), S=await import('./scripts/state.js');
 const bs=B.settings(),channel=B.currentApi(),ss=S.getSettings(ctx());
 if(!channel||!ss)throw Error('引擎设置不可用');
 const oldB={baseUrl:channel.baseUrl,apiKey:channel.apiKey,model:channel.model},oldMode=bs.api.mode,oldS={apiUrl:ss.apiUrl,apiKey:ss.apiKey,model:ss.model,apiFormat:ss.apiFormat};
 try{Object.assign(channel,{baseUrl:cfg.base,apiKey:cfg.key,model:cfg.model});bs.api.mode='own';
 Object.assign(ss,{apiUrl:cfg.base,apiKey:cfg.key,model:cfg.model,apiFormat:'openai_compat'});B.save();await S.saveSettings(ctx());keyInput.value='';log('已将统一接口写入两个引擎当前配置；请确认原生界面及连接测试')}
 catch(e){Object.assign(channel,oldB);bs.api.mode=oldMode;Object.assign(ss,oldS);try{B.save();await S.saveSettings(ctx())}catch{}throw Error('接口同步失败，已尝试恢复原配置')}
}
function mount(host){
 if(by('bf-root'))return;
 const root=el('section',undefined,'bf-root');root.id='bf-root';
 const panel=el('details');panel.open=true;panel.append(el('summary','BioFusion · 生理状态整合 v0.4.0'));
 const body=el('div',undefined,'bf-body');const status=el('p','启动中');status.id='bf-status';body.append(status);
 const choice=el('select');choice.id='bf-mode';
 for(const [k,v] of [['off','关闭'],['fusion','双面板融合'],...Object.entries(ENGINES).map(([k,v])=>[k,v.label])]){const o=el('option',v);o.value=k;choice.append(o)}
 choice.value=normalizeMode(settingsFor(ctx()).mode);
 const label=el('label','下次刷新运行模式');label.htmlFor=choice.id;body.append(label,choice);
 const primary=el('select');for(const [k,v] of Object.entries(ENGINES)){const o=el('option',v.label);o.value=k;primary.append(o)}primary.value=settingsFor(ctx()).primary==='bodycord'?'bodycord':'biotracker';body.append(el('label','融合模式主引擎（自动追踪及注入）'),primary);
 const manual=el('input');manual.type='checkbox';manual.checked=settingsFor(ctx()).allowSecondaryManual===true;const manualLabel=el('label','允许副引擎独立手动推演（不同存档）');manualLabel.prepend(manual);body.append(manualLabel);
 const actions=el('div',undefined,'bf-actions');actions.append(btn('保存模式（需刷新）',async()=>{const st=settingsFor(ctx()),old={primary:st.primary,allowSecondaryManual:st.allowSecondaryManual};st.primary=primary.value;st.allowSecondaryManual=manual.checked;let v;try{v=await saveMode(ctx(),choice.value)}catch(e){Object.assign(st,old);throw e}status.textContent='本页：'+(R.active==='fusion'?'双面板融合 · 主 '+R.plan?.primary:ENGINES[R.active]?.label||'关闭')+'；下次：'+(v==='fusion'?'双面板融合':ENGINES[v]?.label||'关闭');log('已请求保存；结束推演并确认保存后刷新')}),btn('Bodycord 面板',()=>openNative('bodycord')),btn('BioTracker 面板',()=>openNative('biotracker')),btn('刷新角色概览',refresh));body.append(actions,el('small','请勿同时运行旧插件。主引擎负责自动追踪和提示词；副引擎保留原生功能与独立存档。'));
 const roles=el('details');roles.open=true;roles.append(el('summary','当前聊天 · 统一角色概览'));
 for(const id of ['bf-chat','bf-source','bf-time','bf-roles']){const node=el(id==='bf-roles'?'div':'p');node.id=id;roles.append(node)}body.append(roles);
 const linking=el('details');linking.append(el('summary','角色身份关联与状态对照'));const linkBox=el('div');linkBox.id='bf-links';linking.append(linkBox);body.append(linking);
 const api=el('details');api.append(el('summary','统一 OpenAI 兼容 API'));for(const [id,label,type] of [['bf-api-url','Base URL','url'],['bf-api-model','模型','text'],['bf-api-key','API Key（不会在日志显示）','password']]){const inp=el('input');inp.id=id;inp.type=type;inp.autocomplete='off';api.append(el('label',label),inp)}api.append(btn('同步到两套当前配置',applySharedApi));body.append(api);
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
 await load(normalizeMode(settingsFor(ctx()).mode));by('bf-status').textContent='本页：'+(R.active==='fusion'?'双面板融合 · 主 '+R.plan?.primary:ENGINES[R.active]?.label||'关闭');refresh()
 }catch(e){by('bf-status').textContent='启动异常，请检查日志';log(String(e?.message||e))}
}
export async function onDisable(){
 R.stop=true;
 if(R.plan?.engines.includes('bodycord')){try{const m=await import('./bodycord-entry.js');await m.onDisable?.()}catch(e){log(String(e?.message||e))}}
 if(R.plan?.engines.includes('biotracker')){
  try{const c=ctx();const api=await import('./scripts/api.js');api.abortActiveApiRequests();const tracker=await import('./scripts/tracker.js');clearInterval(globalThis[tracker.POLL_RUNTIME_KEY]);for(const k of ['bs_biotracker_mainflow','bs_biotracker_mainflow_cues'])c?.setExtensionPrompt?.(k,'',1,1,false)}catch(e){log(String(e?.message||e))}
 }
 log('已请求禁用；必须刷新后才算完全停止，刷新前不要生成正文');
 if(by('bf-status'))by('bf-status').textContent='已禁用，必须刷新';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void boot(),{once:true});else void boot();
