import {calcFetalBiometry,calcAmnioticFluid,calcPlacenta,calcMaternalPhysiology} from './obstetric-curves.mjs';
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
const fields=new Set(OB_GUIDES.map(x=>x[0]));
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
export function obObservationGroups(rows){
 const source=Array.isArray(rows)?rows:[];
 return [group('产检、胎盘与羊水 · 剧情记录',OB_GUIDES.slice(0,6).map(([name])=>source.find(x=>x.label===name)||row(name,'待检查或记录'))),group('母胎健康与感知 · 剧情记录',OB_GUIDES.slice(6).map(([name])=>source.find(x=>x.label===name)||row(name,'尚无明确记录')))];
}
