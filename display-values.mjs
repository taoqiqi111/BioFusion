// Presentation only: never round or overwrite saved simulation values.
const wholeKeys=new Set(['days','pregnantDays','effectivePregnantDays','age','fetusesCount','deliveredCount','阶段天数','本阶段已过天数','孕期天数','实际孕期天数','有效孕期天数','有效发育天数','自身发育天数','当前周期日','周期长度','年龄','恢复期天数','胎儿数量','已知胎儿数量','已出生数量']);
const careLabels=Object.freeze({diligent:'勤快',normal:'一般',lax:'拖延',enduring:'忍耐'});
export const wholeDays=v=>typeof v==='number'&&Number.isFinite(v)?Math.floor(v):null;
export function displayMetric(key,value){
 if(value===null||value===undefined||value==='')return '未记录';
 if(key==='selfCareLevel'&&typeof value==='string')return Object.hasOwn(careLabels,value)?careLabels[value]:value;
 if(typeof value==='boolean')return value?'是':'否';
 if(typeof value==='number'){if(!Number.isFinite(value))return '未记录';return String(wholeKeys.has(key)||/天数$/.test(key)?Math.floor(value):Number(value.toFixed(2)))}
 return String(value);
}
