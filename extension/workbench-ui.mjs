import {WORK_PAGES,list,projectRole,projectChat,selectRole,historyFor,safeNewName} from './workbench.mjs';
import {trackerChat} from './registry.mjs';
import {boundedDays,descriptionLines,skillReferenced,eventPatch,chatBackup,assertRegisteredClock,cloneJson,restoreObject,validateBackup} from './editor-actions.mjs';
import {fieldRow,checkRow} from './form-layout.mjs';
import {withEngine} from './gate.mjs';
import {safeApiError} from './connections.mjs';
import {saveNotice,isSaveAction} from './save-notice.mjs';
import {trackActivity,taskLabel} from './activity.mjs';
import {DETAIL_GUIDES,field,group,describeRows} from './detail-model.mjs';
import {displayMetric} from './display-values.mjs';
import {examView} from './exam-records.mjs';
import {urinaryHistory,isUrinaryField} from './urinary-health.mjs';
import {selectedProfile,dailyNeeds,statusSummary} from './character-status.mjs';
import {LIFE_MODES,lifeRows,lifePlan,saveLifePlan,isLifeField} from './life-story.mjs';
import {LABOR_TYPES,laborLabel,laborView,laborSelection,laborEligible,saveLaborSelection} from './labor-story.mjs';
import {organCoverage,isSensoryField,ensureOrganRecords,ORGAN_CHOICES,saveOrganPresence} from './sensory-profile.mjs';
import {narrativeRows,isNarrativeField} from './narrative-health.mjs';
import {assertIdentity,additionOnlyWardrobe,diaryDraft} from './feature-actions.mjs';
const labels={vitality:'活力',psyStress:'心理压力',isHere:'是否在场',selfCareLevel:'自理状态',age:'年龄',stage:'阶段',days:'阶段天数',hunger:'饥饿',sleep:'睡眠',excretion:'排泄需求',companionship:'陪伴需求',flux:'代谢状态',phase:'周期阶段',sub:'周期进度',pregnantDays:'孕期天数',effectivePregnantDays:'有效孕期天数',fetusesCount:'胎儿数量',laborPhase:'分娩阶段',vitalityLevel:'活力等级',psyStressLevel:'压力等级',laborHours:'产程小时',effectiveLaborHours:'有效产程小时',deliveredCount:'已出生数量'};
export function createWorkbench({doc,ctx,runtime,navigate,log,refresh,runPrimary,legacyGroups}){
 let activeId='',chat='',renderToken=0,current='overview';
 const by=id=>doc.getElementById(id);
 const el=(tag,text,cls)=>{const n=doc.createElement(tag);if(text!==undefined)n.textContent=String(text);if(cls)n.className=cls;return n};
 const section=(title)=>{const n=el('section',undefined,'bf-work-card');n.append(el('h4',title));return n};
 const note=(s)=>el('p',s,'bf-form-note');
 const empty=s=>el('div',s,'bf-work-empty');
 const button=(label,action,primary=false)=>{const n=el('button',label,'bf-btn'+(primary?' bf-primary':''));n.type='button';n.onclick=async()=>{n.disabled=true;try{const task=taskLabel(label);if(task)await trackActivity(runtime,task,action,20);else await action()}catch(e){const msg=safeApiError(e,runtime.connection?.key);log(msg);const status=by('bf-work-message-'+current);if(status)status.textContent=msg;if(isSaveAction(label))saveNotice(doc,msg,{kind:'error'})}finally{n.disabled=false}};return n};
 const row=(title,control)=>fieldRow(doc,title,control);
 const input=(id,value='',placeholder='')=>{const n=el('input');n.id=id;n.value=value;n.placeholder=placeholder;n.autocomplete='off';return n};
 const choices=(id,items,value)=>{const n=el('select');n.id=id;for(const [v,t] of items){const o=el('option',t);o.value=v;n.append(o)}n.value=value;return n};
 function metrics(data){const n=el('div',undefined,'bf-metrics');for(const [k,v] of Object.entries(data||{})){const m=el('div',undefined,'bf-metric');m.append(el('small',labels[k]||k),el('strong',displayMetric(k,v)));n.append(m)}if(!n.childElementCount)n.append(note('暂无记录'));return n}
 function itemList(values,formatter){const n=el('div',undefined,'bf-work-list');for(const value of values){const card=el('div',undefined,'bf-work-item');const [title,detail]=formatter(value);card.append(el('strong',title||'未命名'));if(detail)card.append(note(detail));n.append(card)}if(!n.childElementCount)n.append(empty('暂无记录'));return n}
 function roleHeader(c){const r=el('div',undefined,'bf-role-picker');const picker=choices('bf-selected-person',c.roles.map(x=>[x.id,x.name]),activeId);picker.disabled=!c.roles.length;if(!c.roles.length){const o=el('option','尚未注册人物');o.value='';picker.append(o)}picker.onchange=()=>{activeId=picker.value;void render(current)};r.append(row('当前人物',picker),button('人物管理',()=>navigate('characters')));return r}
 function detailCard(data){const n=section(data.title);if(!data.rows?.length){n.append(empty('暂无记录'));return n}for(const x of data.rows){const line=el('div',undefined,'bf-detail-row');line.append(el('span',x.label,'bf-detail-label'),el('strong',x.value,'bf-detail-value'));if(x.detail)line.append(note(x.detail));n.append(line)}return n}
 function dailyPanel(role,c,detail=false){
  const n=section(detail?'日常需求与泌尿健康':'当前人物 · 日常需求');
  const reader=globalThis.__biofusion_need_status__,profile=selectedProfile(ctx(),role?.id);
  if(!profile){n.append(empty('请选择已注册人物'));return n}
  if(typeof reader!=='function'){n.append(empty('等待健康引擎加载'));return n}
  for(const x of dailyNeeds(profile,reader)){
   const item=el('div',undefined,'bf-work-item'),head=el('div',undefined,'bf-urinary-head');
   head.append(el('strong',x.label),el('span',x.percent===null?x.status==='exempt'?'不适用':'待记录':x.percent+'%'));item.append(head);
   if(x.status==='tracked'){const bar=el('progress');bar.max=100;bar.value=x.percent;bar.setAttribute('aria-label',x.label+'模拟需求指数');bar.className='bf-urinary-progress';item.append(bar);if(detail)item.append(note('原引擎指数 '+x.value+' / '+x.capacity))}
   n.append(item);
  }
  if(detail){const rows=describeRows(profile.descriptions?.normalDescription,c.minutes).filter(x=>isUrinaryField(x.label));for(const x of rows)n.append(detailCard(group(x.label,[field('记录',x.value,x.detail)])));const history=urinaryHistory(profile),fold=el('details');fold.append(el('summary','尿意变化历史（'+history.length+' 项）'),itemList(history,x=>[x.percent+'% · 第 '+x.floor+' 楼',x.minutes===null?'剧情时间未记录':'累计剧情时间 '+Math.floor(x.minutes)+' 分钟']));n.append(fold)}
  n.append(note('显示当前注册人物的原引擎模拟需求，不额外增长或强制行为。'));
  return n;
 }
 function textProfile(role,c){const raw=trackerChat(ctx())?.characters?.[role.id]?.profile;try{return globalThis.__biofusion_text_profile__?.(raw,c.minutes)||null}catch(e){log('详细档案读取失败：'+safeApiError(e));return null}}
 function assertChat(key){if(projectChat(ctx()).key!==key)throw Error('当前聊天已切换，请重新打开功能页')}
 function assertReady(){if(runtime.active!=='fusion'||runtime.stop)throw Error('请先启用融合功能并刷新酒馆');if(runtime.lease||runtime.coordination||runtime.clockSync)throw Error('正在推演，请结束后操作')}
 function guardRole(c,role){assertReady();assertIdentity(ctx(),c.key,role.id);if(activeId!==role.id)throw Error('人物已切换，请重新操作')}
 async function generateDraft(c,role,kind,options={}){
  guardRole(c,role);const R=await import('./scripts/registry.js');guardRole(c,role);
  const method={diary:R.runRegistryDiaryInference,wardrobe:R.runRegistryWardrobeInference,skill:R.runRegistrySkillInference}[kind];
  if(typeof method!=='function')throw Error('功能服务不可用');
  const value=await withEngine(runtime,'biotracker',()=>method(ctx(),{...options,targetName:role.id}),()=>{throw Error('其他推演正在运行')});
  assertIdentity(ctx(),c.key,role.id);return value;
 }
 async function saveRoleMutation(c,role,reason,change){
  guardRole(c,role);const S=await import('./scripts/state.js');guardRole(c,role);
  return await withEngine(runtime,'biotracker',async()=>{
   const host=ctx(),settings=S.getSettings(host),key=S.getChatKey(host),state=S.getChatState(host,settings),old=S.cloneValue(state);
   try{const result=await change(state,settings);assertIdentity(ctx(),c.key,role.id);S.recordChatStateSnapshot(host,state,{reason});await S.saveSettingsNow(host);globalThis.__biofusion_refresh_tracker__?.();return result}
   catch(e){settings.chatStates[key]=old;if(projectChat(ctx()).key===c.key)S.saveSettings(host);else log('聊天切换，已恢复原内存档案，请核对原聊天');throw e}
  },()=>{throw Error('其他推演正在运行')});
 }
 async function advanceBoth(c,days){
  const [B,S,T,J]=await Promise.all([import('./src/store.js'),import('./scripts/state.js'),import('./scripts/tools.js'),import('./src/judge.js')]);assertReady();assertChat(c.key);
  const host=ctx(),settings=S.getSettings(host),key=S.getChatKey(host),state=S.getChatState(host,settings),body=B.state();
  assertRegisteredClock(host,body,state);const oldBody=cloneJson(body),oldTracker=S.cloneValue(state),next=S.cloneValue(state);
  await withEngine(runtime,'biotracker',async()=>{
   let moved=false;try{
    const result=T.applyToolCall(next,{name:'bsPassedTime',arguments:{day:days}},{diaryEnabled:S.isDiarySystemEnabled(settings)});
    if(!result?.applied)throw Error(result?.message||'健康时间推进失败');
    assertChat(c.key);moved=true;const shift=B.shiftDateForward(days,{bodyExperienced:true});if(!shift?.ok)throw Error(shift?.error||'周期日期推进失败');B.decayTracesForElapsedDays(days);J.settleAfterTimeShift();
    settings.chatStates[key]=next;S.recordChatStateSnapshot(host,next,{reason:'biofusion_manual_time'});await S.saveSettingsNow(host);
    if(projectChat(ctx()).key===c.key)globalThis.__biofusion_refresh_tracker__?.();log('已同步手动推进 '+days+' 天');
   }catch(e){
    settings.chatStates[key]=oldTracker;
    if(moved&&projectChat(ctx()).key===c.key){restoreObject(body,oldBody);B.commit()}
    if(projectChat(ctx()).key===c.key)try{await S.saveSettingsNow(host)}catch{log('回滚存档失败，请检查备份')}
    else log('聊天切换，未向新聊天写入回滚数据；请核对原聊天');
    throw e;
   }
  },()=>{throw Error('其他推演正在运行')});
 }
 function downloadBackup(c){assertReady();assertChat(c.key);const backup=chatBackup(ctx());const blob=new Blob([JSON.stringify(backup,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=el('a');link.href=url;link.download='BioFusion-chat-'+new Date().toISOString().slice(0,10)+'.json';doc.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);log('已生成当前聊天备份文件')}
 async function restoreBackup(c,backup){
  const [B,S]=await Promise.all([import('./src/store.js'),import('./scripts/state.js')]);assertReady();assertChat(c.key);
  const host=ctx(),meta=host.chatMetadata,settings=S.getSettings(host),key=S.getChatKey(host),body=B.state(),oldBody=cloneJson(body),oldTracker=S.cloneValue(S.getChatState(host,settings)),oldLinks=meta.biofusion_links_v1,oldMemo=meta.biofusion_memo_v1;
  if(typeof host.saveMetadata!=='function')throw Error('当前宿主不支持恢复聊天 metadata');
  await withEngine(runtime,'biotracker',async()=>{try{
    restoreObject(body,backup.bodycord);settings.chatStates[key]=backup.biotracker;meta.biofusion_links_v1=backup.links;meta.biofusion_memo_v1=backup.memo;
    S.getChatState(host,settings);B.commit();await host.saveMetadata();assertChat(c.key);await S.saveSettingsNow(host);assertChat(c.key);globalThis.__biofusion_refresh_tracker__?.();log('备份恢复完成，请检查状态并刷新酒馆')
  }catch(e){settings.chatStates[key]=oldTracker;restoreObject(body,oldBody);if(oldLinks===undefined)delete meta.biofusion_links_v1;else meta.biofusion_links_v1=oldLinks;if(oldMemo===undefined)delete meta.biofusion_memo_v1;else meta.biofusion_memo_v1=oldMemo;
    if(projectChat(ctx()).key===c.key){try{B.commit();await host.saveMetadata();await S.saveSettingsNow(host)}catch{log('恢复失败且回滚保存未确认，请使用原备份')}}else log('恢复期间聊天切换，请检查原聊天');throw e}
  },()=>{throw Error('其他推演正在运行')})
 }
 async function doRegistry(c,name,race,notes,bundle){
  assertReady();assertChat(c.key);name=safeNewName(name,projectChat(ctx()).roles);
  const registry=await import('./scripts/registry.js');assertChat(c.key);
  const resolved=registry.resolveRegistryTargetName(ctx(),name);safeNewName(resolved,projectChat(ctx()).roles);
  const result=await withEngine(runtime,'biotracker',()=>registry.runRegistry(ctx(),{targetName:resolved,declaredRace:race,customNotes:notes,descriptionGuides:DETAIL_GUIDES,...(bundle?{bundle:{}}:{})}),()=>{throw Error('其他推演正在运行')});
  assertChat(c.key);activeId=result?.name||resolved;
  try{const B=await import('./src/store.js');const current=projectRole(ctx(),activeId);if(current&&!current.bodyId){const target=B.createTarget(current.name);if(!target)log('周期档案待建立')}}catch(e){log('周期档案未建立：'+safeApiError(e))}
  globalThis.__biofusion_refresh_tracker__?.();log('注册完成：'+activeId);refresh();await render('characters')
 }
 async function render(page){
  current=page;if(!WORK_PAGES.includes(page)){++renderToken;return;}
  const root=by('bf-work-'+page);if(!root)return;
  const token=++renderToken,c=projectChat(ctx());
  if(chat!==c.key){chat=c.key;activeId=''}
  activeId=selectRole(ctx(),activeId);const role=projectRole(ctx(),activeId);root.replaceChildren();
  const message=el('p','','bf-work-message');message.id='bf-work-message-'+page;message.setAttribute('aria-live','polite');root.append(message);
  if(!['characters','rules','compat','backup','calendar'].includes(page))root.append(roleHeader(c));
  const add=n=>root.append(n);const card=(title,data)=>{const n=section(title);n.append(metrics(data));add(n);return n};
  const requireRole=()=>{if(role)return true;add(empty('请先注册人物，再使用本页。'));return false};
  if(page==='overview'){
   const info=section('剧情概况');info.append(el('strong',c.date||'剧情日期未记录'),note('已注册 '+c.roles.length+' 人 · 健康引擎累计 '+(c.minutes??'未记录')+' 分钟'));add(info);
   if(role){card('身心状态',role.health);card('周期与孕育',{...role.cycle,...role.pregnancy})}else add(empty('暂无已注册人物'));
   if(role){add(detailCard(group('当前人物 · 生理状态摘要',statusSummary(role,c))));add(dailyPanel(role,c));}
   const actions=el('div',undefined,'bf-work-grid');for(const [label,id] of [['人物档案','characters'],['健康状态','health'],['生殖健康','reproductive'],['周期孕育','cycle'],['时间日程','calendar'],['历史记录','history'],['日记成就','diary'],['衣柜','inventory'],['技能天赋','skills'],['家庭家谱','family'],['生活与剧情','life']])actions.append(button(label,()=>navigate(id)));add(actions);add(button('立即推演',runPrimary,true));
  }else if(page==='characters'){
   const n=section('已注册人物');for(const r of c.roles){const line=el('div',undefined,'bf-work-line');line.append(el('strong',r.name),button('查看',()=>{activeId=r.id;return navigate('overview')}));n.append(line)}if(!c.roles.length)n.append(empty('暂无已注册人物'));add(n);
   const form=section('注册新人物'),name=input('bf-new-name','','人物名称'),notes=el('textarea');notes.id='bf-new-notes';notes.placeholder='人物设定、年龄、背景等（选填）';
   const bundle=el('input');bundle.type='checkbox';bundle.id='bf-register-bundle';form.append(row('名称',name),el('label','补充设定'),notes,checkRow(doc,'同时初始化日记、技能与衣柜（按系统开关）',bundle),button('AI 注册',()=>doRegistry(c,name.value,'人类',notes.value,bundle.checked),true),note('仅明确注册的人物参与追踪。注册使用已保存的 API。'));add(form);
   const n2=section('管理现有人物');const picker=choices('bf-manage-role',c.roles.map(x=>[x.id,x.name]),activeId);n2.append(row('人物',picker),button('注销当前人物',async()=>{assertReady();assertChat(c.key);if(!picker.value)throw Error('请选择人物');if(!globalThis.confirm('注销此人物会删除当前健康档案，历史快照和原周期档案仍保留。继续？'))return;if(typeof globalThis.__biofusion_unregister__!=='function')throw Error('注销服务尚未就绪');await globalThis.__biofusion_unregister__(picker.value);assertChat(c.key);refresh();await render(page)}));add(n2)
  }else if(page==='health'){
   if(!requireRole())return;add(dailyPanel(role,c,true));const detailed=textProfile(role,c);if(detailed){for(const item of detailed.health)add(detailCard({...item,rows:item.rows.filter(x=>!isSensoryField(x.label)&&!isNarrativeField(x.label)&&!isUrinaryField(x.label)&&!isLifeField(x.label))}))}else{card('身体与心理',role.health);card('日常生理需求',role.needs);add(detailCard(group('文字记录',describeRows(role.description,c.minutes).filter(x=>!isSensoryField(x.label)&&!isNarrativeField(x.label)&&!isUrinaryField(x.label)&&!isLifeField(x.label)))))}add(button('查看生殖健康',()=>navigate('reproductive')));add(button('立即推演',runPrimary,true));
  }else if(page==='reproductive'){
   if(!requireRole())return;const profile=selectedProfile(ctx(),role.id);if(!profile){add(empty('等待人物档案加载'));return}
   const sensory=section('生殖及相关器官健康'),coverage=organCoverage(describeRows(profile.descriptions?.normalDescription,c.minutes),profile);
   sensory.append(note('存在 '+coverage.present.length+' 项 · 待确认 '+coverage.unknown.length+' 项 · 不存在 '+coverage.absent.length+' 项'));
   const appendOrgan=(parent,x)=>{
    const block=el('details',undefined,'bf-sensory-item'),label=ORGAN_CHOICES.find(y=>y[0]===x.presence)?.[1]||'待确认';
    block.append(el('summary',x.label+' · '+label));
    const picker=choices('bf-organ-'+x.label,ORGAN_CHOICES,x.manual);
    const changeStatus=async()=>{picker.disabled=true;try{await saveRoleMutation(c,role,'biofusion_organ_presence',state=>saveOrganPresence(state,role.id,x.label,picker.value));saveNotice(doc,'器官存在状态已保存');await render(page)}catch(e){const msg=safeApiError(e,runtime.connection?.key);log(msg);saveNotice(doc,msg,{kind:'error'});picker.value=x.manual;message.textContent=msg}finally{picker.disabled=false}};
    picker.onchange=()=>void changeStatus();block.append(row('存在状态',picker),note(x.manual==='auto'?'来源：自动判断':'来源：手动设定 · 优先于自动判断'));
    if(x.presence!=='absent'){block.append(el('p',x.value,'bf-sensory-text'),note(x.detail));if(x.manual!=='auto'&&x.autoPresence!==x.presence)block.append(note('上方为原有健康记录；存在情况以手动选择为准。'))}
    else block.append(note('当前设定不存在；原健康描述保留，不作为当前状态展示。'));
    parent.append(block)
   };
   for(const x of coverage.present)appendOrgan(sensory,x);
   for(const [title,items] of [['待确认',coverage.unknown],['已设为不存在',coverage.absent]])if(items.length){const fold=el('details');fold.open=title==='待确认';fold.append(el('summary',title+'（'+items.length+' 项）'));for(const x of items)appendOrgan(fold,x);sensory.append(fold)}
   sensory.append(button('补齐器官档案',async()=>{await saveRoleMutation(c,role,'biofusion_organ_records',state=>ensureOrganRecords({characters:{[role.id]:state.characters[role.id]},minutesPassed:state.minutesPassed}));saveNotice(doc,'器官档案字段已补齐');await render(page)}),note('存在状态选择自动保存，仅修改人物器官档案设定，不改写实际健康观察或生理计算。'));add(sensory);add(button('立即推演',runPrimary,true));
  }else if(page==='cycle'){
   if(!requireRole())return;const summary=section('周期计算');summary.append(metrics(role.cycle));const details=el('div');summary.append(details);add(summary);if(role.bodyId){try{const B=await import('./src/store.js');if(token!==renderToken)return;assertIdentity(ctx(),c.key,role.id);const day=B.cycleDayNum(role.bodyId),len=day==null?null:B.cycleLenOf(role.bodyId),due=B.listAlerts().filter(x=>x.kind==='due'&&x.target===role.bodyId);details.append(detailCard(group('周期引擎计算明细',[field('当前周期日',day),field('周期长度',len),field('上次周期起始日期',B.cycleStartDateOf(role.bodyId)),field('最近周期结算日期',role.lastSettleDate),...due.map(x=>field('预产期记录',x.date,x.note||''))])))}catch(e){details.append(note('周期明细读取失败：'+safeApiError(e)))}}const detailed=textProfile(role,c);if(detailed){for(const item of detailed.cycle)add(detailCard({...item,rows:item.rows.filter(x=>!isNarrativeField(x.label))}))}else card('孕育与发育',role.pregnancy);const raw=trackerChat(ctx())?.characters?.[role.id]?.profile?.descriptions||{};const cycleNotes=narrativeRows(describeRows(raw.normalDescription,c.minutes),'cycle');const pregnancyNotes=narrativeRows(describeRows(raw.pregnantDescription,c.minutes),'pregnancy');if(cycleNotes.length)add(detailCard(group('周期体感与护理',cycleNotes)));if(pregnancyNotes.length)add(detailCard(group('孕育认知与护理记录',pregnancyNotes)));const laborProfile=trackerChat(ctx())?.characters?.[role.id]?.profile;const labor=section('难产与分娩并发情况');const observed=laborView(laborProfile),selected=laborSelection(ctx());
   labor.append(note('自动判断来自健康追踪与明确剧情线索，不代表医学诊断。'),detailCard(group('当前剧情判断',[field('判断',observed.assessment||'尚无明确判断；等待本轮健康追踪')])));
   const historyLabor=el('details');historyLabor.append(el('summary','已识别剧情线索（'+observed.history.length+' 项）'),itemList(observed.history,x=>[laborLabel(x.id),'第 '+x.floor+' 楼 · 历史线索，非当前确诊']));labor.append(historyLabor);
   const picks=[];for(const category of ['难产与产程异常','其他分娩并发情况']){const block=el('details');block.append(el('summary',category));for(const type of LABOR_TYPES.filter(x=>x.group===category)){const cb=el('input');cb.type='checkbox';cb.checked=selected?.role===role.id&&selected.ids.includes(type.id);picks.push([type.id,cb]);block.append(checkRow(doc,type.label,cb),note(type.note))}labor.append(block)}
   labor.append(note(selected?('当前聊天已选择：'+(c.roles.find(x=>x.id===selected.role)?.name||selected.role)+' · '+selected.ids.map(laborLabel).join('、')+(selected.role===role.id&&!laborEligible(laborProfile)?'（当前阶段不注入）':'')):'当前没有手动推送情节。'),note('可多选；推送后在合适阶段进入主 API 正文提示词，持续至撤销或阶段不适用。不会自动发送正文或修改产程，当前聊天只保留一组选择。'));
   labor.append(button('推送选中难产情节',async()=>{guardRole(c,role);const ids=picks.filter(x=>x[1].checked).map(x=>x[0]);if(!ids.length)throw Error('请至少选择一项');if(!globalThis.confirm('将选定情节用于 '+role.name+' 的后续虚构剧情？可随时撤销。'))return;await saveLaborSelection(ctx,runtime,c.key,role.id,ids);saveNotice(doc,'剧情方向已保存'+(laborEligible(laborProfile)?'，下次正文生成时注入':'，等待适用阶段'));log('已保存分娩剧情选择');await render(page)},true));
   if(selected?.role===role.id)labor.append(button('撤销剧情推送',async()=>{guardRole(c,role);await saveLaborSelection(ctx,runtime,c.key,role.id,[]);saveNotice(doc,'分娩剧情推送已撤销');await render(page)}));add(labor);
   const exams=examView(laborProfile);const examCard=section('自动产检结果');examCard.append(note('随健康追踪读取明确的剧情检查，不用模拟值替代检查。以下是最近一次已记录值，不代表当前检查；保留最近200项。'));const examRow=x=>[x.label,x.value,[x.target,'第 '+x.floor+' 楼'].join(' · ')];for(const x of exams.latest){const [label,value,detail]=examRow(x);examCard.append(detailCard(group(label,[field(x.target,value,detail)])))}if(!exams.latest.length)examCard.append(empty('暂无明确归属的检查结果'));const history=el('details');history.append(el('summary','检查历史（'+exams.history.length+' 项）'),itemList(exams.history,x=>[x.label+' · '+x.value,x.target+' · 第 '+x.floor+' 楼']));examCard.append(history);if(exams.unassigned.length)examCard.append(note('有 '+exams.unassigned.length+' 项胎儿、羊膜囊或胎盘归属未注明的结果，仅列历史，不覆盖对应档案。'));add(examCard);const n=section('周期档案');n.append(note(role.bodyId?'已关联周期数据':'尚未建立周期档案'),button('建立缺失周期档案',async()=>{assertReady();assertChat(c.key);if(projectRole(ctx(),role.id)?.bodyId)throw Error('已有周期档案');const B=await import('./src/store.js');assertChat(c.key);B.createTarget(role.name);refresh();await render(page)}));add(n);add(button('立即推演',runPrimary,true));
  }else if(page==='calendar'){
   const info=section('剧情时钟');info.append(el('strong',c.date||'未记录日期'),note('健康累计分钟：'+(c.minutes??'未记录')+' · 剧情钟点：'+(c.clockMinute==null?'未记录':String(Math.floor(c.clockMinute/60)).padStart(2,'0')+':'+String(c.clockMinute%60).padStart(2,'0'))),note(runtime.autoClock===false?'自动时间同步已关闭':runtime.clockStatus?.key===c.key?runtime.clockStatus.message:'自动同步已开启，等待本轮推演'));add(info);
   const clock=section('手动时间校准');const dateValue=input('bf-clock-date',c.date);clock.append(row('剧情日期',dateValue),button('校准日期',async()=>{assertReady();assertChat(c.key);if(!dateValue.value.trim())throw Error('请输入日期');if(!globalThis.confirm('校准周期档案日期，不代表健康引擎已推进。继续？'))return;const B=await import('./src/store.js');assertChat(c.key);if(!B.setCurrentDate(dateValue.value.trim()))throw Error('日期格式不符合当前历法');B.refreshDerivedAfterTimeMove();refresh();await render(page)}));
   const days=input('bf-clock-days','1');days.type='number';days.min='1';days.max='365';clock.append(row('推进天数',days),button('两套时钟同步推进',async()=>{assertReady();assertChat(c.key);const amount=boundedDays(days.value);if(!globalThis.confirm('两个档案各推进 '+amount+' 天；此操作会重新计算健康及周期衍生状态。继续？'))return;await advanceBoth(c,amount);refresh();await render(page)},true),note('同步推进仅支持整数天，要求全部现存人物档案已注册并关联；自动同步以主引擎本轮实际推进量为准，冲突时不自动回退。'));add(clock);
   const n=section('日程安排');for(const event of c.events){const block=el('details');block.append(el('summary',event.date+' · '+(event.title||'日程')));const title=input('event-title-'+event.id,event.title||''),detail=input('event-note-'+event.id,event.note||''),start=input('event-start-'+event.id,event.start||'08:00'),end=input('event-end-'+event.id,event.end||'09:00');start.type='time';end.type='time';const all=el('input');all.type='checkbox';all.checked=event.allDay!==false;block.append(row('标题',title),row('备注',detail),checkRow(doc,'全天',all),row('开始',start),row('结束',end),button('保存修改',async()=>{assertReady();assertChat(c.key);const patch=eventPatch(title.value,detail.value,start.value,end.value,all.checked);const B=await import('./src/store.js');assertChat(c.key);const result=B.updateCalendarEvent(event.date,event.id,patch);if(!result.ok)throw Error(result.warn||'修改失败');if(result.warn)log(result.warn);saveNotice(doc,'日程修改已提交',{kind:'pending'});refresh();await render(page)}),button('删除日程',async()=>{assertReady();assertChat(c.key);if(!globalThis.confirm('删除这条日程？'))return;const B=await import('./src/store.js');assertChat(c.key);if(!B.deleteCalendarEvent(event.date,event.id))throw Error('日程已不存在');refresh();await render(page)}));n.append(block)}if(!c.events.length)n.append(empty('暂无日程'));add(n);
   const form=section('新增日程'),date=input('bf-event-date',c.date),title=input('bf-event-title'),detail=input('bf-event-note');form.append(row('剧情日期',date),row('标题',title),row('备注',detail),button('保存日程',async()=>{assertReady();assertChat(c.key);if(!date.value.trim()||!title.value.trim())throw Error('请填写日期和标题');const B=await import('./src/store.js');assertChat(c.key);const event=B.addCalendarEvent(date.value.trim());if(!event)throw Error('无法新增日程');const result=B.updateCalendarEvent(event.date,event.id,{title:title.value.trim(),note:detail.value.trim()});if(!result.ok){B.deleteCalendarEvent(event.date,event.id);throw Error(result.warn||'日程保存失败')}saveNotice(doc,'日程已提交保存',{kind:'pending'});refresh();await render(page)},true));add(form)
  }else if(page==='history'){
   if(!requireRole())return;const n=section('楼层记录');add(n);let rows=[];
   try{const S=await import('./scripts/state.js');if(token!==renderToken)return;const s=trackerChat(ctx());for(const x of c.trackerSnapshots.slice(-25).reverse()){if(S.getSnapshotCharacter(s,x.index,role.id))rows.push({...x,source:'健康记录'})}}catch(e){log('健康历史读取失败：'+safeApiError(e))}
   if(token!==renderToken)return;const history=historyFor(ctx(),role.id,rows);for(const x of history){const block=el('details');block.append(el('summary','第 '+(x.floor??'?')+' 楼 · '+x.source),note([x.date,x.reason].filter(Boolean).join(' · ')||'未记录时间'));const detail=el('div');block.append(detail,button('查看状态详情',async()=>{assertIdentity(ctx(),c.key,role.id);detail.replaceChildren();if(x.source==='健康记录'){const S=await import('./scripts/state.js');assertIdentity(ctx(),c.key,role.id);const currentState=trackerChat(ctx());const snap=currentState?.snapshots?.[x.index];if(!snap||Number(snap.createdAt)!==Number(x.at))throw Error('历史列表已变化，请重新打开');const value=S.getSnapshotCharacter(currentState,x.index,role.id);const base=value?.profile?.base||{};detail.append(metrics(Object.fromEntries(['stage','days','vitality','psyStress','age'].filter(k=>base[k]!=null).map(k=>[k,base[k]]))));}else{detail.append(note('周期记录日期：'+(x.date||'未记录')),note('楼层：'+(x.floor??'?')+'；候选：'+(x.swipe??'未记录')))}}));if(x.source==='周期记录'&&Number.isInteger(x.floor)&&x.floor>0){block.append(button('切换该楼排除状态（周期）',async()=>{assertReady();assertChat(c.key);const B=await import('./src/store.js');assertChat(c.key);const index=x.floor-1;B.setExcluded(index,!B.isExcluded(index));log('该楼周期推演排除状态已修改；健康引擎仍按其原规则追踪');await render(page)}))}n.append(block)}if(!history.length)n.append(empty('暂无历史记录'));n.append(note('仅列当前人物近期记录，健康快照可展开状态详情；不执行自动回退。'))
  }else if(page==='diary'){
   if(!requireRole())return;const n=section('人物日记');n.append(itemList(role.diary,x=>[x.time||x.date||x.title||'日记',x.content||x.text||x.summary]));add(n);
   const form=section('编写日记'),date=input('bf-diary-date',c.date),content=el('textarea');content.placeholder='日记正文（可编辑）';const prompt=input('bf-diary-prompt','','可选：日记风格或重点');form.append(row('日期',date),row('写作要求',prompt),content,button('AI 生成草稿',async()=>{const result=await generateDraft(c,role,'diary',{requestedDate:date.value,diaryWritingPrompt:prompt.value});if(!content.isConnected||current!=='diary'||activeId!==role.id)return;date.value=result.time;content.value=result.content}),button('保存日记',async()=>{const draft=diaryDraft(date.value,content.value);if(!globalThis.confirm('保存该日记？同一剧情日的旧日记将被替换。'))return;const T=await import('./scripts/tools.js');await saveRoleMutation(c,role,'manual_diary', (state,settings)=>{if(Number(settings.diaryRecentLimit)<=0)throw Error('日记系统已关闭');const result=T.writeDiaryEntry(state,role.id,draft,{replaceSameDay:true});if(!result?.applied)throw Error(result?.message||'日记写入失败');return result});saveNotice(doc,'日记已保存');await render(page)},true));add(form);
   const memo=section('聊天随手记');const memoText=el('textarea');memoText.value=String(ctx()?.chatMetadata?.biofusion_memo_v1||'');memo.append(memoText,button('保存随手记',async()=>{assertReady();assertChat(c.key);const host=ctx(),meta=host.chatMetadata;if(!meta||typeof host.saveMetadata!=='function')throw Error('宿主不支持聊天存档');const old=meta.biofusion_memo_v1;meta.biofusion_memo_v1=memoText.value.slice(0,20000);try{await host.saveMetadata()}catch(e){if(old===undefined)delete meta.biofusion_memo_v1;else meta.biofusion_memo_v1=old;throw e}log('随手记已保存');saveNotice(doc,'随手记已保存')}));add(memo);
   const a=section('人物成就');a.append(itemList(c.achievements.filter(x=>x.target===role.bodyId||x.target===role.name),x=>[x.name,[x.date,x.why].filter(Boolean).join(' · ')]));add(a);
  }else if(page==='inventory'){
   if(!requireRole())return;const n=section('人物衣柜');n.append(itemList(role.wardrobe,x=>[x.name||x.title||x.id,[x.category,x.slot,x.description].filter(Boolean).join(' · ')]));add(n);
   const edit=section('衣物与穿搭管理');const clothing=input('bf-clothing-name','','衣物名称'),clothingNote=input('bf-clothing-note','','备注'),slot=choices('bf-clothing-slot',[['main','主衣物'],['accessory','配饰']],'main');
   const tool=async(name,args)=>{const T=await import('./scripts/tools.js');return saveRoleMutation(c,role,'biofusion_wardrobe_edit',(state,settings)=>{if(settings.wardrobeSystemEnabled===false)throw Error('衣柜系统已关闭');const result=T.applyToolCall(state,{name,arguments:{...args,female:role.id}},{diaryEnabled:settings.diaryRecentLimit>0});if(!result?.applied)throw Error(result?.message||'衣柜操作失败');return result})};
   edit.append(row('名称',clothing),row('分类',slot),row('备注',clothingNote),button('新增衣物',async()=>{if(!clothing.value.trim())throw Error('请输入衣物名称');await tool('bsAddWardrobeItem',{item:{name:clothing.value.trim(),slot:slot.value,note:clothingNote.value.trim(),...(slot.value==='accessory'?{category:'other'}:{})}});saveNotice(doc,'衣物已保存');await render(page)}));const owned=role.wardrobe.filter(x=>Number.isInteger(Number(x.id))&&Number(x.id)>0);const remove=choices('bf-clothing-remove',owned.map(x=>[String(x.id),x.name||String(x.id)]),'');edit.append(row('删除衣物',remove),button('确认删除',async()=>{if(!remove.value)throw Error('请选择衣物');if(!globalThis.confirm('删除选中衣物？'))return;await tool('bsRemoveWardrobeItem',{itemId:Number(remove.value)});await render(page)}));const main=choices('bf-outfit-main',[['unknown','未指定'],...owned.filter(x=>x.slot==='main').map(x=>[String(x.id),x.name])],String(role.outfit.mainItemId??'unknown'));const accessoryChecks=owned.filter(x=>x.slot==='accessory').map(x=>{const i=el('input');i.type='checkbox';i.checked=role.outfit.accessoryItemIds.map(Number).includes(Number(x.id));return [Number(x.id),i,checkRow(doc,x.name||String(x.id),i)]});edit.append(row('当前主衣物',main),...accessoryChecks.map(x=>x[2]),button('保存穿搭',async()=>{await tool('bsChangeOutfit',{mainItemId:main.value==='unknown'?null:Number(main.value),accessoryItemIds:accessoryChecks.filter(x=>x[1].checked).map(x=>x[0]),wearState:'整齐'});saveNotice(doc,'穿搭已保存');await render(page)}));for(const item of role.outfit.transientItems){edit.append(button('收录 '+(item.name||'临时衣物'),async()=>{await tool('bsAddWardrobeItem',{item});await render(page)}))}add(edit);
   const form=section('衣柜准备'),prompt=input('bf-wardrobe-prompt','','服装风格、场景和需求'),preview=el('textarea');preview.placeholder='生成后可查看及修改 JSON 草稿';let generated=false;form.append(row('备装要求',prompt),button('AI 生成备装',async()=>{const result=additionOnlyWardrobe(await generateDraft(c,role,'wardrobe',{wardrobePrepPrompt:prompt.value,customNotes:''}));if(!preview.isConnected||activeId!==role.id)return;preview.value=JSON.stringify(result,null,2);generated=true}),preview,button('确认加入衣柜',async()=>{if(!generated)throw Error('请先生成备装草稿');const draft=additionOnlyWardrobe(JSON.parse(preview.value));if(!globalThis.confirm('将草稿中的衣物加入衣柜；不会删除原衣物或更改当前穿着。继续？'))return;const R=await import('./scripts/registry.js');await saveRoleMutation(c,role,'wardrobe_prep',(state,settings)=>{if(settings.wardrobeSystemEnabled===false)throw Error('衣柜系统已关闭');return R.applyWardrobePrepResult(state,role.id,draft)});saveNotice(doc,'衣柜已保存');await render(page)},true),note('备装仅新增；复杂衣物属性编辑仍保留兼容工具。'));add(form)
  }else if(page==='skills'){
   if(!requireRole())return;const titleOf=x=>x.name||c.skills.find(k=>String(k.id)===String(x.skillId))?.name||'技能 '+(x.skillId??'');
   const a=section('已习得技能');a.append(itemList(role.skills,x=>[titleOf(x),'等级 '+(x.level??'未记录')+' · 经验 '+(x.exp??'未记录')]));add(a);
   const b=section('天赋');b.append(itemList(role.talents,x=>[titleOf(x),'等级 '+(x.level??'未记录')]));add(b);
   const gen=section('技能与天赋推演'),prompt=input('bf-skill-prompt','','可选：技能设定'),preview=el('textarea');preview.placeholder='生成后可修改 JSON 草稿';let generated=false;gen.append(row('推演要求',prompt),button('生成技能草稿',async()=>{const result=await generateDraft(c,role,'skill',{skillPrompt:prompt.value});if(!preview.isConnected||activeId!==role.id)return;preview.value=JSON.stringify(result,null,2);generated=true}),preview,button('应用技能草稿',async()=>{if(!generated)throw Error('请先生成技能草稿');const draft=JSON.parse(preview.value);if(!draft||typeof draft!=='object'||Array.isArray(draft))throw Error('草稿格式错误');if(!globalThis.confirm('写入该人物的技能与天赋草稿？可能更新现有配置。'))return;const R=await import('./scripts/registry.js');await saveRoleMutation(c,role,'registry_initial_skills',(state,settings)=>{if(settings.skillSystemEnabled===false)throw Error('技能系统已关闭');return R.applyRegistrySkillSetup(state,role.id,draft,{})});saveNotice(doc,'技能档案已保存');await render(page)},true));add(gen);
   const n=section('技能图鉴');n.append(itemList(c.skills,x=>[x.name,x.description]));const name=input('bf-skill-name'),desc=input('bf-skill-description');n.append(row('新技能',name),row('定义',desc),button('添加技能定义',async()=>{assertReady();assertChat(c.key);const [S,K]=await Promise.all([import('./scripts/state.js'),import('./scripts/skill_config.js')]);assertChat(c.key);const state=S.getChatState(ctx(),S.getSettings(ctx())),result=K.registerSkillDefinition(state.skillCatalog,{name:name.value,description:desc.value,body:'any'},state.nextSkillId);if(!result.ok||!result.created)throw Error(result.message||'技能已存在');const old=state.skillCatalog,oldId=state.nextSkillId;state.skillCatalog=result.catalog;state.nextSkillId=result.nextSkillId;try{await S.saveSettingsNow(ctx())}catch(e){state.skillCatalog=old;state.nextSkillId=oldId;throw e}saveNotice(doc,'技能定义已保存');refresh();await render(page)}));add(n)
   const edit=section('技能定义管理'),pick=choices('bf-skill-edit-id',c.skills.map(x=>[String(x.id),x.name]),''),editName=input('bf-skill-edit-name'),editDesc=el('textarea');const fill=()=>{const x=c.skills.find(v=>String(v.id)===pick.value);editName.value=x?.name||'';editDesc.value=x?.description||''};pick.onchange=fill;fill();edit.append(row('选择技能',pick),row('名称',editName),editDesc,button('保存定义修改',async()=>{const K=await import('./scripts/skill_config.js');await saveRoleMutation(c,role,'biofusion_skill_edit',state=>{const result=K.updateSkillDefinition(state.skillCatalog,Number(pick.value),{name:editName.value,description:editDesc.value});if(!result.ok)throw Error(result.message);state.skillCatalog=result.catalog});saveNotice(doc,'技能定义修改已保存');await render(page)}),button('删除未使用定义',async()=>{if(!pick.value)throw Error('请选择技能');if(!globalThis.confirm('删除所选技能定义？已被档案使用的定义不会删除。'))return;const K=await import('./scripts/skill_config.js');await saveRoleMutation(c,role,'biofusion_skill_delete',state=>{if(skillReferenced(state,Number(pick.value)))throw Error('此技能被人物或历史记录引用，无法删除');const result=K.removeSkillDefinition(state.skillCatalog,Number(pick.value));if(!result.ok)throw Error(result.message);state.skillCatalog=result.catalog});await render(page)}));add(edit);
  }else if(page==='family'){
   if(!requireRole())return;const n=section('家庭记录');n.append(itemList(role.children,x=>[x.name||x.registeredAs||'家庭成员',[x.age!=null?'年龄 '+x.age:'',x.registeredAs?'已注册 '+x.registeredAs:''].filter(Boolean).join(' · ')]));add(n);add(note('完整关系图和高级继承编辑暂保留在高级兼容工具。'))
  }else if(page==='backup'){
   const n=section('当前聊天备份');n.append(note('导出两套原始聊天状态、随手记与关联信息，不包含全局 API 设置。文件可能包含私人剧情。'),button('导出聊天档案 JSON',()=>downloadBackup(c),true));const file=el('input');file.type='file';file.accept='.json,application/json';n.append(note('恢复仅支持当前聊天的完整 BioFusion 备份。覆盖当前两套状态但不修改正文。'),file,button('验证并恢复备份',async()=>{assertReady();assertChat(c.key);const chosen=file.files?.[0];if(!chosen)throw Error('请选择备份文件');if(chosen.size>50*1024*1024)throw Error('文件超过 50 MB');const backup=validateBackup(await chosen.text(),c.key);assertReady();assertChat(c.key);if(!globalThis.confirm('确定恢复当前聊天？现有状态将被覆盖。会先导出当前档案，请确认保存。'))return;downloadBackup(c);await restoreBackup(c,backup);saveNotice(doc,'备份已恢复',{refresh:true});refresh();await render(page)}),note('跨聊天迁移、异版本原版文件导入尚未支持。'));add(n);
  }else if(page==='life'){
   if(!requireRole())return;const profile=selectedProfile(ctx(),role.id);if(!profile){add(empty('等待人物档案加载'));return}
   const plan=lifePlan(profile),n=section('生活场景计划'),mode=choices('bf-life-mode',LIFE_MODES.map(x=>[x.id,x.label]),plan.mode);
   const hint=note(LIFE_MODES.find(x=>x.id===plan.mode)?.note||'');mode.onchange=()=>{hint.textContent=LIFE_MODES.find(x=>x.id===mode.value)?.note||''};
   n.append(row('当前生活场景',mode),hint,button('保存生活场景',async()=>{await saveRoleMutation(c,role,'biofusion_life_plan',state=>saveLifePlan(state,role.id,mode.value));saveNotice(doc,'生活场景已保存');await render(page)},true),note('场景选择是人物档案中的计划标记，不自动发送正文或改变生理数值。'));add(n);
   const records=section('剧情连续性记录');for(const x of lifeRows(profile,describeRows(profile.descriptions?.normalDescription,c.minutes))){const block=el('details',undefined,'bf-sensory-item');block.append(el('summary',x.label),el('p',x.value,'bf-sensory-text'));if(x.detail)block.append(note(x.detail));records.append(block)}records.append(note('由现有健康追踪依据明确剧情更新，不额外请求 API。'));add(records);
   const outfit=section('现有衣柜与状态');outfit.append(metrics(role.health),button('查看衣柜',()=>navigate('inventory')),button('查看日程',()=>navigate('calendar')),button('立即推演',runPrimary,true));add(outfit);
  }else if(page==='rules'){
   const n=section('模块开关');add(n);try{const [S,B]=await Promise.all([import('./scripts/state.js'),import('./src/settings.js')]);if(token!==renderToken)return;const s=S.getSettings(ctx()),b=B.settings();
   const items=[['wardrobeSystemEnabled','衣柜',s.wardrobeSystemEnabled!==false],['skillSystemEnabled','技能与天赋',s.skillSystemEnabled!==false],['diaryRecentLimit','日记',S.isDiarySystemEnabled(s)],['cycleEnabled','周期模块',b.enabled!==false],['healthEnabled','健康模块',s.enabled!==false]];
   const checks=items.map(([key,label,value])=>{const i=el('input');i.type='checkbox';i.id='bf-rule-'+key;i.checked=value;n.append(checkRow(doc,label,i));return [key,i]});
   n.append(button('保存功能开关',async()=>{assertReady();assertChat(c.key);const native=S.getSettings(ctx()),body=B.settings(),old={wardrobeSystemEnabled:native.wardrobeSystemEnabled,skillSystemEnabled:native.skillSystemEnabled,diaryRecentLimit:native.diaryRecentLimit,enabled:native.enabled},oldBody=body.enabled;for(const [k,i] of checks){if(k==='cycleEnabled')body.enabled=i.checked;else if(k==='healthEnabled')native.enabled=i.checked;else if(k==='diaryRecentLimit')native[k]=i.checked?Math.max(1,Number(native[k])||5):0;else native[k]=i.checked}try{B.save();await S.saveSettingsNow(ctx());globalThis.__biofusion_refresh_tracker__?.();log('功能开关已保存；请刷新后验证运行状态');saveNotice(doc,'功能开关已提交保存',{kind:'pending',refresh:true})}catch(e){Object.assign(native,old);body.enabled=oldBody;B.save();throw e}},true))}catch(e){n.append(empty('模块读取失败：'+safeApiError(e)))}
  }else if(page==='compat'){
   const n=section('高级工具兼容区');n.append(note('以下是尚未重新实现的原版高级编辑器，仅在你主动打开时显示。普通功能页不会出现原版 HOME 或完整旧面板。'));add(n);
   const links=section('历史档案关联');const holder=el('div');holder.id='bf-links';links.append(holder);add(links);refresh(false);
   for(const g of legacyGroups){const block=el('details');block.append(el('summary',g.label+' · 旧版工具'));for(const [id,label] of g.items){if(['overview','settings','logs','register','body-status'].includes(id))continue;block.append(button(label,()=>navigate(id)))}add(block)}
  }
 }
 return {render,refreshData(){if(!WORK_PAGES.includes(current))return;if(chat!==projectChat(ctx()).key||['overview','health','reproductive','cycle','life'].includes(current))void render(current)},reset(){activeId='';chat=''}};
}
