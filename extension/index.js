import {normalizePromptRatio,promptRatio} from './prompt-budget.mjs';
import { ENGINES, normalizeMode, disabled, legacyRunning, settingsFor, saveMode, readOverview, linksFor, changeLink, sourceRecords, validateApi, effectiveLinks, bodyCandidates } from './core.mjs';
import {planFor} from './gate.mjs';
import {captureTicket,coordinate,shouldFollow,sameTicket,continuesTicket} from './coordinator.mjs';
import {captureClock,successfulRound} from './clock-sync.mjs';
import {saveNotice,isSaveAction} from './save-notice.mjs';
import {mountActivity,trackActivity,taskLabel} from './activity.mjs';
import {syncClock} from './clock-runtime.mjs';
import {mountExtensionDrawer} from './drawer.mjs';
import {fieldRow,checkRow} from './form-layout.mjs';
import {savedConnection,independentDraft,cleanModels,safeApiError,hostBodyCompletion,requestMode} from './connections.mjs';
import {normalizeTheme,palette,hostTokens,compactChatName} from './theme.mjs';
import {GROUPS,LEGACY_GROUPS,resolvePage,snapBall,combinedRoles,showCompatReturn} from './navigation.mjs';
import {WORK_PAGES} from './workbench.mjs';
import {createWorkbench} from './workbench-ui.mjs';
import {syncLaborPrompt} from './labor-story.mjs';
const R = globalThis.__biofusion_runtime__ ??= {started:false,active:'off',logs:[],attempted:false,stop:false};
const folder=decodeURIComponent(new URL('./',import.meta.url).pathname.split('/').filter(Boolean).at(-1));
const ctx=()=>globalThis.SillyTavern?.getContext?.()||globalThis.Luker?.getContext?.();
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n};
const by=id=>document.getElementById(id);
function log(s){R.logs.push(new Date().toLocaleTimeString()+' '+s);R.logs=R.logs.slice(-50);if(by('bf-log'))by('bf-log').textContent=R.logs.join('\n');console.info('[BioFusion]',s)}
function btn(label,fn){const n=el('button',label,'bf-btn');n.type='button';n.onclick=async()=>{n.disabled=true;try{const task=taskLabel(label);if(task)await trackActivity(R,task,fn,20);else await fn()}catch(e){const msg=safeApiError(e,R.connection?.key);log(msg);if(isSaveAction(label))saveNotice(document,msg,{kind:'error'})}finally{n.disabled=false}};return n}
let workbench;
function refreshLaborPrompt(){try{syncLaborPrompt(ctx,R)}catch(e){log('分娩剧情注入失败：'+safeApiError(e,R.connection?.key))}}
function refresh(update=true){const c=ctx();refreshLaborPrompt();if(by('bf-links'))renderLinks(c);if(update&&!by('bf-window')?.hidden)workbench?.refreshData();}
async function load(mode){
 if(mode==='off'||R.stop)return;
 if(R.attempted)throw Error('本页已有加载尝试，请刷新');
 if(legacyRunning(globalThis)||document.querySelector('.bodycord-drawer,#bs-biotracker-modal'))throw Error('检测到原版已运行，请禁用两个原版并刷新');
 R.attempted=true;
 const saved=settingsFor(ctx());
 R.connection=savedConnection(saved.connection);
 R.plan=planFor('fusion',saved.primary||(mode==='bodycord'?'bodycord':'biotracker'));
 R.allowSecondaryManual=saved.allowSecondaryManual===true;
 R.autoBoth=saved.autoBoth===true;
 R.autoClock=saved.autoClock!==false;
 const hostApi=await import('./scripts/host.js');R.trackerKey=hostApi.getHostChatId;
 for(const name of R.plan.engines){
  if(R.stop||disabled(ctx()?.extensionSettings,folder))return;
  const engine=ENGINES[name];
  const css=el('link');css.rel='stylesheet';css.href=new URL(engine.css,import.meta.url).href;
  await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('样式加载超时')),12000);css.onload=()=>{clearTimeout(timer);resolve()};css.onerror=()=>{clearTimeout(timer);reject(Error('样式加载失败，请确认完整组装'))};document.head.append(css)});
  if(R.stop||disabled(ctx()?.extensionSettings,folder))return;
  await import(new URL(engine.js,import.meta.url).href);
  log(engine.label+' 模块已加载');
 }
 R.active='fusion';
}
function selectRecords(items){const n=el('select');const blank=el('option','选择角色');blank.value='';n.append(blank);for(const x of items){const o=el('option',x.name+' ['+x.id+']');o.value=x.id;n.append(o)}return n}
function recordText(rec,source){
 if(!rec)return '源档案不可用';
 if(source==='bodycord')return [rec.stage,rec.detail].filter(Boolean).join(' · ')||'未记录';
 return [rec.stage,rec.days==null?'':'阶段天数 '+rec.days,rec.vitality==null?'':'活力 '+rec.vitality,rec.stress==null?'':'压力 '+rec.stress].filter(Boolean).join(' · ')||'未记录';
}
function renderLinks(c){
 const box=by('bf-links');if(!box)return;
 const records=sourceRecords(c), links=linksFor(c);
 box.replaceChildren();
 for(const pair of links){
  const a=records.bodycord.find(x=>x.id===pair.b),b=records.biotracker.find(x=>x.id===pair.s);
  const row=el('div',undefined,'bf-role');
  row.append(el('strong',(a?.name||pair.b)+' ↔ '+(b?.name||pair.s)),el('span','Bodycord：'+recordText(a,'bodycord')),el('span','BioTracker：'+recordText(b,'biotracker')),btn('解除关联',async()=>{if(ctx()!==c&&String(ctx()?.chatId)!==String(c?.chatId))throw Error('聊天已切换');await changeLink(ctx(),pair.b,pair.s,true);saveNotice(document,'人物关联已解除');refresh()}));
  box.append(row);
 }
 const a=selectRecords(bodyCandidates(c)),b=selectRecords(records.biotracker);
 const key=readOverview(c).key;
 box.append(el('small','选择历史周期档案与已注册人物关联。未注册档案不会进入总览或追踪。'),a,b,btn('关联选中角色',async()=>{if(!a.value||!b.value)throw Error('请选择两边的角色');if(readOverview(ctx()).key!==key)throw Error('聊天已切换，请刷新');await changeLink(ctx(),a.value,b.value);saveNotice(document,'人物关联已保存');refresh()}));
}
function apiStatus(message){const n=by('bf-api-status');if(n)n.textContent=message;}
function draftApi(requireModel=true){return independentDraft(by('bf-api-url').value,by('bf-api-model').value,by('bf-api-key').value,requireModel,by('bf-api-allow-http').checked)}
function draftNative(c){return {baseUrl:c.base,model:c.model,apiKey:c.key,apiMode:requestMode(c),timeoutSec:45,jsonMode:false,maxTokens:64,noThink:false}}
function renderConnectionMode(){
 const source=by('bf-api-source').value;
 by('bf-api-independent').hidden=source!=='independent';
 by('bf-api-host').hidden=source!=='host';
 by('bf-api-legacy').hidden=source!=='legacy';
 if(source==='host')void updateHostDescription();
}
async function updateHostDescription(){
 const n=by('bf-api-host');if(!n)return;
 try{const A=await import('./scripts/api.js');const info=A.describeHostChatConnection();n.textContent='当前主 API：'+[info.sourceLabel,info.model].filter(Boolean).join(' · ')+'（随酒馆设置变化）';if(!info.model)n.textContent='使用酒馆当前主连接，模型由酒馆管理。'}
 catch{n.textContent='使用酒馆当前主连接，模型由酒馆管理。'}
}
function resetModelList(){
 const list=by('bf-api-model-list');list.replaceChildren();const first=el('option','选择已拉取的模型');first.value='';list.append(first);list.disabled=true;
}
async function fetchFusionModels(){
 let c;try{c=draftApi(false);apiStatus('正在拉取模型…');resetModelList();
 const A=await import('./src/api.js'), result=await A.listModels(draftNative(c));
 if(by('bf-api-source').value!=='independent'||draftApi(false).base!==c.base||draftApi(false).key!==c.key||draftApi(false).allowHttp!==c.allowHttp){apiStatus('配置已变化，请重新拉取');return}
 if(!result.ok)throw Error(result.error||'模型列表不可用');
 const models=cleanModels(result.models);if(!models.length)throw Error('未返回可选模型');
 const list=by('bf-api-model-list');for(const model of models){const o=el('option',model);o.value=model;list.append(o)}
 list.disabled=false;list.value=models.includes(by('bf-api-model').value)?by('bf-api-model').value:'';
 if(models.length===1&&!by('bf-api-model').value){list.value=models[0];by('bf-api-model').value=models[0]}
 apiStatus('已获取 '+models.length+' 个模型（'+(result.via==='backend'?'酒馆后端转发':'浏览器直连')+'），请选择或手填。');
 }catch(e){apiStatus('拉取失败：'+safeApiError(e,c?.key)+'；可手动填写模型。')}
}
async function testFusionConnection(){
 let c;try{
 const source=by('bf-api-source').value;apiStatus('正在测试连接…');
 if(source==='host'){
  const result=await hostBodyCompletion(ctx(),[{role:'system',content:'Reply only OK.'},{role:'user',content:'OK'}]);
  if(!result.ok)throw Error(result.error);
 }else if(source==='independent'){
  c=draftApi();const A=await import('./src/api.js');const result=await A.chatCompletion([{role:'system',content:'Reply only OK.'},{role:'user',content:'OK'}],{cfg:draftNative(c),jsonMode:false});if(!result.ok)throw Error(result.error);
 }else throw Error('请选择连接模式');
 apiStatus('连接测试成功（收到回复）');
 }catch(e){apiStatus('连接测试失败：'+safeApiError(e,c?.key))}
}
async function applySharedApi(){
 if(R.lease)throw Error('推演进行中，请结束后再修改接口');
 const c=ctx(),st=settingsFor(c),old=st.connection,prior=savedConnection(old),source=by('bf-api-source').value;
 let next;try{
 next=source==='independent'?draftApi():{...prior,source};
 if(source==='legacy')throw Error('请选择主 API 或独立 API');
 st.connection=next;await c.saveSettingsDebounced();R.connection=savedConnection(next);
 apiStatus('已保存 · '+(source==='host'?'酒馆主 API':'BioFusion 独立 API')+' · 下次请求生效');log('已保存 BioFusion 连接模式：'+source);saveNotice(document,'API 设置已应用，下次请求生效',{kind:'pending'});
 }catch(e){st.connection=old;const msg=safeApiError(e,next?.key);apiStatus('保存失败：'+msg);saveNotice(document,msg,{kind:'error'});}
}
let page='overview',navToken=0;
function applyTheme(){if(R.stop)return;let mode='host';try{mode=normalizeTheme(settingsFor(ctx()).themeMode)}catch{}const result=palette(mode,hostTokens(getComputedStyle(document.body),matchMedia('(prefers-color-scheme: dark)').matches));for(const n of [by('bf-window'),by('bf-fab'),by('bf-task-notice')])if(n){for(const [k,v] of Object.entries(result.vars))if(n.style.getPropertyValue(k)!==v)n.style.setProperty(k,v);n.dataset.bfScheme=result.dark?'dark':'light';n.dataset.bfTheme=mode;}}

function fitWindow(){const shell=by('bf-window');if(!shell||shell.hidden)return;const v=window.visualViewport,w=v?.width||innerWidth,h=v?.height||innerHeight,x=v?.offsetLeft||0,y=v?.offsetTop||0;const mobile=w<=720;shell.dataset.bfMobile=mobile?'true':'false';const width=mobile?w:Math.min(1050,w-16),height=mobile?h:Math.min(780,h-16);Object.assign(shell.style,{position:'fixed',left:Math.max(0,x+(w-width)/2)+'px',top:Math.max(0,y+(h-height)/2)+'px',width:Math.max(0,width)+'px',height:Math.max(0,height)+'px',right:'auto',bottom:'auto',margin:'0'});}

function showWindow(){
 if(R.stop)return;
 const shell=by('bf-window');if(!shell)return;
 shell.hidden=false;document.body.classList.add('bf-window-open');applyTheme();fitWindow();by('bf-fab')?.setAttribute('aria-expanded','true');void navigate(page);
}
function hideWindow(){
 const shell=by('bf-window');if(shell)shell.hidden=true;document.body.classList.remove('bf-window-open');
 by('bf-fab')?.setAttribute('aria-expanded','false');
}
function toggleWindow(){by('bf-window')?.hidden?showWindow():hideWindow()}
async function navigate(id){
 const route=resolvePage(id),token=++navToken;page=route.id;
 for(const n of document.querySelectorAll('#bf-nav [data-page]')){const active=n.dataset.page===page;n.classList.toggle('active',active);n.setAttribute('aria-current',active?'page':'false')}
 const sel=by('bf-nav-select');if(sel)sel.value=route.slot==='local'?page:'compat';
 const title=[...GROUPS,...LEGACY_GROUPS].flatMap(g=>g.items).find(x=>x[0]===page)?.[1]||'总览';by('bf-page-title').textContent=title;
 for(const key of ['local','bodycord','biotracker'])by('bf-slot-'+key).hidden=key!==route.slot;
 for(const n of document.querySelectorAll('#bf-slot-local > [data-section]'))n.hidden=n.dataset.section!==page;
 const message=by('bf-page-message');message.hidden=true;const backButton=by('bf-compat-back');if(backButton){const visible=showCompatReturn(route);backButton.hidden=!visible;backButton.style.setProperty('display',visible?'inline-flex':'none','important');}
 if(route.slot==='local'){await workbench?.render(page);return}
 void workbench?.render(page);
 if(!R.plan?.engines.includes(route.slot)){message.hidden=false;message.textContent='功能尚未启用，请在统一设置启用并刷新。';return}
 for(let i=0;i<35;i++){
  if(token!==navToken||R.stop)return;
  const open=route.slot==='bodycord'?globalThis.__biofusion_body_page__:globalThis.__biofusion_tracker_page__;
  if(typeof open==='function'){
   try{const ok=await open(route.view,route.sub);if(token!==navToken)return;if(ok!==false)return}catch(e){log(String(e?.message||e));break}
  }
  await sleep(200);
 }
 if(token!==navToken)return;
 message.hidden=false;message.textContent='功能页尚未就绪，请检查日志或刷新。';
}
const ticket=()=>{const c=ctx(),t=captureTicket(c);return t?{...t,clock:captureClock(c)}:null};
function engineAction(name,auto=false){
 const fn=name==='bodycord'?globalThis.__biofusion_body_run__:globalThis.__biofusion_tracker_run__;
 if(typeof fn!=='function')throw Error('模块尚未就绪：'+name);
 return fn(auto);
}
function reportResults(rows){
 for(const row of rows){const name=row.engine==='bodycord'?'周期':'健康',result=row.result;const reason=row.error||row.reason||result?.error||result?.reason;
 if(row.error||row.skipped||result?.skipped||result?.ok===false||!result)log(name+'：未完成'+(reason?' · '+safeApiError(reason,R.connection?.key):''));
 else log(name+'：推演结束'+(result.cached?'（已存在记录）':''));}
}
async function runPrimary(){
 if(R.active!=='fusion'||R.lease||R.coordination||R.clockSync)throw Error('引擎未就绪或正在推演');
 const primary=R.plan.primary,secondary=primary==='bodycord'?'biotracker':'bodycord';
 log('开始联合手动推演');
 return trackActivity(R,'联合推演',async()=>{const before=ticket();const results=await coordinate(R,before,ticket,[primary,secondary],name=>engineAction(name,false));reportResults(results);if(successfulRound(primary,results[0]?.result))await syncClock(R,before,ticket,ctx,primary,results,log);refresh()},5);
}
globalThis.__biofusion_ticket__=ticket;
globalThis.__biofusion_after_primary__=async(engine,result,before)=>{
 if(R.stop||R.coordination||R.clockSync||R.plan?.primary!==engine||!successfulRound(engine,result))return;
 const secondary=engine==='bodycord'?'biotracker':'bodycord';const rows=[{engine,result}];
 try{const latest=ticket();if(!continuesTicket(before,latest))return;if(shouldFollow(R,engine,result)){if(sameTicket(before,latest)){const follow=await coordinate(R,before,ticket,[secondary],name=>engineAction(name,true));rows.push(...follow);reportResults(follow)}else log('后台追踪已完成原楼层；新增正文不抢占，未开始的次级推演留待下一次自动追踪')}await syncClock(R,before,ticket,ctx,engine,rows,log);refresh()}
 catch(e){log('联合自动推演或时间同步未继续：'+safeApiError(e,R.connection?.key))}
};
function mountFloating(){
 if(R.stop)return;
 let ball=by('bf-fab');
 if(!ball){
  ball=el('button',undefined,'bf-fab');ball.id='bf-fab';ball.type='button';ball.title='BioFusion · 生理状态';ball.setAttribute('aria-label','打开 BioFusion');ball.setAttribute('aria-expanded','false');
  const icon=el('i',undefined,'fa-solid fa-heart-pulse');icon.setAttribute('aria-hidden','true');ball.append(icon);document.body.append(ball);
  let pos={edge:'right',y:.72};try{const p=JSON.parse(localStorage.getItem('biofusion-fab-position')||'null');if(p&&['left','right'].includes(p.edge)&&Number.isFinite(p.y))pos={edge:p.edge,y:Math.max(0,Math.min(1,p.y))}}catch{}
  const place=()=>{if(ball.classList.contains('dragging'))return;ball.dataset.edge=pos.edge;ball.style.left=pos.edge==='left'?'0px':Math.max(0,innerWidth-ball.offsetWidth)+'px';ball.style.top=Math.round(pos.y*Math.max(0,innerHeight-ball.offsetHeight))+'px'};
  let drag=null,ignore=false;
  ball.addEventListener('pointerdown',e=>{if(e.button!==0)return;const rect=ball.getBoundingClientRect();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top,moved:false};ball.setPointerCapture?.(e.pointerId)});
  ball.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;if(!drag.moved&&Math.hypot(dx,dy)<6)return;drag.moved=true;ball.classList.add('dragging');ball.style.left=Math.max(0,Math.min(innerWidth-ball.offsetWidth,drag.left+dx))+'px';ball.style.top=Math.max(0,Math.min(innerHeight-ball.offsetHeight,drag.top+dy))+'px'});
  const finish=(e,cancel=false)=>{if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved;drag=null;ball.classList.remove('dragging');if(moved){ignore=true;if(!cancel){pos=snapBall(parseFloat(ball.style.left),parseFloat(ball.style.top),innerWidth,innerHeight,ball.offsetWidth);try{localStorage.setItem('biofusion-fab-position',JSON.stringify(pos))}catch{}}place();setTimeout(()=>ignore=false,350)}};
  ball.addEventListener('pointerup',e=>finish(e));ball.addEventListener('pointercancel',e=>finish(e,true));ball.addEventListener('click',()=>{if(!ignore)toggleWindow()});
  window.addEventListener('resize',place);place();
 }
 const menu=by('extensionsMenu');
 if(menu&&!by('bf-wand')){
  const item=el('div',undefined,'list-group-item flex-container flexGap5 interactable');item.id='bf-wand';item.tabIndex=0;item.setAttribute('role','button');
  item.append(el('i',undefined,'fa-fw fa-solid fa-heart-pulse extensionsMenuExtensionButton'),el('span','BioFusion 生理状态'));
  item.onclick=toggleWindow;item.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleWindow()}};menu.append(item);
  const wand=by('extensionsMenuButton');if(wand&&getComputedStyle(wand).display==='none')wand.style.display='flex';
 }
}
function mount(host){
 if(by('bf-window'))return;
 mountExtensionDrawer(document,host,showWindow);
 const shell=el('section',undefined,'bf-window');shell.id='bf-window';shell.hidden=true;shell.setAttribute('role','dialog');shell.setAttribute('aria-label','BioFusion 生理状态');shell.setAttribute('data-tt-mobile-surface','fullscreen-window');
 const head=el('header',undefined,'bf-head');const brand=el('div',undefined,'bf-brand');brand.append(el('strong','BioFusion'),el('small','v0.9.20 · 生理状态'));const actions=el('div',undefined,'bf-head-actions');const run=btn('推演',runPrimary);run.classList.add('bf-primary');run.title='立即推演';const close=btn('×',hideWindow);close.classList.add('bf-close');close.title='关闭';close.setAttribute('aria-label','关闭窗口');actions.append(run,close);head.append(brand,actions);shell.append(head);
 const select=el('select',undefined,'bf-nav-select');select.id='bf-nav-select';select.setAttribute('aria-label','切换功能');
 const layout=el('div',undefined,'bf-layout'),nav=el('nav',undefined,'bf-nav');nav.id='bf-nav';
 for(const group of GROUPS){const block=el('details');block.open=group.label==='角色';block.append(el('summary',group.label));const opt=el('optgroup');opt.label=group.label;for(const [id,label] of group.items){const n=btn(label,()=>navigate(id));n.dataset.page=id;block.append(n);const o=el('option',label);o.value=id;opt.append(o)}nav.append(block);select.append(opt)}
 select.onchange=()=>void navigate(select.value);shell.append(select);
 const main=el('main',undefined,'bf-main');const title=el('h3','状态总览','bf-page-title');title.id='bf-page-title';main.append(title);const back=btn('返回高级兼容工具',()=>navigate('compat'));back.id='bf-compat-back';back.hidden=true;back.style.setProperty('display','none','important');main.append(back);
 const msg=el('p');msg.id='bf-page-message';msg.hidden=true;main.append(msg);
 const local=el('div',undefined,'bf-slot bf-local');local.id='bf-slot-local';
 for(const id of WORK_PAGES){const section=el('section',undefined,'bf-section bf-workbench');section.id='bf-work-'+id;section.dataset.section=id;section.hidden=id!=='overview';local.append(section)}
 const settings=el('section',undefined,'bf-section');settings.dataset.section='settings';settings.hidden=true;
 const status=el('p','启动中');status.id='bf-status';settings.append(status);
 const st=settingsFor(ctx());const theme=el('select');theme.id='bf-theme-mode';for(const [v,label] of [['host','跟随酒馆当前主题'],['light','浅色'],['dark','深色']]){const option=el('option',label);option.value=v;theme.append(option)}theme.value=normalizeTheme(st.themeMode);settings.append(fieldRow(document,'主题模式',theme));theme.onchange=async()=>{const current=settingsFor(ctx()),old=current.themeMode;current.themeMode=normalizeTheme(theme.value);applyTheme();try{await ctx().saveSettingsDebounced();saveNotice(document,'主题设置已应用',{kind:'pending'})}catch(e){current.themeMode=old;theme.value=normalizeTheme(old);applyTheme();log('主题保存失败');saveNotice(document,'主题设置未保存',{kind:'error'})}};const enabled=el('input');enabled.type='checkbox';enabled.checked=normalizeMode(st.mode)!=='off';
 enabled.id='bf-enabled';settings.append(checkRow(document,'启用融合功能',enabled));
 const primary=el('select');primary.id='bf-primary-engine';for(const [k,v] of [['biotracker','健康追踪优先'],['bodycord','周期判定优先']]){const o=el('option',v);o.value=k;primary.append(o)}primary.value=st.primary==='bodycord'||(!st.primary&&st.mode==='bodycord')?'bodycord':'biotracker';
 settings.append(fieldRow(document,'自动推演来源',primary),el('small','主引擎负责自动触发与提示词注入；自动产检随健康追踪运行。若选周期优先，请开启联合自动推演。','bf-form-note'));
 const manual=el('input');manual.type='checkbox';manual.checked=st.allowSecondaryManual===true;manual.id='bf-allow-secondary';settings.append(checkRow(document,'允许独立手动推演',manual));
 const both=el('input');both.type='checkbox';both.checked=st.autoBoth===true;settings.append(checkRow(document,'联合自动推演（实验）',both),el('small','主引擎有新结果后再运行副模块；两套独立状态尚未合并，可能增加 API 用量。','bf-form-note'));
 const clock=el('input');clock.type='checkbox';clock.checked=st.autoClock!==false;settings.append(checkRow(document,'自动同步剧情时间',clock),el('small','默认开启。按本轮主引擎已推进的时间补齐另一模块，不重复结算；冲突或倒叙保留原状。','bf-form-note'));
 const saveRun=btn('保存运行设置',async()=>{const s=settingsFor(ctx()),old={primary:s.primary,allowSecondaryManual:s.allowSecondaryManual,autoBoth:s.autoBoth,autoClock:s.autoClock};s.primary=primary.value;s.allowSecondaryManual=manual.checked;s.autoBoth=both.checked;s.autoClock=clock.checked;try{await saveMode(ctx(),enabled.checked?'fusion':'off')}catch(e){Object.assign(s,old);throw e}log('已请求保存；请结束推演并刷新');status.textContent='已请求保存 · 刷新后生效';saveNotice(document,'运行设置',{kind:'pending',refresh:true})});saveRun.classList.add('bf-full-action','bf-primary');settings.append(saveRun,el('small','运行设置保存后刷新生效。','bf-form-note'));
 const ratioCard=el('details',undefined,'bf-api-group');ratioCard.open=true;ratioCard.append(el('summary','正文提示词控制'));
 const ratioInput=el('input');ratioInput.type='range';ratioInput.min='0';ratioInput.max='100';ratioInput.step='1';ratioInput.id='bf-main-prompt-ratio';ratioInput.value=String(promptRatio(ctx()));
 const ratioValue=el('strong',ratioInput.value+'%');const ratioNumber=el('input');ratioNumber.type='number';ratioNumber.min='0';ratioNumber.max='100';ratioNumber.step='1';ratioNumber.value=ratioInput.value;
 const syncRatio=v=>{const n=normalizePromptRatio(Number(v));ratioInput.value=String(n);ratioNumber.value=String(n);ratioValue.textContent=n+'%';};
 ratioInput.oninput=()=>syncRatio(ratioInput.value);ratioNumber.onchange=()=>syncRatio(ratioNumber.value);
 ratioCard.append(fieldRow(document,'注入比例',ratioInput),ratioValue,fieldRow(document,'精确比例（%）',ratioNumber),el('small','0%关闭正文注入；1–99%按原状态文本字符预算发送精简健康摘要，不截断字段；100%恢复原有完整注入。精简模式不发送独立剧情提示。实际 token 比例可能不同；后台推演和历史不受影响。','bf-form-note'));
 const saveRatio=btn('保存正文注入比例',async()=>{const c=ctx(),s=settingsFor(c),old=s.mainPromptRatio;syncRatio(ratioNumber.value);s.mainPromptRatio=Number(ratioInput.value);try{await c.saveSettingsDebounced()}catch(e){if(old===undefined)delete s.mainPromptRatio;else s.mainPromptRatio=old;syncRatio(promptRatio(c));throw e}
 try{globalThis.__biofusion_refresh_tracker__?.();const B=await import('./src/prompt.js');B.rebuildInjection();refreshLaborPrompt();}catch(e){log('正文提示词刷新失败，请刷新酒馆：'+safeApiError(e));}saveNotice(document,'正文注入比例已保存');log('正文注入比例 '+s.mainPromptRatio+'%');
 });ratioCard.append(saveRatio);settings.append(ratioCard);
 const api=el('details',undefined,'bf-api-group');api.open=true;api.append(el('summary','API 连接设置'));
 const savedApi=savedConnection(st.connection);const source=el('select');source.id='bf-api-source';
 for(const [value,label] of [['legacy','原有模块配置（未切换）'],['host','跟随酒馆主 API'],['independent','BioFusion 独立 API（后台并行）']]){if(value==='legacy'&&savedApi.source!=='legacy')continue;const opt=el('option',label);opt.value=value;source.append(opt)}
 source.value=savedApi.source;source.onchange=renderConnectionMode;api.append(fieldRow(document,'连接来源',source));
 const hostNote=el('p','使用酒馆当前主连接','bf-form-note');hostNote.id='bf-api-host';api.append(hostNote);
 const legacyNote=el('p','保留原有配置；请选择新的连接模式后保存。','bf-form-note');legacyNote.id='bf-api-legacy';api.append(legacyNote);
 const independent=el('div',undefined,'bf-api-independent');independent.id='bf-api-independent';
 for(const [id,label,type,value] of [['bf-api-url','Base URL','url',savedApi.base],['bf-api-key','API Key','password',savedApi.key],['bf-api-model','模型','text',savedApi.model]]){const inp=el('input');inp.id=id;inp.type=type;inp.autocomplete='off';inp.value=value;if(id!=='bf-api-model')inp.addEventListener('input',resetModelList);independent.append(fieldRow(document,label,inp))}
 const allowHttp=el('input');allowHttp.type='checkbox';allowHttp.id='bf-api-allow-http';allowHttp.checked=savedApi.allowHttp;
 const httpRow=checkRow(document,'允许 HTTP 明文连接',allowHttp);const httpNote=el('small','HTTP 不加密 API Key 与请求内容，即使经过酒馆转发也一样。仅对信任的接口启用。','bf-form-note');
 const urlField=independent.querySelector('#bf-api-url');const syncHttp=()=>{const isHttp=/^http:\/\//i.test(urlField.value.trim());httpRow.hidden=!isHttp;httpNote.hidden=!isHttp;if(!isHttp)allowHttp.checked=false};
 urlField.addEventListener('input',()=>{allowHttp.checked=false;syncHttp()});allowHttp.addEventListener('change',resetModelList);syncHttp();independent.append(httpRow,httpNote);
 const models=el('select');models.id='bf-api-model-list';models.addEventListener('change',()=>{if(models.value)by('bf-api-model').value=models.value});independent.append(fieldRow(document,'模型列表',models));
 const fetchModels=btn('拉取模型',fetchFusionModels);fetchModels.classList.add('bf-full-action');independent.append(fetchModels,el('small','独立 OpenAI 兼容接口；模型列表不可用时可手动填写。','bf-form-note'));api.append(independent);
 const testApi=btn('测试连接',testFusionConnection),syncApi=btn('保存 API',applySharedApi);syncApi.classList.add('bf-primary');const apiActions=el('div',undefined,'bf-overview-actions');apiActions.append(testApi,syncApi);api.append(apiActions);const apiMessage=el('p','连接设置不会修改酒馆正文 API。','bf-form-note');apiMessage.id='bf-api-status';apiMessage.setAttribute('aria-live','polite');api.append(apiMessage);settings.append(api);local.append(settings);
 const logs=el('section',undefined,'bf-section');logs.dataset.section='logs';logs.hidden=true;const pre=el('pre',R.logs.join('\n'));pre.id='bf-log';logs.append(pre);local.append(logs);main.append(local);
 for(const key of ['bodycord','biotracker']){const n=el('div',undefined,'bf-slot bf-native-slot');n.id='bf-slot-'+key;n.hidden=true;main.append(n)}
 layout.append(nav,main);shell.append(layout);document.body.append(shell);workbench=createWorkbench({doc:document,ctx,runtime:R,navigate,log,refresh,runPrimary,legacyGroups:LEGACY_GROUPS});resetModelList();renderConnectionMode();document.body.classList.add('bf-unified');globalThis.__biofusion_show_window__=showWindow;globalThis.__biofusion_hide_window__=hideWindow;
 mountFloating();R.activityUI=mountActivity(document,R);applyTheme();R.menuTimer=setInterval(()=>{mountFloating();applyTheme();R.activityUI?.refresh()},1500);refresh();
 R.themeObserver=new MutationObserver(()=>{if(!R.stop)applyTheme()});for(const node of [document.documentElement,document.body])R.themeObserver.observe(node,{attributes:true,attributeFilter:['style','class','data-theme']});
 window.addEventListener('resize',fitWindow);window.visualViewport?.addEventListener('resize',fitWindow);window.visualViewport?.addEventListener('scroll',fitWindow);
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!shell.hidden&&page==='overview')hideWindow()});
}
async function boot(){
 if(R.started)return;R.started=true;
 let host;
 for(let i=0;i<120;i++){host=document.querySelector('#extensions_settings2,#extensions_settings');if(host&&ctx()?.extensionSettings)break;await sleep(500)}
 if(!host||!ctx()?.extensionSettings){log('宿主未就绪');return}
 mount(host);
 const c=ctx(),source=c?.eventSource,events=c?.eventTypes||c?.event_types||{};
 R.organRefresh=()=>{if(!R.stop)refresh()};globalThis.addEventListener?.('bs-biotracker:update-cue',R.organRefresh);
 let refreshTimer;
 for(const k of ['CHAT_CHANGED','MESSAGE_RECEIVED','MESSAGE_EDITED','MESSAGE_DELETED','GENERATION_ENDED']){
  if(events[k]&&source?.on){source.on(events[k],()=>{if(k==='CHAT_CHANGED')refreshLaborPrompt();clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(!R.stop)refresh()},300)})}
 }
 for(const k of ['GENERATION_STARTED','GENERATION_AFTER_COMMANDS'])if(events[k]&&source?.on)source.on(events[k],()=>refreshLaborPrompt());
 try{await sleep(1000);if(disabled(ctx()?.extensionSettings,folder)||R.stop){by('bf-status').textContent='已禁用';return}
 await load(normalizeMode(settingsFor(ctx()).mode));by('bf-status').textContent='本页：'+(R.active==='fusion'?'融合功能已加载 · 自动来源 '+R.plan?.primary:ENGINES[R.active]?.label||'关闭');refresh()
 }catch(e){by('bf-status').textContent='启动异常，请检查日志';log(String(e?.message||e))}
}
export async function onDisable(){
 R.stop=true;refreshLaborPrompt();globalThis.removeEventListener?.('bs-biotracker:update-cue',R.organRefresh);
 clearInterval(R.menuTimer);R.themeObserver?.disconnect();R.activityUI?.dispose();hideWindow();by('bf-fab')?.remove();by('bf-wand')?.remove();by('bf-root')?.remove();
 if(R.plan?.engines.includes('bodycord')){try{const m=await import('./bodycord-entry.js');await m.onDisable?.()}catch(e){log(String(e?.message||e))}}
 if(R.plan?.engines.includes('biotracker')){
  try{const c=ctx();const api=await import('./scripts/api.js');api.abortActiveApiRequests();const tracker=await import('./scripts/tracker.js');clearInterval(globalThis[tracker.POLL_RUNTIME_KEY]);for(const k of ['bs_biotracker_mainflow','bs_biotracker_mainflow_cues'])c?.setExtensionPrompt?.(k,'',1,1,false)}catch(e){log(String(e?.message||e))}
 }
 log('已请求禁用；必须刷新后才算完全停止，刷新前不要生成正文');
 if(by('bf-status'))by('bf-status').textContent='已禁用，必须刷新';
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>void boot(),{once:true});else void boot();
