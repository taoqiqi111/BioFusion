// General non-sexual daily-life and story continuity, using registered profiles only.
export const LIFE_GUIDES=Object.freeze([
 ['日常护理习惯','记录剧情明确的清洁、口腔、护肤、头发护理和个人卫生习惯，考虑季节、生活方式与人物设定；不强行增加护理事件。'],
 ['装扮与外观','记录已出现的衣着、鞋袜、发型、妆容、饰品及指甲装饰，保持与衣柜、场合和人物设定一致，不自行改写外貌。'],
 ['活动负担与恢复','记录日常活动、运动、工作导致的疲劳、休息及恢复，延续未消退的已知不适；不根据文本描述重复扣减活力或推进时间。'],
 ['场景与物品连续性','保持已知位置、环境、天气、衣物、随身物品及动作结果的一致性；不虚构未发生事件。'],
 ['人物意愿与边界','记录明确表达的选择、意愿、拒绝、个人界限及关系变化；不把身体反应、沉默或他人要求当作同意，不代替玩家决定。'],
 ['人际关系与生活安排','记录有依据的信任、普通互动、个人事务、日程及尚未完成的生活事项，保留人物独立生活，不擅自改变人设。']
].map(x=>Object.freeze(x)));
const names=new Set(LIFE_GUIDES.map(x=>x[0]));
export const isLifeField=name=>names.has(name);
export const LIFE_MODES=Object.freeze([
 {id:'daily',label:'日常生活',note:'优先保持作息、饮食、事务与环境连续。'},
 {id:'care',label:'清洁护理',note:'关注人物已有卫生习惯及护理安排。'},
 {id:'outfit',label:'装扮出行',note:'结合现有衣柜与场合记录外观变化。'},
 {id:'rest',label:'休息恢复',note:'延续已有疲劳、不适及休养计划。'},
 {id:'social',label:'人际互动',note:'关注明确表达的意愿、界限及关系变化。'}
].map(Object.freeze));
export const normalizeLifeMode=id=>LIFE_MODES.some(x=>x.id===id)?id:'daily';
export function lifeRows(profile,rows){
 const source=Array.isArray(rows)?rows:[];
 return LIFE_GUIDES.map(([label])=>source.find(x=>x?.label===label&&typeof x.value==='string'&&x.value.trim())||{label,value:'暂无剧情记录',detail:''});
}
export function lifePlan(profile){
 const stored=profile?.biofusionLifePlan;
 return {mode:normalizeLifeMode(stored?.mode),savedAt:Number.isFinite(stored?.savedAt)?stored.savedAt:null};
}
export function saveLifePlan(state,roleId,mode){
 const c=state?.characters?.[roleId];
 if(c?.initialized!==true||!c.profile)throw Error('仅允许保存已注册人物的生活计划');
 if(!LIFE_MODES.some(x=>x.id===mode))throw Error('无效生活场景');
 const next={mode,savedAt:Number.isFinite(state.minutesPassed)?state.minutesPassed:null};
 c.profile.biofusionLifePlan=next;return next;
}
