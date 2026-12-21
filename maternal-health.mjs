// Read-only projection of existing fictional reproductive-health states.
export const MATERNAL_HEALTH_GUIDES=Object.freeze([
 ['假孕健康观察','依据已明确的剧情或检查记录假孕相关身体表现、心理感受、检查依据及缓解情况；区分角色主观怀孕认知与引擎阶段，不将假孕写成真实妊娠。'],
 ['泌乳健康观察','记录明确出现的哺乳、乳房不适、异常分泌、护理及恢复情况，区分已观察事实与模拟阶段；不凭乳房表现推定妊娠，不编造乳量或医学检查。']
].map(Object.freeze));
const fields=new Set(MATERNAL_HEALTH_GUIDES.map(x=>x[0]));
export const isMaternalHealthField=k=>fields.has(k);
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function maternalHealthView(profile,engine={}){
 const p=profile||{},stage=typeof p.base?.stage==='string'?p.base.stage:'',pseudo=stage==='假孕期';
 const days=pseudo&&finite(p.base?.days)?p.base.days:null,limit=pseudo&&finite(engine.pseudoLimit)&&engine.pseudoLimit>0?engine.pseudoLimit:null;
 const enabled=typeof engine.milkEligible==='boolean'?engine.milkEligible:null;
 const constitution=p.immune?.lactating===true,source=constitution?'已有非孕泌乳体质设定':pseudo?'假孕阶段':stage==='产后恢复'?'产后恢复':/^(胚前期|孕早期|孕中期|孕晚期|临产期|逾期|延产期|产兆前驱|第一产程|第二产程|第三产程)$/.test(stage)?'妊娠相关阶段':'无明确阶段来源';
 return {stage:stage||'未记录',pseudo:stage?pseudo:null,days,limit,remaining:days!==null&&limit!==null?Math.max(0,limit-days):null,milkEligible:enabled,milkSource:source,constitution};
}
const EMPTY='暂无明确观察记录';
const knownText=v=>typeof v==='string'&&v.trim()&&!/^(?:暂无明确观察记录|未记录|待记录|待观察|健康状态待评估|未知|未评估)[。；;\s]*$/.test(v.trim());
const rowsOf=p=>Array.isArray(p?.descriptions?.normalDescription)?p.descriptions.normalDescription:[];
function actualRow(profile,label){
 const row=rowsOf(profile).find(x=>x?.name===label&&knownText(x.value));
 return row?{label,value:row.value,updatedAt:finite(row.updatedAt)?row.updatedAt:null,source:'剧情健康追踪'}:null;
}
function phaseObservation(v,label){
 if(label==='假孕健康观察'){
  if(v.pseudo===true)return '当前为假孕阶段'+(v.days===null?'':'，已过 '+Number(v.days.toFixed(2))+' 天')+'；尚不能据此确认真实妊娠，继续核查实际身体表现与检查依据。';
  if(v.pseudo===false)return '当前引擎为'+v.stage+'，不处于假孕阶段；是否存在相关症状仍以剧情观察为准。';
 }else if(v.stage!=='未记录'||v.constitution){
  return v.milkSource==='无明确阶段来源'?'当前阶段未提供明确泌乳来源；实际乳汁分泌及乳房健康情况待观察。':'当前有'+v.milkSource+'相关的健康观察背景；实际是否泌乳、不适及恢复仍需剧情或检查证据。';
 }
 return '';
}
export function maternalHealthRows(profile){
 const v=maternalHealthView(profile);
 return MATERNAL_HEALTH_GUIDES.map(([label])=>actualRow(profile,label)||{label,value:phaseObservation(v,label)||EMPTY,updatedAt:null,source:phaseObservation(v,label)?'原引擎状态摘要':'尚无依据'});
}
// This is a checklist for the already-running health tracker, not another API request.
export function maternalReview(state,targets){
 const allowed=new Set(Array.isArray(targets)?targets:[]);
 return Object.entries(state?.characters||{}).flatMap(([id,c])=>{
  if(c?.initialized!==true||!c.profile||!allowed.has(id))return [];
  const v=maternalHealthView(c.profile);
  return [{character:id,stage:v.stage,milkSource:v.milkSource,missing:MATERNAL_HEALTH_GUIDES.map(x=>x[0]).filter(label=>!actualRow(c.profile,label))}];
 });
}
export function maternalSnapshotRows(snapshots,read){
 if(typeof read!=='function')return [];
 const result=[];let previous=null;
 for(const s of (Array.isArray(snapshots)?snapshots:[]).slice(-30)){
  const character=read(s.index);if(character?.initialized!==true||!character.profile)continue;
  const v=maternalHealthView(character.profile),notes=MATERNAL_HEALTH_GUIDES.map(([label])=>actualRow(character.profile,label)).filter(Boolean);
  const signature=JSON.stringify([v.stage,v.milkSource,notes.map(x=>[x.label,x.value])]);
  const relevant=v.pseudo===true||v.constitution||v.milkSource!=='无明确阶段来源'||notes.length>0;
  if(signature!==previous&&relevant)result.push({floor:s.floor??null,stage:v.stage,days:v.days,milkSource:v.milkSource,notes});
  previous=signature;
 }
 return result.reverse();
}
export const MATERNAL_HEALTH_RULE='[BioFusion 假孕与泌乳专项核查] 每次健康追踪必须逐一检查 biofusion_maternal_review 中的已注册人物。假孕健康观察、泌乳健康观察是 normalDescription 的独立字段，首次缺失或本轮明确剧情事实发生变化时，必须调用 bsSetDescription，以 female 指定人物，options.normalDescription 以对应原字段名为键。利用本轮明确健康事件、既有角色档案及普通护理记录，客观总结与假孕、产后恢复、乳房健康、实际哺乳、不适及恢复有关的已知事实；不得直接复述露骨内容，不预测性反应或诱导机制。区分已确认事实、引擎阶段与未知情况。无明确观察时可说明当前已知引擎阶段及仍待观察的事项，不编造症状、乳量、诊断或医学检查；无变化不重复重写。假孕不是已确认着床妊娠，不写入胎儿、胎心、胎盘、羊水或孕龄；泌乳不能证实妊娠。人物不在场时仅核对已有档案，不编造其活动。仅记录一般健康、实际护理与恢复，不修改原阶段、不重复推进时间或调整生理数值。';
