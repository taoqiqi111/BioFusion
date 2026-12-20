// Fictional character sensory health observations; no invented scores or responses.
export const SENSORY_FIELDS=Object.freeze([
 ['头面部敏感','头皮、面颊、耳周与口腔周围'],
 ['颈肩敏感','颈部、肩部与锁骨附近'],
 ['胸背敏感','胸壁、背部与肩胛周围'],
 ['腹部敏感','上腹、下腹及腹壁'],
 ['腰髋敏感','腰部、髋部及骨盆周围'],
 ['上肢敏感','手臂、手掌及指端'],
 ['下肢敏感','大腿、小腿、足部及足趾'],
 ['触觉与敏感变化','全身触觉变化、分布、影响及恢复']
].map(([name,region])=>Object.freeze({name,region})));
export const SENSORY_GUIDE=SENSORY_FIELDS.map(({name,region})=>'*'+name+'|'+region+'；仅依据人物已有健康档案和剧情，记录确切位置、触觉增强或减退、压痛、刺痛、麻木、冷热感、诱因、持续时间及缓解情况。未确认的细节不推断，不编造评分或检查结果，使用客观健康记录措辞。').join('\n');
const names=new Set(SENSORY_FIELDS.map(x=>x.name));
export const isSensoryField=name=>names.has(name);
export function sensoryRows(rows){
 const source=Array.isArray(rows)?rows:[];
 return SENSORY_FIELDS.map(({name,region})=>{
  const found=source.find(x=>x?.label===name&&typeof x.value==='string'&&x.value.trim()&&!['未记录','待记录','待观察'].includes(x.value.trim()));
  return {label:name,value:found?found.value:'未记录',detail:[region,found?.detail||'等待已有档案或剧情提供依据'].join(' · ')};
 });
}
