// Read-only projection of existing fictional reproductive-health states.
export const MATERNAL_HEALTH_GUIDES=Object.freeze([
 ['假孕健康观察','依据已明确的剧情或检查记录假孕相关身体表现、心理感受、检查依据及缓解情况；区分角色主观怀孕认知与引擎阶段，不将假孕写成真实妊娠。'],
 ['泌乳健康观察','记录明确出现的哺乳、乳房不适、异常分泌、护理及恢复情况，区分已观察事实与模拟阶段；不凭乳房表现推定妊娠，不编造乳量或医学检查。']
].map(Object.freeze));
const fields=new Set(MATERNAL_HEALTH_GUIDES.map(x=>x[0]));
export const isMaternalHealthField=k=>fields.has(k);
const finite=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
export function maternalHealthView(profile,engine={}){
 const p=profile||{},stage=typeof p.base?.stage==='string'?p.base.stage:'',pseudo=stage==='假孕期';
 const days=pseudo&&finite(p.base?.days)?p.base.days:null,limit=pseudo&&finite(engine.pseudoLimit)&&engine.pseudoLimit>0?engine.pseudoLimit:null;
 const enabled=typeof engine.milkEligible==='boolean'?engine.milkEligible:null;
 const constitution=p.immune?.lactating===true,source=constitution?'已有非孕泌乳体质设定':pseudo?'假孕阶段':stage==='产后恢复'?'产后恢复':/^(胚前期|孕早期|孕中期|孕晚期|临产期|逾期|延产期|产兆前驱|第一产程|第二产程|第三产程)$/.test(stage)?'妊娠相关阶段':'无明确阶段来源';
 return {stage:stage||'未记录',pseudo:stage?pseudo:null,days,limit,remaining:days!==null&&limit!==null?Math.max(0,limit-days):null,milkEligible:enabled,milkSource:source,constitution};
}
export function maternalHealthRows(profile){
 const list=Array.isArray(profile?.descriptions?.normalDescription)?profile.descriptions.normalDescription:[];
 return MATERNAL_HEALTH_GUIDES.map(([label])=>{const row=list.find(x=>x?.name===label&&typeof x.value==='string'&&x.value.trim());return {label,value:row?.value||'暂无明确观察记录',updatedAt:finite(row?.updatedAt)?row.updatedAt:null}});
}
export function maternalSnapshotRows(snapshots,read){
 const result=[];
 if(typeof read!=='function')return result;
 for(const s of (Array.isArray(snapshots)?snapshots:[]).slice(-30).reverse()){
  const character=read(s.index);if(character?.initialized!==true||!character.profile)continue;
  const view=maternalHealthView(character.profile),notes=maternalHealthRows(character.profile).filter(x=>x.updatedAt!==null||x.value!=='暂无明确观察记录');
  if(view.pseudo!==true&&!view.constitution&&view.milkSource==='无明确阶段来源'&&!notes.length)continue;
  result.push({floor:s.floor??null,stage:view.stage,days:view.days,milkSource:view.milkSource,notes});
 }
 return result;
}
export const MATERNAL_HEALTH_RULE='[BioFusion 假孕与泌乳健康] 仅对已注册人物依据新剧情、明确观察与既有健康档案更新 normalDescription 的假孕健康观察、泌乳健康观察。无变化不重复记录；未知保持未知。假孕不是已经着床的妊娠，不写入胎儿、胎心、胎盘、羊水、孕龄或虚构产检；角色自认为怀孕不能作为确认依据。泌乳可能与原引擎阶段或既有体质有关，但乳房不适与泌乳均不能证实妊娠。仅记录一般健康、实际护理和恢复，禁止性化刺激或诱导机制，不新增数值、不修改原阶段、不得编造泌乳量。原引擎负责时间与阶段推进。';
