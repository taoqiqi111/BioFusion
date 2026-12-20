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
export const SENSORY_GUIDE=SENSORY_FIELDS.map(({name,region,observations})=>'*'+name+'|'+region+'；仅依据已有健康档案和剧情记录'+observations+'，注明已知位置、症状程度、持续时间、诱因与恢复情况；如日常衣物摩擦导致不适或主动避开疼痛部位，可记录已经发生的可观察动作及对生活的影响，不推定反应。内部器官的检查结果不可凭空推断，缺失信息保留未知。仅使用客观、非色情的医学健康记录措辞。').join('\n');
const names=new Set(SENSORY_FIELDS.map(x=>x.name));
const archived=new Set(LEGACY_SENSORY_FIELDS);
export const isSensoryField=name=>names.has(name)||archived.has(name);
export function sensoryRows(rows){
 const source=Array.isArray(rows)?rows:[];
 return SENSORY_FIELDS.map(({name,region})=>{
  const found=source.find(x=>x?.label===name&&typeof x.value==='string'&&x.value.trim()&&!['未记录','待记录','待观察'].includes(x.value.trim()));
  return {label:name,value:found?found.value:'未记录',detail:[region,found?.detail||'等待已有档案或剧情提供依据'].join(' · ')};
 });
}
