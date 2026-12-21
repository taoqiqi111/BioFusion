// Read-only daily-health projection of the existing independent urine pool.
export const URINARY_GUIDES=Object.freeze([
 ['排尿与饮水记录','仅记录剧情已明确的饮水、正常如厕及排尿情况，区分尿意与便意，注明时间与来源；不要凭空补写事件，不重复调用代谢调整工具。'],
 ['泌尿健康观察','记录已知尿频、尿急、排尿疼痛或其他明确健康症状及持续变化；无依据注明尚无新观察，不推断诊断或编造检查结果。']
]);
const names=new Set(URINARY_GUIDES.map(x=>x[0]));
export const isUrinaryField=name=>names.has(name);
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function urinaryProjection(value,capacity,enabled=true){
 if(!enabled)return {status:'exempt',label:'不适用',percent:null};
 if(!finite(value)||value<0||!finite(capacity)||capacity<=0)return {status:'unknown',label:'待记录',percent:null};
 const ratio=Math.max(0,Math.min(1,value/capacity));
 const percent=Math.round(ratio*100);
 return {status:'tracked',label:ratio>=.7?'需求较高':ratio>=.5?'有如厕需求':'常规',percent,value:Math.round(value*100)/100,capacity};
}
export function urinaryHistory(profile){
 return (Array.isArray(profile?.biofusionUrinaryHistory)?profile.biofusionUrinaryHistory:[]).filter(x=>x&&finite(x.percent)&&x.percent>=0&&x.percent<=100&&Number.isInteger(x.floor)).slice(-40).reverse();
}
export function recordUrinaryHealth(chatState,index,read){
 if(!Number.isInteger(index)||index<0||typeof read!=='function')return 0;
 let count=0;
 for(const c of Object.values(chatState?.characters||{})){
  if(c?.initialized!==true||!c.profile)continue;
  const p=c.profile,v=read(p);
  if(v?.status!=='tracked')continue;
  const history=urinaryHistory(p).reverse(),last=history.at(-1);
  if(last?.percent===v.percent&&last?.value===v.value&&last?.capacity===v.capacity)continue;
  const entry={floor:index+1,minutes:finite(chatState.minutesPassed)?chatState.minutesPassed:null,percent:v.percent,value:v.value,capacity:v.capacity};
  p.biofusionUrinaryHistory=[...history,entry].slice(-40);count++;
 }
 return count;
}
export function urinaryRoster(characters,read){
 if(typeof read!=='function')return [];
 return Object.entries(characters||{}).filter(([,c])=>c?.initialized===true&&c.profile).map(([id,c])=>({id,name:String(c.name||id),...read(c.profile)}));
}
