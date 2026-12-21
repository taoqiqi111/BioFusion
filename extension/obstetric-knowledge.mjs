import {calcFetalBiometry,calcAmnioticFluid,calcPlacenta,calcMaternalPhysiology} from './obstetric-curves.mjs';
import {examView} from './exam-records.mjs';
export const SOURCE_COMMIT='9633621a2f7b831ca6ee756285283bf2575f75e4';
export const OB_GUIDES=Object.freeze([
 ['孕龄与检查依据','区分末次月经计算孕龄、早孕超声校准孕龄、剧情模拟天数和有效发育天数；明确产检日期及人物归属，不用模型值冒充检查。'],
 ['胎儿生物测量','记录已有超声 CRL（mm）、BPD、HC、AC、FL（明确单位）、EFW（g）、胎心率（bpm）及胎位。多胎须明确胎儿归属；不根据孕龄虚构实际测量。'],
 ['羊水检查','记录已知羊水量（mL）、AFI（cm）或 SDP/DVP（cm）、测量日期与羊膜囊归属；羊水量和超声深度不能直接换算。多胎按各羊膜囊分别记录。'],
 ['胎盘与脐带检查','记录已有胎盘位置、厚度、成熟度、脐带及多普勒 S/D、PI；仅依据明确检查，不按孕龄自动诊断胎盘异常。'],
 ['母体产科检查','记录已有宫高、腹围、体重、血压、脉搏、血常规及其他明确检查结果；带单位、日期与来源。'],
 ['产检计划与结果','区分孕期筛查计划、已完成检查和明确结果；未检查不写阴性或正常。遵循剧情中的地区与医嘱，不统一强制安排。'],
 ['母体心情与持续因素','逐项检查情绪、睡眠与休息、营养、健康及支持；区分短暂波动和已明确持续因素，不因短期情绪直接修改胎儿检查值。'],
 ['胎动感知与母体想法','记录已知胎动变化、体感、情感、明确内心想法与行动意愿；未知妊娠不归因于胎儿，不推断未表达思想。'],
 ['分娩与产后观察','记录已有产程进度、宫缩、胎膜状态及明确的宫颈检查；产后记录复旧、恶露、哺乳、休养与健康变化，不推定分娩方式或检查结果。']
]);
export const OB_SIM_GUIDES=Object.freeze([
 ['推演·孕龄与检查依据','结合现有模拟孕龄、有效发育天数和已知剧情时间，说明本轮发育进度及依据，不自行加天数。'],
 ['推演·胎儿生物测量','结合当前孕龄、已知胎儿健康、成长记录和本轮剧情，描述发育趋势。没有检查时不虚构测量值；数值参考由程序计算。'],
 ['推演·羊水检查','结合当前孕龄、已有羊水及胎膜记录，描述剧情中有依据的变化；没有观察不判断异常或正常。'],
 ['推演·胎盘与脐带检查','结合孕龄、供养和已有检查描述发育趋势；不根据剧情猜测具体成熟度或多普勒值。'],
 ['推演·母体产科检查','结合现有活力、压力、身体状态和本轮活动休养，概述母体状态及变化，不虚构检查或诊断。'],
 ['推演·产检计划与结果','区分本轮已做的检查、已有计划及尚未确认的事项；可以说明剧情进度和待确认项目，不代角色擅自安排检查。'],
 ['推演·母体心情与持续因素','根据本轮表现及既有记录推演情绪、睡眠、营养、活动和支持因素；推断用可能等措辞，不把它当成已发生事实。'],
 ['推演·胎动感知与母体想法','根据孕龄、已有胎动、角色表达和本轮剧情描述感知及可能的感受；区分明确表达与推断，不凭空写确定思想或胎动次数。'],
 ['推演·分娩与产后观察','依据已有阶段、产程及产后档案描述变化与当前进度；不虚构宫颈检查、分娩事件、诊断或处置。非适用阶段注明尚未进入。']
]);
const fields=new Set([...OB_GUIDES,...OB_SIM_GUIDES].map(x=>x[0]));
export const isObField=name=>fields.has(name);
const row=(label,value,detail='')=>({label,value:String(value??'未记录'),detail});
const group=(title,rows)=>({title,rows});
const weekText=d=>Math.floor(d/7)+'周 '+Math.floor(d%7)+'天';
export function developmentNote(days){
 const w=days/7;
 if(w<5)return '早孕阶段，胚胎及孕囊的具体情况需明确检查。';
 if(w<8)return '主要器官开始形成，心脏发育迅速；具体胎心需检查确认。';
 if(w<13)return '胎儿早期结构继续发育，胎盘逐步承担交换功能。';
 if(w<21)return '胎儿运动与感觉系统继续发育，部分人在此阶段开始感知胎动。';
 if(w<28)return '器官继续发育，肺部与神经系统逐步成熟。';
 if(w<37)return '体重与脂肪组织逐步增加，肺和脑继续发育。';
 if(w<42)return '接近或达到足月阶段，仍需依据实际检查判断胎位、羊水及健康。';
 return '超过常用孕期参考范围，不能用模型判断具体健康状况。';
}
export function obstetricReference({days,confirmed=false,singleton=false}={}){
 if(!confirmed||typeof days!=='number'||!Number.isFinite(days)||days<=0||days>294)return [];
 const w=days/7,explain='按 Pregnancy 原版剧情曲线估算，非角色实际产检值；模拟孕龄不是临床校准孕龄。';
 const basic=group('产科知识 · 当前模拟孕龄',[row('模拟孕龄',weekText(days)),row('阶段发育参考',developmentNote(days)),row('使用说明',explain)]);
 // Only apply singleton approximations when singleton status is known. No scaling unknown or multiple sacs.
 if(!singleton)return [basic,group('多胎或胎数未确认',[row('参考说明','不套用单胎定量曲线；各胎儿及羊膜囊检查结果分开记录。')])];
 const bio=calcFetalBiometry(days),fluid=calcAmnioticFluid(days,'brace',1),placenta=calcPlacenta(days,1),m=calcMaternalPhysiology(days);
 const fetal=[];
 if(w>=6)fetal.push(row('模型胎重',bio.efwP50+' g',explain));
 if(w>=8)fetal.push(row('模型身长',bio.lengthCm+' cm', '原版简化身长规则；不等同超声 CRL。'));
 if(w>=8)fetal.push(row('模型胎心参考',bio.fhrMean+' bpm',explain));
 const waters=[row('模型羊水量',fluid.singleSacMl+' mL',explain),row('羊水形成与交换',w<16?'早期以母体及胎膜交换为主。':'胎儿尿液、吞咽及胎膜交换共同参与。')];
 if(w>=20)waters.push(row('模型日生成通量',fluid.turnoverMlDay+' mL/日', '原版尿液及肺液估计之和，不等于羊水净增量。'));
 const placental=w>=8?[row('模型胎盘重量',placenta.trimmedP50+' g', '原版简化修剪胎盘重量曲线，非超声实测。'),row('模型胎盘厚度',placenta.thicknessMm+' mm',explain),row('模型子宫胎盘血流',placenta.uteroplacentalFlowMlMin+' mL/min',explain)]:[row('胎盘发育','早期形成，具体结构以检查为准。')];
 const maternal=[row('模型血容量变化','+'+m.bvIncreasePct+'%',explain),row('模型血浆容量变化','+'+m.plasmaPct+'%',explain),row('模型红细胞容量变化','+'+m.rbcPct+'%',explain),row('模型心输出量',m.coLMin+' L/min',explain)];
 if(w>=24&&w<=40&&m.fundalMid)maternal.push(row('模型宫底高度',m.fundalMid+' cm',explain));
 return [basic,group('胎儿生长参考',fetal.length?fetal:[row('阶段','未进入可用曲线范围')]),group('羊水动力学参考',waters),group('胎盘与循环参考',placental),group('母体生理参考',maternal)];
}
export const OB_REFERENCE_NOTE='产科资料仅用于虚构剧情：按已知孕龄理解发育阶段、胎盘和羊水的生理变化。实际记录与模型估算分开；不按孕周生成确定胎心、胎盘成熟度、宫颈状态或健康诊断，不改变任何数值、推进时间或添加疾病。';
// Use existing simulation state only. Text estimates never write back to clinical measurements.
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const clean=v=>typeof v==='string'&&v.trim()&&!/^(未记录|待记录|待观察|未知|不适用|尚无明确记录|待检查或记录|无新依据)[。！\s]*$/.test(v.trim())?v.trim():'';
const join=xs=>xs.filter(Boolean).join('；');
const getText=(list,name)=>clean((Array.isArray(list)?list:[]).find(x=>x?.name===name)?.value);
const num=(label,value,unit='')=>finite(value)?label+' '+Number(value.toFixed(2))+unit:'';
const modelText=g=>g?join(g.rows.filter(x=>x.label.startsWith('模型')).map(x=>x.label+' '+x.value)):'';
export function buildObProjection(profile,{visibleCount=0,singleton=false}={}){
 const p=profile||{},base=p.base||{},preg=p.pregnant||{},stage=String(base.stage||'');
 const postpartum=/产后/.test(stage),labor=/产程|产兆/.test(stage),active=visibleCount>0||postpartum||labor;
 if(!active)return null;
 const days=preg.pregnantDays,validDays=finite(days)&&days>0;
 const ref=!postpartum?obstetricReference({days,confirmed:visibleCount>0,singleton}):[];
 const find=t=>ref.find(x=>x.title===t);
 const des=p.descriptions||{},normal=des.normalDescription,gest=des.pregnantDescription;
 const exam=examView(p),examText=keys=>join(exam.latest.filter(x=>keys.includes(x.key)).map(x=>x.target+' '+x.label+' '+x.value+'（第'+x.floor+'楼）'));
 const prenatal=exam.history.length?'累计已有 '+exam.history.length+' 项检查记录':'本档案暂无结构化检查结果';
 const state=join([stage&&'阶段：'+stage,num('活力',base.vitality),num('心理压力',base.psyStress)]);
 const summaries=[
  join([validDays?'模拟孕龄 '+weekText(days):'',!postpartum&&finite(preg.effectivePregnantDays)?'有效发育 '+Math.floor(preg.effectivePregnantDays)+' 天':'',state,validDays&&!postpartum?developmentNote(days):'', '临床孕龄以已有检查为准']),
  join([visibleCount>0?'已知胎儿 '+visibleCount+' 名':'当前无可用胎儿发育参考',modelText(find('胎儿生长参考')),examText(['crl','bpd','hc','ac','fl','efw','fhr','position']),!singleton&&visibleCount>0?'不套用单胎定量曲线':'']),
  join([modelText(find('羊水动力学参考')),examText(['afi','sdp','fluid']),getText(gest,'供养与羊水'),'模型容量与实测深度分别记录；无新检查不更新实测值']),
  join([modelText(find('胎盘与循环参考')),examText(['placentaSite','placentaGrade','placentaThickness']), '成熟度及脐带检查以剧情已有结果为准']),
  join([state,modelText(find('母体生理参考')),examText(['bp','fundal','maternalWeight','maternalPulse','hb']),getText(normal,'身体健康'),getText(gest,'母体状态')]),
  join([prenatal,getText(gest,'护理与风险'),'检查计划及结果随明确剧情更新']),
  join([num('心理压力',base.psyStress),getText(normal,'心理状态'),getText(normal,'日常需求'),getText(normal,'行动与休养'),getText(gest,'母体心理')])||'本轮无可用情绪或持续因素依据',
  join([getText(gest,'腹中体感与发育观察'),getText(gest,'母体心理'),getText(gest,'妊娠认知'),validDays&&!postpartum?developmentNote(days):''])||'尚无可用感知或明确想法记录',
  postpartum?join(['已进入产后阶段',num('本阶段天数',finite(base.days)?Math.floor(base.days):null,'天'),getText(gest,'泌乳与乳房护理')]):labor?join(['当前阶段：'+stage,num('产程小时',preg.laborHours,'小时'),examText(['cervixLength','dilation'])]):'当前未进入分娩或产后阶段；随原档案阶段变化自动更新'
 ];
 return {stage,days:validDays?Math.floor(days):null,rows:OB_GUIDES.map(([label],i)=>({label,value:summaries[i]||'当前阶段暂无可用推演依据'}))};
}
export function recordObProjection(chatState,index,knownFetus){
 let changed=0;
 if(!Number.isInteger(index)||index<0||typeof knownFetus!=='function')return changed;
 for(const c of Object.values(chatState?.characters||{})){
  if(c?.initialized!==true||!c.profile)continue;
  const p=c.profile,all=Array.isArray(p.pregnant?.fetuses)?p.pregnant.fetuses:[],visible=all.filter(knownFetus);
  const next=buildObProjection(p,{visibleCount:visible.length,singleton:visible.length===1&&all.length===1});
  if(!next){if(p.biofusionObProjection){delete p.biofusionObProjection;changed++}continue}
  const prior=p.biofusionObProjection;
  if(prior&&prior.stage===next.stage&&prior.days===next.days&&JSON.stringify(prior.rows)===JSON.stringify(next.rows))continue;
  p.biofusionObProjection={...next,floor:index+1,minutes:finite(chatState.minutesPassed)?chatState.minutesPassed:null};changed++;
 }
 return changed;
}
export function obObservationGroups(rows,context=null){
 const source=Array.isArray(rows)?rows:[];
 if(!context)return [group('产检、胎盘与羊水 · 剧情记录',OB_GUIDES.slice(0,6).map(([name])=>source.find(x=>x.label===name)||row(name,'待检查或记录'))),group('母胎健康与感知 · 剧情记录',OB_GUIDES.slice(6).map(([name])=>source.find(x=>x.label===name)||row(name,'尚无明确记录')))];
 const projection=buildObProjection(context.profile,context);
 if(!projection)return [];
 const lines=OB_GUIDES.map(([label],i)=>{
  const actual=source.find(x=>x.label===label),ai=source.find(x=>x.label===OB_SIM_GUIDES[i][0]),derived=projection.rows[i];
  const result=join([clean(actual?.value)&&'剧情记录：'+actual.value,clean(ai?.value)&&'AI剧情推演：'+ai.value,'状态/模型推演：'+derived.value]);
  return row(label,result,[clean(actual?.value)&&actual?.detail,clean(ai?.value)&&ai?.detail].filter(Boolean).join(' · '));
 });
 return [group('产检、胎盘与羊水 · 自动推演记录',lines.slice(0,6)),group('母胎健康与感知 · 自动推演记录',lines.slice(6))];
}
