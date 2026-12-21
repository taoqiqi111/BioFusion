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
export const SENSORY_GUIDE=SENSORY_FIELDS.map(({name,region,observations})=>'*'+name+'|'+region+'；仅依据已有健康档案和剧情记录'+observations+'，注明已知位置、症状程度、持续时间、诱因与恢复情况；如日常衣物摩擦导致不适或主动避开疼痛部位，可记录已经发生的可观察动作及对生活的影响，不推定反应。内部器官的检查结果不可凭空推断，必须注明器官存在情况（已确认存在／已确认不存在／存在情况待确认）。已确认存在时，即使没有新症状，也须记录当前已知健康状态；缺少检查依据时写健康状态待评估，不得把无记录当作健康正常。仅使用客观、非色情的医学健康记录措辞。').join('\n');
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
export function organPresence(value){
 const s=String(value||'').trim();
 if(/^已确认不存在(?:[；;：:\s。]|$)/.test(s))return 'absent';
 if(/^已确认存在(?:[；;：:\s。]|$)/.test(s))return 'present';
 return 'unknown';
}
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
 const records=sensoryRows(rows).map(row=>{const autoPresence=organPresence(row.value),manual=manualOrganPresence(profile,row.label);return {...row,autoPresence,manual,presence:manual==='auto'?autoPresence:manual}});

 return {present:records.filter(x=>x.presence==='present'),unknown:records.filter(x=>x.presence==='unknown'),absent:records.filter(x=>x.presence==='absent')};
}
