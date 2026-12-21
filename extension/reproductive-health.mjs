// Clinical observation archive only: no erotic response models or inferred measurements.
import {organCoverage,SENSORY_FIELDS} from './sensory-profile.mjs';
export const CLINICAL_GUIDES=Object.freeze([
 ['器官检查与测量','仅依据明确检查结果或已有医学档案记录器官解剖特征、检查项目、测量值及单位、检查来源；缺少资料时留空或注明待检查，不根据剧情猜测尺寸，不模拟性反应。'],
 ['局部不适与组织状态','记录已明确的疼痛、肿胀、麻木、炎症等健康观察与持续时间，不虚构疾病或身体反应。'],
 ['体力负担与恢复','依据已知活动、疲劳、休息与症状变化记录恢复过程；不重复扣减体力，不自动计算刺激累积或过载。']
].map(Object.freeze));
const fields=new Set(CLINICAL_GUIDES.map(x=>x[0]));
export const isClinicalField=k=>fields.has(k);
export const RECOVERY_STATES=Object.freeze([['unknown','待观察'],['stable','稳定'],['resting','休养中'],['improving','好转'],['resolved','已恢复'],['worsening','症状加重']].map(Object.freeze));
export const DISCOMFORT_STATES=Object.freeze([['unknown','未评估'],['none','无已知不适'],['mild','轻度'],['moderate','中度'],['severe','重度']].map(Object.freeze));
// Specific ordinary clinical measurements, not a sexual size or compatibility model.
export const MEASUREMENTS=Object.freeze({
 '乳房健康':[['lesion','已知病灶直径','mm']],
 '乳头与乳晕健康':[['lesion','已知皮损直径','mm']],
 '阴蒂健康':[['lesion','已知病灶直径','mm']],
 '外阴健康':[['lesion','已知病灶直径','mm']],
 '阴道健康':[['lesion','已知病灶直径','mm']],
 '宫颈健康':[['length','宫颈长度','mm']],
 '子宫健康':[['length','子宫纵径','mm'],['width','子宫横径','mm'],['depth','子宫前后径','mm']],
 '肛门与直肠健康':[['lesion','已知病灶直径','mm']]
});
const names=new Set(SENSORY_FIELDS.map(x=>x.name));
const valid=(choices,v)=>choices.some(x=>x[0]===v);
export function clinicalRows(rows){const list=Array.isArray(rows)?rows:[];return CLINICAL_GUIDES.map(([label])=>list.find(x=>x?.label===label)||{label,value:'暂无检查或观察记录',detail:''})}
export function clinicalHistory(profile){return (Array.isArray(profile?.biofusionClinicalHistory)?profile.biofusionClinicalHistory:[]).filter(x=>x&&names.has(x.organ)&&typeof x.source==='string').slice(-100).reverse()}
export function clinicalCurrent(profile,name){return clinicalHistory(profile).find(x=>x.organ===name)||null}
export function saveClinicalObservation(state,id,organ,data){
 const c=Object.hasOwn(state?.characters||{},id)?state.characters[id]:null;
 if(c?.initialized!==true||!c.profile||!names.has(organ))throw Error('仅可编辑已注册人物的有效器官档案');
 const p=c.profile,rows=(Array.isArray(p.descriptions?.normalDescription)?p.descriptions.normalDescription:[]).map(x=>({label:x.name,value:x.value}));
 if(!organCoverage(rows,p).present.some(x=>x.label===organ))throw Error('请先确认器官存在');
 if(!valid(RECOVERY_STATES,data.recovery)||!valid(DISCOMFORT_STATES,data.discomfort))throw Error('无效健康状态');
 const source=String(data.source||'').trim().slice(0,300),observation=String(data.observation||'').trim().slice(0,1000);
 const values={};
 for(const [key] of MEASUREMENTS[organ]||[]){const raw=String(data.values?.[key]??'').trim();if(!raw)continue;const n=Number(raw);if(!Number.isFinite(n)||n<0||n>10000)throw Error('测量值必须为有效非负数字');values[key]=n}
 if(!source)throw Error('请填写记录来源');
 const entry={organ,source,observation,values,recovery:data.recovery,discomfort:data.discomfort,minutes:Number.isFinite(state.minutesPassed)?state.minutesPassed:null};
 p.biofusionClinicalHistory=[...clinicalHistory(p).reverse(),entry].slice(-100);return entry;
}

// Form defaults are an evidence-only view, not a new examination or an automatic diagnosis.
const uncertain=/待评估|待测|待查|未测|未查|未检查|无检查|暂无|尚无|不确定|可能|疑似|预计|预测|参考值|正常范围|假设|如果|建议|计划|模型|推演|约为|例如|曾经|过去|并非|不是|[?？]/;
const trim=v=>typeof v==='string'?v.trim():'';
const split=v=>trim(v).split(/[；;。\n，,]+/).map(x=>x.trim()).filter(Boolean);
const esc=v=>v.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&');
const aliases={
 '子宫健康':{length:'子宫纵径|子宫长径|子宫长度',width:'子宫横径|子宫宽度',depth:'子宫前后径'},
 '宫颈健康':{length:'宫颈长度|宫颈长径'}
};
const finiteMeasurement=n=>typeof n==='number'&&Number.isFinite(n)&&n>0&&n<=10000;
function readMeasurements(organ,texts){
 const values={};
 for(const [key,label] of MEASUREMENTS[organ]||[]){
  const pattern=aliases[organ]?.[key]||esc(label.replace(/^已知/,''));
  const rx=new RegExp('(?:'+pattern+')\\s*(?:为|是|测得|[:：=])?\\s*(\\d+(?:\\.\\d+)?)\\s*(mm|毫米|cm|厘米)(?![a-zA-Z])','gi');
  const found=[];
  for(const text of texts)for(const clause of split(text)){
   if(uncertain.test(clause)||/没有|未见|未检出|否认|不超过|小于|大于|至少|至多|范围/.test(clause))continue;
   for(const match of clause.matchAll(rx)){const n=Number(match[1])*(/^(cm|厘米)$/i.test(match[2])?10:1);if(finiteMeasurement(n))found.push(Number(n.toFixed(3)));}
  }
  if(found.length&&new Set(found).size===1)values[key]=found[0];
 }
 return values;
}
function explicitState(texts,choices,kind){
 const found=[];
 const pattern=kind==='discomfort'?{none:/^(?:不适程度\s*[:：]\s*)?(?:无已知不适|无不适|明确无不适|本人否认不适)$/,mild:/^(?:不适程度\s*[:：]\s*)?(?:轻度|轻度不适|轻度疼痛|轻微不适|轻微疼痛)$/,moderate:/^(?:不适程度\s*[:：]\s*)?(?:中度|中度不适|中度疼痛)$/,severe:/^(?:不适程度\s*[:：]\s*)?(?:重度|重度不适|重度疼痛|严重不适|严重疼痛)$/}:{stable:/^(?:恢复状态\s*[:：]\s*)?(?:稳定|状态稳定)$/,resting:/^(?:恢复状态\s*[:：]\s*)?(?:休养中|正在休养)$/,improving:/^(?:恢复状态\s*[:：]\s*)?(?:好转|逐步好转|症状好转|不适缓解)$/,resolved:/^(?:恢复状态\s*[:：]\s*)?(?:已恢复|明确已恢复|症状已消失)$/,worsening:/^(?:恢复状态\s*[:：]\s*)?(?:症状加重|不适加重)$/};
 for(const text of texts)for(const clause of split(text)){if(uncertain.test(clause))continue;for(const [key,rx] of Object.entries(pattern))if(rx.test(clause)&&choices.some(x=>x[0]===key))found.push(key);}
 return new Set(found).size===1?found[0]:'unknown';
}
export function clinicalAutoFill(profile,organ){
 const descriptions=Array.isArray(profile?.descriptions?.normalDescription)?profile.descriptions.normalDescription:[];
 const rows=descriptions.map(x=>({label:x.name,value:x.value}));
 if(!names.has(organ)||!organCoverage(rows,profile).present.some(x=>x.label===organ))return null;
 const specific=trim(descriptions.find(x=>x?.name===organ)?.value);
 // The per-organ field is attributed to this organ. Generic clinical descriptions are usable only
 // for a measurement whose label itself identifies the organ; never borrow another organ's severity.
 const measurements=trim(descriptions.find(x=>x?.name==='器官检查与测量')?.value);
 const texts=[specific,...(aliases[organ]?[measurements]:[])];
 const values=readMeasurements(organ,texts);
 const sources=[];
 const notes=split(specific).filter(x=>!(/^(?:已确认存在|确认存在|确定存在|明确存在|存在|器官存在|保留完整|结构存在|健康状态待评估|存在情况待确认|暂无明确观察记录|未记录|待观察|已有该器官检查测量记录|已有宫颈长度检查记录)$/.test(x)));
 const observation=notes.join('；').slice(0,1000);
 if(observation||Object.keys(values).length)sources.push('人物基础档案／健康追踪');
 if(organ==='宫颈健康'){
  const exams=(Array.isArray(profile?.biofusionExamRecords)?profile.biofusionExamRecords:[]).filter(x=>x?.key==='cervixLength'&&x.group==='maternal'&&/^\d+(?:\.\d+)? mm$/.test(String(x.value))&&finiteMeasurement(parseFloat(x.value)));
  const last=exams.at(-1);
  if(last){values.length=parseFloat(last.value);sources.push('已有宫颈检查记录'+(Number.isInteger(last.floor)?'（第'+last.floor+'楼）':''));}
 }
 const discomfort=explicitState([specific],DISCOMFORT_STATES,'discomfort'),recovery=explicitState([specific],RECOVERY_STATES,'recovery');
 if(!sources.length&&discomfort==='unknown'&&recovery==='unknown')return null;
 return {organ,values,discomfort,recovery,source:sources.join('；')||'人物健康档案',observation,automatic:true};
}
export function clinicalFormDefaults(profile,organ){
 const manual=clinicalCurrent(profile,organ),automatic=clinicalAutoFill(profile,organ);
 return {current:manual||automatic,automatic,manual};
}
export const CLINICAL_AUTOFILL_RULE='[检查与恢复档案自动填入] 每次健康追踪和补齐器官记录时，读取已注册人物的基础档案、角色卡及明确归属的健康观察。每个已确认存在的器官，若有已知事实，请通过原有 bsSetDescription 在该器官专属 normalDescription 中以分号分隔记录；可用「不适程度：轻度／中度／重度／无已知不适」「恢复状态：稳定／休养中／好转／已恢复／症状加重」，仅在有明确依据时写对应选项；已知的客观检查使用原项目名、数值和单位，例如子宫纵径、横径、前后径及宫颈长度。其他器官病灶直径仅在明确检查有病灶及测量结果时写入。没有检查值留空，不把常见尺寸、身体外观、性别、种族、模型估计或性化描写换算为检查数值；未知状态不当作正常。不确认存在或手动设为不存在的器官不自动填入。旧档案可用于补齐明确事实，不重算剧情时间或重复结算。';

const clinicalKnown=v=>typeof v==='string'&&v.trim()&&!/^(?:暂无检查或观察记录|暂无明确观察记录|未记录|待记录|待观察|未知|未评估|健康状态待评估)[。；;\s]*$/.test(v.trim());
export function clinicalReview(state,targets){
 const allowed=new Set(Array.isArray(targets)?targets:[]);
 return Object.entries(state?.characters||{}).flatMap(([id,c])=>{
  if(c?.initialized!==true||!c.profile||!allowed.has(id))return [];
  const rows=Array.isArray(c.profile.descriptions?.normalDescription)?c.profile.descriptions.normalDescription:[];
  return [{character:id,missing:CLINICAL_GUIDES.map(x=>x[0]).filter(label=>!rows.some(x=>x?.name===label&&clinicalKnown(x.value)))}];
 });
}
export function clinicalObservationRows(profile){
 const list=Array.isArray(profile?.descriptions?.normalDescription)?profile.descriptions.normalDescription:[];
 return CLINICAL_GUIDES.flatMap(([label])=>{const x=list.find(y=>y?.name===label&&clinicalKnown(y.value));return x?[{label,value:x.value,updatedAt:Number.isFinite(x.updatedAt)?x.updatedAt:null}]:[]});
}
export function clinicalChangeHistory(snapshots,read){
 if(typeof read!=='function')return [];
 const out=[];let previous=new Map();
 for(const s of (Array.isArray(snapshots)?snapshots:[]).slice(-60)){
  const c=read(s.index);if(c?.initialized!==true||!c.profile)continue;
  const current=new Map(clinicalObservationRows(c.profile).map(x=>[x.label,x.value]));
  const changes=[...current].filter(([label,value])=>previous.get(label)!==value);
  if(changes.length)out.push({floor:s.floor??null,changes});
  previous=current;
 }
 return out.reverse();
}
export function clinicalSummary(profile,rows){
 const actual=clinicalObservationRows(profile);
 const drafts=SENSORY_FIELDS.map(x=>clinicalAutoFill(profile,x.name)).filter(Boolean);
 const measurements=drafts.flatMap(x=>(MEASUREMENTS[x.organ]||[]).filter(([k])=>Number.isFinite(x.values[k])).map(([k,label,unit])=>x.organ+'：'+label+' '+x.values[k]+' '+unit));
 const discomfort=drafts.filter(x=>x.discomfort!=='unknown').map(x=>x.organ+'：'+DISCOMFORT_STATES.find(y=>y[0]===x.discomfort)?.[1]);
 const recovery=drafts.filter(x=>x.recovery!=='unknown').map(x=>x.organ+'：'+RECOVERY_STATES.find(y=>y[0]===x.recovery)?.[1]);
 return CLINICAL_GUIDES.map(([label],i)=>{
  const old=actual.find(x=>x.label===label);
  if(old)return (Array.isArray(rows)?rows:[]).find(x=>x.label===label)||{label,value:old.value,detail:'剧情健康追踪'};
  const known=[measurements,discomfort,recovery][i];
  return {label,value:known.length?known.join('；'):'等待本轮专项核查；尚无明确依据',detail:known.length?'已有结构化档案摘要':'不自动虚构检查或症状'};
 });
}
export const CLINICAL_REVIEW_RULE='[BioFusion 健康变化专项核查] 每轮健康追踪逐一核查 biofusion_clinical_review 中的已注册人物。对器官检查与测量、局部不适与组织状态、体力负担与恢复三个 normalDescription 字段，首次缺失或明确健康事实变化时必须使用 bsSetDescription，female 为对应人物，options.normalDescription 使用上述原字段名。综合已知人物档案及新剧情中的客观健康事实，分别记录明确检查项目、已知不适及组织状态、活动负担与休养恢复；没有测量值、症状或检查依据时明确写待观察，不编造。不要直接复述露骨内容、不推演性反应、刺激耐受或器官开发，不把身体反应当作同意，不重复计算时间、体力或生理状态。幕外人物仅核查已有档案，不编造新活动。已有有效记录不因无变化而覆盖。';
