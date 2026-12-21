// Relationship and general wellness observations; no sexual response or physiology simulation.
export const RELATIONSHIP_GROUPS=Object.freeze([
 {id:'relationship',label:'亲密关系记录',statuses:[['unknown','未确认'],['acquaintance','认识'],['familiar','熟悉'],['close','亲近'],['strained','关系紧张'],['distant','疏远'],['reconciled','和解'],['ended','关系结束']],help:'记录已经明确的关系、信任、沟通变化及双方各自的态度。'},
 {id:'psychology',label:'心理反馈',statuses:[['unknown','未确认'],['calm','平静'],['comfortable','安心'],['happy','愉快'],['uncertain','犹豫'],['anxious','焦虑'],['distressed','困扰'],['mixed','复杂感受']],help:'每轮核查明确的心理独白、本人表达及可观察情绪；区分事实与不确定的感受。'},
 {id:'recovery',label:'事后恢复',statuses:[['unknown','未确认'],['needs_rest','需要休息'],['resting','休养中'],['needs_support','需要支持'],['improving','逐步缓解'],['recovered','已明确恢复'],['needs_assessment','需要进一步评估']],help:'记录活动或关系事件后的疲劳、不适、护理、情绪支持和实际恢复，不预设恢复时间。'},
 {id:'autonomy',label:'人物自主性',statuses:[['unknown','未确认'],['choice','明确表达选择'],['hesitant','犹豫或待确认'],['declined','明确拒绝'],['withdrawn','撤回同意'],['boundary','明确个人边界'],['requested_support','主动请求帮助']],help:'每轮核查实际选择、意愿表达、拒绝、撤回和个人边界。历史选择仅适用于原事件。'},
 {id:'adaptation',label:'身体适应状态',statuses:[['unknown','未确认'],['stable','状态稳定'],['adjusting','适应中'],['strained','身体负担增加'],['uncomfortable','存在不适'],['improving','逐步缓解'],['recovered','已明确恢复']],help:'记录一般身体活动、环境变化及休养相关的实际健康观察，不模拟性刺激或器官开发。'}
].map(x=>Object.freeze({...x,statuses:Object.freeze(x.statuses.map(Object.freeze))})));
const byId=new Map(RELATIONSHIP_GROUPS.map(x=>[x.id,x]));
const clean=(v,max=240)=>typeof v==='string'?v.normalize('NFC').replace(/[\r\n\t]+/g,' ').trim().slice(0,max):'';
const safeName=v=>{const s=clean(v,80);return ['__proto__','constructor','prototype'].includes(s)?'':s};
const valid=v=>{const g=byId.get(v?.category);return !!(g&&g.statuses.some(([id])=>id===v.status)&&typeof v.note==='string'&&v.note.trim())};
const normalizeRow=x=>({category:x.category,status:x.status,partner:safeName(x.partner),note:clean(x.note),minutes:Number.isFinite(x.minutes)?x.minutes:null,floor:Number.isInteger(x.floor)&&x.floor>0?x.floor:null,source:x.source==='manual'?'manual':'tracker',sourceId:clean(x.sourceId,200)});
const key=x=>JSON.stringify([x.category,x.partner]);
const same=(a,b)=>a?.status===b?.status&&a?.note===b?.note;
export function relationshipView(profile){
 const data=profile?.biofusionRelationship;
 const history=(Array.isArray(data?.history)?data.history:[]).filter(valid).map(normalizeRow).slice(-200);
 const current=new Map();
 for(const x of [...(Array.isArray(data?.current)?data.current:[]).filter(valid).map(normalizeRow),...history]){current.delete(key(x));current.set(key(x),x);}
 return {current:[...current.values()].slice(-80).reverse(),history:history.slice().reverse()};
}
export function relationshipLabel(category,status){const g=byId.get(category);return [g?.label||'记录',g?.statuses.find(x=>x[0]===status)?.[1]||'未确认'];}
export function saveRelationshipObservation(state,roleId,data,{source='manual',sourceId='',floor=null}={}){
 const chars=state?.characters;
 const c=chars&&Object.hasOwn(chars,roleId)?chars[roleId]:null;
 if(c?.initialized!==true||!c.profile||typeof c.profile!=='object')throw Error('仅允许记录已注册人物');
 const category=data?.category,status=data?.status,group=byId.get(category);
 if(!group||!group.statuses.some(x=>x[0]===status))throw Error('无效记录分类或状态');
 const partner=safeName(data?.partner),note=clean(data?.note);
 if(category==='relationship'&&!partner)throw Error('关系记录必须注明对象');
 if(partner&&(partner===roleId||partner===safeName(c.name)))throw Error('不能将当前人物作为自身关系对象');
 if(!note)throw Error('请填写明确的剧情依据或手动观察');
 if(source==='tracker'&&!clean(sourceId,200))throw Error('自动记录缺少可追溯来源');
 const next=normalizeRow({category,status,partner,note,source,sourceId,floor,minutes:Number.isFinite(state.minutesPassed)?state.minutesPassed:null});
 const view=relationshipView(c.profile),prior=view.current.find(x=>key(x)===key(next));
 if(same(prior,next)||next.sourceId&&view.history.some(x=>x.sourceId===next.sourceId&&key(x)===key(next)))return {added:false,record:prior||next};
 const current=view.current.filter(x=>key(x)!==key(next)).reverse();
 c.profile.biofusionRelationship={version:1,current:[...current,next].slice(-80),history:[...view.history.reverse(),next].slice(-200)};
 return {added:true,record:next};
}
export function relationshipPrompt(profile,{mainFlow=false}={}){
 return relationshipView(profile).current.slice(0,12).map(x=>({category:relationshipLabel(x.category,x.status)[0],status:relationshipLabel(x.category,x.status)[1],...(x.partner?{partner:x.partner}:{}),observation:x.note,recordedMinutes:x.minutes,...(x.category==='autonomy'?{scope:'历史具体选择，当前意愿须重新确认'}:{}),...(!mainFlow&&x.floor?{floor:x.floor}:{})}));
}
export const RELATIONSHIP_RULE='[BioFusion 关系与身心适应记录] 每次健康追踪检查已注册人物，每轮核查 biofusion_relationship_review 中的心理反馈和人物自主性；首次缺失时允许根据明确归属的既有档案或最近剧情补录已有事实，后续根据新剧情的明确变化调用 bfRecordRelationship；不因沉默、身体反应、过去同意或关系亲近推断当前同意。记录拒绝、撤回和边界，不代替玩家决定。未变化不重复记录；旧消息补录仅限已经明确的事实，注明历史依据，不将历史意愿当作当前选择。心理反馈可依据明确的心理独白、叙述者明确给出的心理状态、人物自述及实际对话；仅观察到行为或表情时，记录观察并标注内心未确认，不把推测写成事实。人物自主性检查角色主动选择、提出请求、表达犹豫、明确拒绝、撤回同意及个人边界；不替人物决定，不将受迫行为或身体反应当作选择。两项分别核查，不因其他类别有记录而跳过。明确依据且缺失或变化时必须调用 bfRecordRelationship，category 分别用 psychology、autonomy；note 只写非露骨的简短依据，不复述无关细节。无可靠依据不造事件，也不反复写入空白记录。仅使用客观、非露骨的健康或关系摘要，注明具体事件依据；不预测性反应、刺激耐受、器官改变或自动恢复时间，不记录尿意、便意、饥饿，不调整原引擎任何数值。对象只是文字关联，不自动注册。';
export const RELATIONSHIP_TOOL=Object.freeze({name:'bfRecordRelationship',description:'为已注册人物追加有新剧情依据的关系、心理、休养、个人边界或一般身体适应记录。仅记录事实或明确表达，不虚构事件，不改变身体数值。'+RELATIONSHIP_GROUPS.map(g=>g.id+'：'+g.statuses.map(([id,label])=>id+'='+label).join('、')).join('；'),input_schema:{type:'object',properties:{female:{type:'string'},category:{type:'string',enum:RELATIONSHIP_GROUPS.map(g=>g.id)},status:{type:'string',enum:[...new Set(RELATIONSHIP_GROUPS.flatMap(g=>g.statuses.map(x=>x[0])))]},partner:{type:'string',description:'对象名称；关系记录必填，其他分类可省略，不创建人物'},note:{type:'string',description:'简短、客观、非露骨的明确剧情依据或观察',minLength:1,maxLength:240}},required:['female','category','status','note'],additionalProperties:false}});
export function applyRelationshipTool(state,args,sourceId,floor=null){
 try{const r=saveRelationshipObservation(state,String(args?.female||'').trim(),args,{source:'tracker',sourceId,floor});return {applied:r.added,unchanged:!r.added,message:r.added?'关系与身心观察已记录':'相同记录已存在'};}
 catch(e){return {applied:false,message:'关系记录未写入：'+String(e.message||e)};}
}

const REVIEW_CATEGORIES=Object.freeze(['psychology','autonomy']);
export function relationshipReview(state,targets){
 const allowed=new Set(Array.isArray(targets)?targets:[]);
 return Object.entries(state?.characters||{}).flatMap(([id,c])=>{
  if(c?.initialized!==true||!c.profile||!allowed.has(id))return [];
  const current=relationshipView(c.profile).current;
  return [{character:id,required:[...REVIEW_CATEGORIES],missing:REVIEW_CATEGORIES.filter(k=>!current.some(x=>x.category===k)),current:current.filter(x=>REVIEW_CATEGORIES.includes(x.category)).slice(0,8).map(x=>({category:x.category,status:x.status,partner:x.partner,note:x.note}))}];
 });
}
export function markRelationshipReview(state,checked,floor){
 if(!Number.isInteger(floor)||floor<1)return 0;
 const ids=new Set(Array.isArray(checked)?checked:[]);let changed=0;
 for(const [id,c] of Object.entries(state?.characters||{})){
  if(c?.initialized!==true||!c.profile||!ids.has(id))continue;
  c.profile.biofusionRelationshipReview={floor,minutes:Number.isFinite(state.minutesPassed)?state.minutesPassed:null};changed++;
 }
 return changed;
}
export function relationshipReviewMessage(profile,category){
 if(!REVIEW_CATEGORIES.includes(category))return '暂无记录';
 const r=profile?.biofusionRelationshipReview;
 return Number.isInteger(r?.floor)?'第 '+r.floor+' 楼已纳入专项核查；尚无可确认记录。':'等待下一次健康推演专项核查';
}
