import {registeredEntries,trackerChat} from './registry.mjs';
export const DAILY_NEEDS=Object.freeze([['thirst','口渴'],['sleep','睡眠需求'],['companionship','陪伴需求']].map(x=>Object.freeze(x)));
export function selectedProfile(ctx,id){
 if(!registeredEntries(ctx).some(x=>x.id===id))return null;
 const c=trackerChat(ctx)?.characters?.[id];return c?.initialized===true&&c.profile?c.profile:null;
}
export function dailyNeeds(profile,read){
 if(!profile||typeof read!=='function')return [];
 return DAILY_NEEDS.map(([key,label])=>{const result=read(profile,key)||{};return {...result,key,label,levelLabel:result.label||'待记录'};});
}
export function statusSummary(role,chat){
 if(!role)return [];
 const stage=role.health?.stage,cycle=role.cycle||{},preg=role.pregnancy||{};
 const rows=[['人物',role.name],['剧情日期',chat?.date||'未记录'],['健康引擎阶段',stage||'未记录']];
 if(Number.isFinite(chat?.clockMinute))rows.push(['剧情钟点',String(Math.floor(chat.clockMinute/60)).padStart(2,'0')+':'+String(chat.clockMinute%60).padStart(2,'0')]);
 if(typeof role.health?.isHere==='boolean')rows.push(['是否在场',role.health.isHere?'是':'否']);
 if(role.bodyId){rows.push(['周期引擎阶段',cycle.phase||'未记录'],['周期引擎进度',cycle.sub||'未记录'],['最近周期结算',role.lastSettleDate||'未记录']);}
 else rows.push(['周期档案','尚未关联']);
 if(/孕|妊娠|产兆|产程|临产/.test(String(stage||''))&&!/产后|假孕/.test(String(stage))&&Number.isFinite(preg.pregnantDays))rows.push(['模拟孕龄',Math.floor(preg.pregnantDays/7)+'周 '+Math.floor(preg.pregnantDays%7)+'天']);
 return rows.map(([label,value])=>({label,value:String(value)}));
}
