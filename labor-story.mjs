import {promptRatio} from './prompt-budget.mjs';
// Fictional, non-graphic obstetric story cues. No clinical diagnostic or treatment engine.
import {currentChatId,registeredEntries,trackerChat} from './registry.mjs';
export const LABOR_KEY='biofusion_labor_story_v1';
export const PROMPT_KEY='biofusion_labor_story';
export const LABOR_TYPES=Object.freeze([
 {id:'delay',group:'难产与产程异常',label:'产程延缓或停滞',terms:['产程延缓','产程停滞','产程延长','活跃期停滞','宫口扩张停滞','胎头下降停滞'],note:'产程进展比预期缓慢或停止。'},
 {id:'contractions',group:'难产与产程异常',label:'宫缩乏力或不协调',terms:['宫缩乏力','宫缩不协调','子宫收缩乏力'],note:'宫缩动力或协调性异常。'},
 {id:'malposition',group:'难产与产程异常',label:'胎位或胎先露异常',terms:['胎位异常','胎先露异常','臀位','横位','持续性枕后位','持续性枕横位'],note:'胎位或先露可能增加分娩困难。'},
 {id:'disproportion',group:'难产与产程异常',label:'头盆不称或产道因素',terms:['头盆不称','胎盆不称','产道梗阻','骨盆狭窄'],note:'胎儿与产道之间的适配或通行问题。'},
 {id:'shoulder',group:'难产与产程异常',label:'肩难产',terms:['肩难产'],note:'独立的分娩急症情节，仅在相关分娩阶段考虑。'},
 {id:'fetal',group:'其他分娩并发情况',label:'胎儿窘迫或胎心异常',terms:['胎儿窘迫','胎心异常','胎心监护异常'],note:'已有剧情提示胎儿状态需要专业评估。'},
 {id:'cord',group:'其他分娩并发情况',label:'脐带脱垂',terms:['脐带脱垂'],note:'独立的产科急症情节。'},
 {id:'placenta',group:'其他分娩并发情况',label:'胎盘早剥',terms:['胎盘早剥'],note:'独立的产科急症情节。'},
 {id:'bleeding',group:'其他分娩并发情况',label:'分娩相关异常出血',terms:['异常出血','产前出血','产后出血'],note:'需要依据剧情区分发生阶段与具体原因。'}
].map(x=>Object.freeze({...x,terms:Object.freeze(x.terms)})));
const types=new Map(LABOR_TYPES.map(x=>[x.id,x]));
export const normalizeLaborIds=ids=>[...new Set(Array.isArray(ids)?ids.filter(id=>types.has(id)):[])];
export const laborLabel=id=>types.get(id)?.label||'未知分类';
export function laborEligible(profile){
 const stage=String(profile?.base?.stage||'');
 return !/产后|流产|终止妊娠/.test(stage)&&/孕|妊娠|产兆|产程|分娩|临产/.test(stage);
}
export function laborSelection(ctx){
 const key=currentChatId(ctx),v=ctx?.chatMetadata?.[LABOR_KEY];
 if(!key||v?.chat!==key||!registeredEntries(ctx).some(x=>x.id===v.role))return null;
 const ids=normalizeLaborIds(v.ids);return ids.length?{chat:key,role:v.role,ids}:null;
}
export function laborPrompt(ctx){
 const v=laborSelection(ctx);
 if(!v||!laborEligible(trackerChat(ctx)?.characters?.[v.role]?.profile))return '';
 const role=registeredEntries(ctx).find(x=>x.id===v.role);
 const name=String(role.name).replace(/[\r\n<>{}]/g,' ').slice(0,100);
 const selected=v.ids.map(id=>laborLabel(id)).join('、');
 return '[BioFusion · 虚构分娩剧情方向]\n人物：'+name+'\n用户选择的可选情节：'+selected+'。\n仅在与当前孕期、产程和已有剧情相符时，自然引入所选情节；未发生前视为创作方向而非确诊，不强制发生、不跳过剧情、不直接决定分娩结局。以非色情、非血腥的健康与情节描写呈现；人物保留自主选择，涉及急症时体现专业医护评估，不提供操作或用药教程。不得将这一设定冒充真实检查、自动修改生理数值或添加与当前情节无关的并发情况。';
}
export function syncLaborPrompt(getCtx,runtime){
 const c=getCtx();if(typeof c?.setExtensionPrompt!=='function')return false;
 const text=runtime?.active==='fusion'&&!runtime.stop&&promptRatio(c)===100?laborPrompt(c):'';
 // Host filter is evaluated at generation time; a stale prompt cannot enter another chat.
 const filter=()=>{try{return !!text&&runtime?.active==='fusion'&&!runtime.stop&&promptRatio(getCtx())===100&&laborPrompt(getCtx())===text}catch{return false}};
 c.setExtensionPrompt(PROMPT_KEY,text,1,2,false,0,filter);
 return true;
}
export async function saveLaborSelection(getCtx,runtime,chat,role,ids){
 const c=getCtx();if(runtime?.active!=='fusion'||runtime.stop||runtime.lease||runtime.coordination||runtime.clockSync)throw Error('请等待当前推演结束');
 if(currentChatId(c)!==chat||!registeredEntries(c).some(x=>x.id===role))throw Error('聊天或人物已切换');
 const normalized=normalizeLaborIds(ids),meta=c.chatMetadata;
 if(!meta||typeof c.saveMetadata!=='function'||typeof c.setExtensionPrompt!=='function')throw Error('宿主不支持剧情提示词或聊天存档');
 const old=meta[LABOR_KEY];
 if(!normalized.length&&laborSelection(c)?.role!==role)throw Error('当前人物没有已推送的情节');
 if(normalized.length)meta[LABOR_KEY]={chat,role,ids:normalized};else delete meta[LABOR_KEY];
 try{await c.saveMetadata();if(currentChatId(getCtx())!==chat)throw Error('保存期间聊天已切换，请检查原聊天');if(!syncLaborPrompt(getCtx,runtime))throw Error('提示词注入不可用')}
 catch(e){if(old===undefined)delete meta[LABOR_KEY];else meta[LABOR_KEY]=old;if(currentChatId(getCtx())===chat){try{await c.saveMetadata()}catch{}try{syncLaborPrompt(getCtx,runtime)}catch{}}throw e}
 return normalized;
}
const uncertain=/未见|未发现|未出现|没有|并无|无明显|排除|否认|并非|不是|尚未|可能|疑似|怀疑|担心|风险|预计|假如|如果|假设|计划|希望|选择|设定|示例|例如|参考|模型|推演|[?？]/;
export function laborClues(message,characters){
 if(!message||message.is_system||typeof message.mes!=='string')return [];
 const roles=Object.entries(characters||{}).filter(([,v])=>v?.initialized===true&&v.profile).map(([id,v])=>({id,name:String(v.name||id).trim(),profile:v.profile})).filter(x=>x.name.length>=2);
 const out=[];
 for(const sentence of message.mes.slice(0,100000).split(/[。！；;\n]/)){
  if(uncertain.test(sentence))continue;
  const matched=roles.filter(x=>sentence.includes(x.name));if(matched.length!==1)continue;
  const role=matched[0];if(!laborEligible(role.profile)&&!/产后/.test(String(role.profile?.base?.stage||'')))continue;
  if(!/产程|分娩|临产|产后|产科|医生|医师|检查|诊断|监护|报告/.test(sentence))continue;
  for(const t of LABOR_TYPES)if(t.terms.some(word=>sentence.includes(word)))out.push({roleId:role.id,id:t.id});
 }
 return [...new Map(out.map(x=>[JSON.stringify([x.roleId,x.id]),x])).values()];
}
export function recordLaborClues(chatState,message,index){
 if(!Number.isInteger(index)||index<0)return 0;
 let count=0;
 for(const x of laborClues(message,chatState?.characters)){
  const p=chatState.characters[x.roleId].profile,history=Array.isArray(p.biofusionLaborClues)?p.biofusionLaborClues:[];
  const event={id:x.id,floor:index+1,swipe:message.swipe_id??null};
  if(history.some(y=>y.id===event.id&&y.floor===event.floor&&y.swipe===event.swipe))continue;
  p.biofusionLaborClues=[...history,event].slice(-100);count++;
 }
 return count;
}
export function laborView(profile){
 const history=(Array.isArray(profile?.biofusionLaborClues)?profile.biofusionLaborClues:[]).filter(x=>types.has(x?.id)&&Number.isInteger(x.floor)).slice(-100).reverse();
 const list=profile?.descriptions?.pregnantDescription;
 const assessment=Array.isArray(list)?list.find(x=>x?.name==='难产剧情判断')?.value:'';
 return {history,assessment:typeof assessment==='string'?assessment:''};
}
export const LABOR_GUIDE='*难产剧情判断|每轮按当前已注册人物的产程、胎位、宫缩、母胎状况与已有剧情检查，分别记录：当前是否有明确分娩困难、已确认或疑似的分类、判断依据、发生或缓解变化。区分产程延缓/停滞、宫缩乏力/不协调、胎位或先露异常、头盆不称/产道因素、肩难产；胎儿窘迫、脐带脱垂、胎盘早剥、异常出血列为其他并发情况。单纯孕周或模型数值不构成诊断；无新依据写暂无线索或保留已有明确记录；不虚构检查、结局或治疗，不重复修改时间和状态。仅用客观非色情的剧情健康描述。';
