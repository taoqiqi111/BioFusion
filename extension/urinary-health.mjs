// Read-only daily-health projection of the existing independent urine pool.
// Legacy description names are recognized only to hide them; numeric tracking is unchanged.
export const URINARY_GUIDES=Object.freeze([]);
const names=new Set(['排尿与饮水记录','泌尿健康观察','尿意','尿意描述','尿意状态','便意','便意描述','便意状态','饿意','饥饿','饥饿描述','饥饿状态','泄意','食意','排泄需求','进食需求']);
export const isUrinaryField=name=>names.has(String(name||'').trim());
const finite=v=>typeof v==='number'&&Number.isFinite(v);
export function urinaryProjection(value,capacity,enabled=true){
 if(!enabled)return {status:'exempt',label:'不适用',percent:null};
 if(!finite(value)||value<0||!finite(capacity)||capacity<=0)return {status:'unknown',label:'待记录',percent:null};
 const ratio=Math.max(0,Math.min(1,value/capacity));
 const percent=Math.round(ratio*100);
 return {status:'tracked',label:ratio>=.7?'需求较高':ratio>=.5?'有需求':'常规',percent,value:Math.round(value*100)/100,capacity};
}
export function urinaryHistory(profile){
 return (Array.isArray(profile?.biofusionUrinaryHistory)?profile.biofusionUrinaryHistory:[]).filter(x=>x&&finite(x.percent)&&x.percent>=0&&x.percent<=100&&Number.isInteger(x.floor)).slice(-40).reverse();
}
// Legacy export retained for compatibility; no new history is written.
export function recordUrinaryHealth(){return 0;}
export function urinaryRoster(characters,read){
 if(typeof read!=='function')return [];
 return Object.entries(characters||{}).filter(([,c])=>c?.initialized===true&&c.profile).map(([id,c])=>({id,name:String(c.name||id),...read(c.profile)}));
}
