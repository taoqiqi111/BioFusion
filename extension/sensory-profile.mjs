// Anatomical health observations for fictional characters. No inferred or sexual response scoring.
export const SENSORY_FIELDS=Object.freeze([
 ['乳房健康','乳房及周围组织','胀痛、肿块、肿胀、皮肤变化'],
 ['乳头与乳晕健康','乳头与乳晕','触痛、皮肤破损、异常分泌或哺乳相关不适'],
 ['阴蒂健康','阴蒂及周围组织','疼痛、麻木、肿胀或持续不适'],
 ['外阴健康','外阴组织','皮肤变化、瘙痒、红肿、疼痛'],
 ['阴道健康','阴道及周围组织','疼痛、干涩、异常分泌、出血或不适'],
 ['宫颈健康','宫颈与宫颈口','已有检查记录、异常出血或炎症相关信息'],
 ['子宫健康','子宫及其相关组织','下腹疼痛、痉挛、出血、已知周期及孕期变化'],
 ['肛门与直肠健康','肛门、直肠及周围组织','排便疼痛、出血、瘙痒、肿胀及其他不适']
].map(([name,region,observations])=>Object.freeze({name,region,observations})));
export const LEGACY_SENSORY_FIELDS=Object.freeze(['头面部敏感','颈肩敏感','胸背敏感','腹部敏感','腰髋敏感','上肢敏感','下肢敏感','触觉与敏感变化']);
export const SENSORY_GUIDE=SENSORY_FIELDS.map(({name,region,observations})=>'*'+name+'|'+region+'；仅依据已有健康档案和剧情记录'+observations+'，注明已知位置、症状程度、持续时间、诱因与恢复情况；如日常衣物摩擦导致不适或主动避开疼痛部位，可记录已经发生的可观察动作及对生活的影响，不推定反应。有明确基础档案或检查结果时，使用独立分号项记录对应器官的检查项目、数值及单位；已明确的不适程度与恢复状态分别使用「不适程度：轻度／中度／重度／无已知不适」「恢复状态：稳定／休养中／好转／已恢复／症状加重」，无依据保留未知。内部器官的检查结果不可凭空推断，必须注明器官存在情况（已确认存在／已确认不存在／存在情况待确认）。已确认存在时，即使没有新症状，也须记录当前已知健康状态；缺少检查依据时写健康状态待评估，不得把无记录当作健康正常。仅使用客观、非色情的医学健康记录措辞。').join('\n');
const names=new Set(SENSORY_FIELDS.map(x=>x.name));
const archived=new Set(LEGACY_SENSORY_FIELDS);
export const isSensoryField=name=>names.has(name)||archived.has(name);
export function sensoryRows(rows){
 const source=Array.isArray(rows)?rows:[];
 return SENSORY_FIELDS.map(({name,region})=>{
  const found=source.find(x=>x?.label===name&&typeof x.value==='string'&&x.value.trim()&&!['未记录','待记录','待观察'].includes(x.value.trim()));
  return {label:name,value:found?found.value:'未记录',detail:[region,found?.value===ORGAN_UNKNOWN?'尚无已确认的健康观察':found?.detail||'等待已有档案或剧情提供依据'].join(' · ')};
 });
}

export const ORGAN_UNKNOWN='存在情况待确认；健康状态待评估';
// Accept common explicit status wording, never treat an anatomical term alone as evidence.
const stripStatus=v=>String(v??'').trim().replace(/^[*【\[]+/,'').replace(/^(?:器官)?(?:存在状态|存在情况|状态)\s*[:：]\s*/,'').trim();
export function organPresence(value){
 const s=stripStatus(value),boundary='(?:[；;：:，,。！\\s）)】\\]]|$)';
 if(new RegExp('^(?:已确认不存在|确认不存在|确定不存在|明确不存在|不存在|已缺失|已切除)'+boundary).test(s))return 'absent';
 if(new RegExp('^(?:已确认存在|确认存在|确定存在|明确存在|存在|器官存在|保留完整|结构存在)'+boundary).test(s))return 'present';
 return 'unknown';
}
const prefixFor=v=>v==='present'?'已确认存在':'已确认不存在';
export const isOrganRecord=name=>names.has(name);
// A symptom-only update must not erase a known existence status; a new explicit status can.
export function mergeOrganText(previous,next){
 const old=organPresence(previous),incoming=organPresence(next);
 if(incoming!=='unknown'||old==='unknown')return next;
 if(/^(?:存在情况待确认|存在状态待确认|待确认|未知|未记录|健康状态待评估)(?:[；;。\\s]|$)/.test(String(next).trim()))return previous;
 return prefixFor(old)+'；'+String(next).trim();
}
// Only explicit, attributed and unambiguous clinical measurements are used as local evidence.
export function organEvidence(profile,name){
 const list=Array.isArray(profile?.biofusionExamRecords)?profile.biofusionExamRecords:[];
 if(name==='宫颈健康'&&list.some(x=>x?.key==='cervixLength'&&x.group==='maternal'&&/^[0-9]+(?:\.[0-9]+)? mm$/.test(String(x.value))&&parseFloat(x.value)>0))return '已有宫颈长度检查记录';
 const records=Array.isArray(profile?.biofusionClinicalHistory)?profile.biofusionClinicalHistory:[];
 if(records.some(x=>x?.organ===name&&typeof x.source==='string'&&x.source.trim()&&Object.values(x.values||{}).some(v=>Number.isFinite(v)&&v>0)))return '已有该器官检查测量记录';
 return '';
}
export function resolvedOrganPresence(profile,name,value){
 const explicit=organPresence(value);
 if(explicit!=='unknown')return {presence:explicit,source:'档案记录'};
 const evidence=organEvidence(profile,name);
 return evidence?{presence:'present',source:evidence}:{presence:'unknown',source:'等待设定或剧情依据'};
}
// Pass explicit pending work to the existing health request, including offscreen profiles.
export function organReview(chatState,targets){
 const out=[];
 const keys=new Set(Array.isArray(targets)?targets:[]);
 for(const [id,c] of Object.entries(chatState?.characters||{})){
  if(c?.initialized!==true||!c.profile||!keys.has(id))continue;
  const rows=Array.isArray(c.profile.descriptions?.normalDescription)?c.profile.descriptions.normalDescription:[];
  const pending=[],known={},manual={};
  for(const {name} of SENSORY_FIELDS){
   const override=manualOrganPresence(c.profile,name);
   const record=rows.find(x=>x?.name===name);
   const status=resolvedOrganPresence(c.profile,name,record?.value).presence;
   if(override!=='auto'){manual[name]=override;continue}
   if(status==='unknown')pending.push(name);else known[name]=status;
  }
  if(pending.length)out.push({character:id,pending,known,manual});
 }
 return out;
}
export const ORGAN_REVIEW_RULE='[器官档案待确认专项核查]\n本轮必须核查 biofusion_organ_review 中每名已注册人物的 pending 字段，即使人物不在场、此前已经建档或本楼没有新的检查，也应利用明确归属的角色卡、世界书及既有剧情背景核查解剖设定。普通人体的明确解剖设定可用于补齐相应器官存在情况，不把性别身份、种族默认值或单纯器官名称当作证据；特殊设定优先。旧剧情仅用于核对稳定的解剖事实，不重新结算任何事件或时间。能确认时，务必调用现有 bsSetDescription，female 使用对应 character，options.normalDescription 以 pending 中的原字段名为键，值以「已确认存在；」或「已确认不存在；」开头，后附简短依据及已知健康状态；健康未检查则写健康状态待评估。无可靠依据仍保留待确认，不把待确认当成不存在。manual 中的手动选择不得改写，known 中的已知状态除非有明确新设定或医学记录否则保留。仅记录客观、非色情的解剖及健康信息。';
// Called only for initialized characters, after the native description schema migration.
// Preserve existing records, including their timestamps; placeholders are not observations.
export function ensureOrganRecords(chatState){
 let added=0;
 const now=Number.isFinite(chatState?.minutesPassed)?chatState.minutesPassed:0;
 for(const c of Object.values(chatState?.characters||{})){
  if(c?.initialized!==true||!c.profile||typeof c.profile!=='object')continue;
  const p=c.profile;
  if(!p.descriptions||typeof p.descriptions!=='object')p.descriptions={};
  if(p.descriptions.normalDescription==null)p.descriptions.normalDescription=[];
  const list=p.descriptions.normalDescription;
  if(!Array.isArray(list))continue;
  for(const {name} of SENSORY_FIELDS){
   const found=list.find(x=>x?.name===name);
   if(!found){list.push({name,value:ORGAN_UNKNOWN,updatedAt:now});added++}
   else if(typeof found.value!=='string'||!found.value.trim()||['未记录','待记录','待观察'].includes(found.value.trim())){found.value=ORGAN_UNKNOWN;added++}
   const entry=list.find(x=>x?.name===name);
   if(manualOrganPresence(p,name)==='auto'&&organPresence(entry?.value)==='unknown'){
    const evidence=organEvidence(p,name);if(evidence&&entry){entry.value='已确认存在；'+evidence+'；健康状态待评估'+(entry.value===ORGAN_UNKNOWN?'':'；原记录：'+entry.value);added++;}
   }
  }
 }
 return added;
}
export const ORGAN_CHOICES=Object.freeze([['auto','自动判断'],['present','确认存在'],['absent','确认不存在'],['unknown','待确认']].map(Object.freeze));
const validManual=v=>['present','absent','unknown'].includes(v);
export function manualOrganPresence(profile,name){
 const map=profile?.biofusionOrganPresence;
 return names.has(name)&&map&&Object.hasOwn(map,name)&&validManual(map[name])?map[name]:'auto';
}
export function organPresenceForPrompt(profile){
 return Object.fromEntries(SENSORY_FIELDS.flatMap(({name})=>{const value=manualOrganPresence(profile,name);return value==='auto'?[]:[[name,ORGAN_CHOICES.find(x=>x[0]===value)[1]]]}));
}
export function saveOrganPresence(state,id,name,value){
 if(!names.has(name)||!ORGAN_CHOICES.some(x=>x[0]===value))throw Error('无效器官存在状态');
 const c=Object.hasOwn(state?.characters||{},id)?state.characters[id]:null;
 if(c?.initialized!==true||!c.profile)throw Error('仅可编辑已注册人物');
 const map=Object.fromEntries(SENSORY_FIELDS.flatMap(({name})=>{const v=manualOrganPresence(c.profile,name);return v==='auto'?[]:[[name,v]]}));
 if(value==='auto')delete map[name];else map[name]=value;
 if(Object.keys(map).length)c.profile.biofusionOrganPresence=map;else delete c.profile.biofusionOrganPresence;
 return value;
}
export function organCoverage(rows,profile=null){
 const records=sensoryRows(rows).map(row=>{const auto=resolvedOrganPresence(profile,row.label,row.value),autoPresence=auto.presence,manual=manualOrganPresence(profile,row.label);return {...row,autoPresence,autoSource:auto.source,manual,presence:manual==='auto'?autoPresence:manual}});

 return {present:records.filter(x=>x.presence==='present'),unknown:records.filter(x=>x.presence==='unknown'),absent:records.filter(x=>x.presence==='absent')};
}
