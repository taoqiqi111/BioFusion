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
