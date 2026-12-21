// Read-only text projections, with explicit missing values and no invented observations.
import {SENSORY_GUIDE} from './sensory-profile.mjs';
import {displayMetric,wholeDays} from './display-values.mjs';
import {CYCLE_GUIDES,PREG_GUIDES,guideText} from './narrative-health.mjs';
import {OB_GUIDES,OB_SIM_GUIDES} from './obstetric-knowledge.mjs';
import {LABOR_GUIDE} from './labor-story.mjs';
import {isUrinaryField} from './urinary-health.mjs';
import {CLINICAL_GUIDES} from './reproductive-health.mjs';
import {MATERNAL_HEALTH_GUIDES} from './maternal-health.mjs';
export const DETAIL_GUIDES=Object.freeze({
 normalDescription:'*身体健康|记录总体健康、活力、体力、疼痛或不适、病症及恢复情况，依据已知剧情和档案；无依据则说明待观察。\n*心理状态|记录实际情绪、压力来源、认知、想法、应对及心理变化，不编造内心活动。\n*日常需求|记录饮水、睡眠休息、清洁和陪伴需求及已经采取的照料；不主动记录尿意、便意、饥饿或相关体感。\n*周期状态|记录已有周期阶段、经期症状及变化依据，不重复计算或自行确定数值。\n*行动与休养|记录活动能力、作息与休养安排。'+'\n'+SENSORY_GUIDE+'\n'+guideText(CYCLE_GUIDES)+'\n'+guideText([...CLINICAL_GUIDES,...MATERNAL_HEALTH_GUIDES]),
 pregnantDescription:'*母体状态|记录孕期身体负担、疲劳、不适及当前感受。\n*母体心理|记录已知的情绪、对妊娠的认知和想法。\n*胎儿发育|记录已经明确的发育变化、胎动和已知健康信息，以系统数值为准。\n*供养与羊水|记录已知供养、胎盘及羊水变化，不虚构检查结果或数值。\n*护理与风险|记录饮食、休息、产检和剧情中已有的风险线索，不擅自诊断。\n*母胎变化|记录已确认的母体健康及情绪与胎儿状态变化之间的联系，不把推测写成事实。'+'\n'+guideText(PREG_GUIDES)+'\n'+guideText([...OB_GUIDES,...OB_SIM_GUIDES])+'\n'+LABOR_GUIDE
});
export const known=v=>v!==null&&v!==undefined&&v!==''&&(typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v));
export const formatValue=v=>known(v)?typeof v==='boolean'?(v?'是':'否'):typeof v==='number'?String(Math.round(v*100)/100):v:'未记录';
export const field=(label,value,detail='')=>({label,value:displayMetric(label,value),detail});
export function describeRows(source,now=null){
 const rows=Array.isArray(source)?source:typeof source==='string'?source.split(';;').map(s=>{const i=s.indexOf('|');return i>0?{name:s.slice(0,i),value:s.slice(i+1)}:{name:'记录',value:s}}):source&&typeof source==='object'?Object.entries(source).map(([name,value])=>({name,value})):[];
 return rows.filter(x=>x&&typeof x==='object'&&!isUrinaryField(String(x.name||'').trim())&&typeof x.value==='string'&&x.value.trim()).map(x=>({label:String(x.name||'记录'),value:x.value,detail:Number.isFinite(now)&&Number.isFinite(x.updatedAt)&&now>=x.updatedAt?(now-x.updatedAt<1?'剧情时间刚更新':'剧情时间 '+Math.floor(now-x.updatedAt)+' 分钟前更新'):'更新时间未记录'}));
}
export function progressRow(label,progress){
 if(!progress||!known(progress.value))return field(label,null);
 const unit=progress.unit==='d'?'天':progress.unit==='h'?'小时':String(progress.unit||''),fmt=v=>unit==='天'&&typeof v==='number'?String(wholeDays(v)):formatValue(v),value=fmt(progress.value)+unit,cap=known(progress.max)&&progress.max>0?' / '+fmt(progress.max)+unit:'';
 return field(label,value+cap,known(progress.max)&&progress.max>0?'剩余 '+fmt(Math.max(0,progress.max-progress.value))+unit:progress.emptyLabel||'');
}
export function fetalRows(fetus,effectiveDays,extra={}){
 const own=Number.isFinite(effectiveDays)&&Number.isFinite(fetus?.conceivedAtDays)?Math.max(0,effectiveDays-fetus.conceivedAtDays):null;
 return [field('自身发育天数',own===null?null:String(wholeDays(own))+' 天'),field('健康评分',known(fetus?.health)?formatValue(fetus.health)+' / 100':null,extra.healthLabel||''),field('相对胎重',known(fetus?.weight)?formatValue(fetus.weight)+'×':null,extra.sizeLabel||''),field('发育状态',extra.growthLabel),field('营养供给',extra.supplyLabel),field('胎位',extra.position),field('母胎亲和记录',fetus?.affinity)];
}
export const group=(title,rows)=>({title,rows});
export const canonicalFields=new Set(Object.values(DETAIL_GUIDES).flatMap(s=>s.split('\n').map(x=>x.split('|')[0].replace(/^\*/,''))));
