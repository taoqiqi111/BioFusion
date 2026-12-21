// Explicit fictional examination observations. Never use estimates as observations or change physiological state.
const specs=[
 ['afi','羊水指数 AFI','AFI|羊水指数','cm|厘米','cm','sac'],
 ['sdp','羊水最大暗区 SDP','SDP|DVP|最大羊水暗区(?:深度)?|羊水最大暗区(?:深度)?','cm|厘米','cm','sac'],
 ['fluid','羊水量','羊水(?:总)?量|羊水容量','mL|毫升','mL','sac'],
 ['fhr','胎心率','胎心率|胎心|FHR','bpm|次[／/]分(?:钟)?|次每分钟|次每分','bpm','fetus'],
 ['efw','胎儿估重','EFW|胎儿估重|胎儿体重|胎重','kg|千克|公斤|g|克','g','fetus'],
 ['crl','头臀长 CRL','CRL|头臀长|顶臀长','mm|毫米|cm|厘米','mm','fetus'],
 ['bpd','双顶径 BPD','BPD|双顶径','mm|毫米|cm|厘米','mm','fetus'],
 ['hc','头围 HC','HC|胎儿头围','mm|毫米|cm|厘米','mm','fetus'],
 ['ac','腹围 AC','AC|胎儿腹围','mm|毫米|cm|厘米','mm','fetus'],
 ['fl','股骨长 FL','FL|股骨长(?:度)?','mm|毫米|cm|厘米','mm','fetus'],
 ['placentaThickness','胎盘厚度','胎盘厚度','mm|毫米|cm|厘米','mm','placenta'],
 ['fundal','宫高','宫底高度|宫高','cm|厘米','cm','maternal'],
 ['maternalWeight','母体体重','母体体重|孕妇体重','kg|千克|公斤','kg','maternal'],
 ['maternalPulse','母体脉搏','母体脉搏|孕妇脉搏|母体心率','bpm|次[／/]分(?:钟)?','bpm','maternal'],
 ['cervixLength','宫颈长度','宫颈长度|宫颈长','mm|毫米|cm|厘米','mm','maternal'],
 ['dilation','宫口扩张','宫口扩张|宫口开大','cm|厘米','cm','maternal'],
 ['hb','血红蛋白','血红蛋白|Hb','g[／/]L|g[／/]dL','g/L','maternal']
];
const uncertain=/计划|预约|预计|预测|参考值|模型|假设|假如|如果|可能|大概会|希望|建议|尚未|未测|未查|没有检查|尚无结果|等待结果|回忆|曾经|举例|例如|不确定|待查|待测|是否|能否|是不是|正常范围|目标值|应当|应该|请(?:求|让|写|生成|检查)|不要|并非|不是|没有测|未见|未检出|[?？]/i;
const report=/产检|超声|B超|彩超|检查(?:结果|报告|显示|记录|测得)?|化验|测得|实测|报告(?:显示)?/i;
const escapeRx=s=>s.replace(/[.*+?^\${}()|[\]\\]/g,'\\$&');
const number='(\\d+(?:\\.\\d+)?)';
const numeric=specs.map(([key,label,alias,units,unit,scope])=>({key,label,unit,scope,rx:new RegExp('(?:'+alias+')\\s*(?:为|是|约|测得|[:：=])?\\s*'+number+'\\s*('+units+')(?![a-zA-Z])','gi')}));
const qualitative=[
 {key:'bp',label:'母体血压',scope:'maternal',rx:/(?:母体血压|孕妇血压|血压)\s*(?:为|[:：=])?\s*(\d{2,3})\s*[／/]\s*(\d{2,3})\s*mmHg/gi,format:m=>m[1]+'/'+m[2]+' mmHg'},
 {key:'position',label:'胎位',scope:'fetus',rx:/(?:胎位|胎儿呈)\s*(?:为|[:：=])?\s*(头位|臀位|横位|斜位)/g,format:m=>m[1]},
 {key:'placentaSite',label:'胎盘位置',scope:'placenta',rx:/胎盘(?:位置|位于|附着于)\s*(?:为|[:：=])?\s*(前壁|后壁|宫底|左侧壁|右侧壁)/g,format:m=>m[1]},
 {key:'placentaGrade',label:'胎盘成熟度',scope:'placenta',rx:/胎盘(?:成熟度|分级)\s*(?:为|[:：=])?\s*(III|II|IV|I|[0-3]|[ⅠⅡⅢ])\s*级/gi,format:m=>m[1]+'级'},
 {key:'gbs',label:'GBS筛查',scope:'maternal',rx:/(?:GBS|B族链球菌)(?:筛查|检查|培养)?\s*(?:结果|为|[:：=])?\s*(阴性|阳性)/gi,format:m=>m[1]}
];
function convert(n,u,unit){u=u.toLowerCase().replace('／','/');if(unit==='g'&&/^(kg|千克|公斤)$/.test(u))n*=1000;if(unit==='mm'&&/^(cm|厘米)$/.test(u))n*=10;if(unit==='g/L'&&u==='g/dl')n*=10;return Number(n.toFixed(3));}
function targetScope(scope,clause,profile){
 if(scope==='maternal')return {target:'母体',group:'maternal'};
 const explicit=clause.match(/(?:胎儿|胎|羊膜囊)\s*([1-9]\d*|[A-D])(?:号)?|([A-D])胎|([1-9]\d*)号胎(?:儿)?/i);
 if(explicit){const key=(explicit[1]||explicit[2]||explicit[3]).toUpperCase();return {target:(scope==='sac'?'羊膜囊 ':scope==='placenta'?'胎盘 ':'胎儿 ')+key,group:'explicit:'+key};}
 // Do not infer a fetus or sac from an unlabelled multiple/unknown examination.
 const fetuses=profile?.pregnant?.fetuses;
 if(Array.isArray(fetuses)&&fetuses.length===1&&fetuses[0]?.embryoId!=null)return {target:scope==='sac'?'单胎羊膜囊':scope==='placenta'?'单胎胎盘':'单胎',group:'single:'+String(fetuses[0].embryoId)};
 return {target:'归属未注明',group:'unassigned'};
}
export function extractExamRecords(message,characters){
 if(!message||message.is_system||typeof message.mes!=='string')return [];
 const roles=Object.entries(characters||{}).filter(([,v])=>v?.initialized===true&&v.profile).map(([id,v])=>({id,name:String(v.name||id).trim(),profile:v.profile})).filter(x=>x.name.length>=2);
 const out=[];
 // The actor must be directly attached to an examination phrase, not merely mentioned nearby.
 for(const sentence of message.mes.slice(0,100000).split(/[。！；;\n]/)){
  if(!report.test(sentence)||uncertain.test(sentence))continue;
  const found=roles.filter(x=>sentence.includes(x.name));if(found.length!==1)continue;
  const role=found[0],named=new RegExp(escapeRx(role.name)+'\\s*(?:的|接受|进行|完成|本次|此次|今日|今天|刚做了|做了|做|接受了|前往)?\\s*(?:产检|超声|B超|彩超|检查|化验|测得|实测|报告)','i');
  if(!named.test(sentence))continue;
  // Split measurement items, retaining only an explicit fetus label within its own item.
  for(const clause of sentence.split(/[，,、]/)){
   if(uncertain.test(clause))continue;
   // Multiple explicit targets in one item are ambiguous; omit the entire item.
   const ids=[...clause.matchAll(/(?:胎儿|羊膜囊)\s*([1-9]\d*|[A-D])|([A-D])胎|([1-9]\d*)号胎(?:儿)?/gi)].map(m=>(m[1]||m[2]||m[3]).toUpperCase());
   if(new Set(ids).size>1)continue;
   for(const spec of numeric){spec.rx.lastIndex=0;for(const m of clause.matchAll(spec.rx)){
    const n=convert(Number(m[1]),m[2],spec.unit);if(!Number.isFinite(n)||n<0||n>10000000)continue;
    const target=targetScope(spec.scope,clause,role.profile);out.push({roleId:role.id,key:spec.key,label:spec.label,value:n+' '+spec.unit,...target});
   }}
   for(const spec of qualitative){spec.rx.lastIndex=0;for(const m of clause.matchAll(spec.rx)){out.push({roleId:role.id,key:spec.key,label:spec.label,value:spec.format(m),...targetScope(spec.scope,clause,role.profile)});}}
  }
 }
 // Conflicting repeated items in a single message are not treated as a single current result.
 const grouped=new Map();for(const x of out){const key=JSON.stringify([x.roleId,x.key,x.group]);if(!grouped.has(key))grouped.set(key,[]);grouped.get(key).push(x)}
 return [...grouped.values()].flatMap(xs=>new Set(xs.map(x=>x.value)).size===1?[xs[0]]:[]);
}
export function recordExamFloor(chatState,message,index){
 if(!Number.isInteger(index)||index<0)return 0;
 const records=extractExamRecords(message,chatState?.characters),stamp=Number.isFinite(chatState?.minutesPassed)?chatState.minutesPassed:null;let added=0;
 for(const record of records){
  const profile=chatState.characters[record.roleId]?.profile;if(!profile)continue;
  const history=Array.isArray(profile.biofusionExamRecords)?profile.biofusionExamRecords:[];
  const {roleId,...data}=record;const event={...data,floor:index+1,swipe:message.swipe_id??null,minutes:stamp};
  if(history.some(x=>x.floor===event.floor&&x.swipe===event.swipe&&x.key===event.key&&x.group===event.group&&x.value===event.value))continue;
  profile.biofusionExamRecords=[...history,event].slice(-200);added++;
 }
 return added;
}
export function examView(profile){
 const history=(Array.isArray(profile?.biofusionExamRecords)?profile.biofusionExamRecords:[]).filter(x=>x&&typeof x.label==='string'&&typeof x.value==='string'&&Number.isInteger(x.floor)).slice(-200).reverse();
 const seen=new Set(),latest=[];
 for(const x of history){const key=JSON.stringify([x.key,x.group]);if(x.group==='unassigned')continue;if(!seen.has(key)){seen.add(key);latest.push(x)}}
 return {history,latest,unassigned:history.filter(x=>x.group==='unassigned')};
}
