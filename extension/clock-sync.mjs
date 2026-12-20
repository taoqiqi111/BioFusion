import {currentChatId,trackerChat} from './registry.mjs';
export function captureClock(ctx){
 const b=ctx?.chatMetadata?.bodycord_state,t=trackerChat(ctx);
 return {key:currentChatId(ctx),date:typeof b?.fictionDate==='string'?b.fictionDate:'',minute:Number.isFinite(b?.fictionTime)?Math.max(0,Math.min(1439,Math.floor(b.fictionTime))):0,elapsed:Number.isFinite(t?.minutesPassed)?t.minutesPassed:null,calendar:String(b?.calendarPrint||'')};
}
export function clockPlan(before,after,primary,{diffDays,dateOnly=false,unsafe=false}={}){
 const stop=reason=>({status:'blocked',reason});
 if(!before?.key||before.key!==after?.key)return stop('聊天已切换');
 if(unsafe)return stop('特殊时间跳跃或身体时间规则，需手动确认');
 if(!before.date||!after.date||before.elapsed===null||after.elapsed===null)return stop('等待剧情日期与健康时钟建立基准');
 if(before.calendar&&after.calendar&&before.calendar!==after.calendar)return stop('历法变化，本轮不自动换算');
 const day=diffDays(before.date,after.date);
 if(!Number.isInteger(day))return stop('无法解析剧情日期');
 const health=after.elapsed-before.elapsed;
 const body=day*1440+(dateOnly?0:after.minute-before.minute);
 if(health<0||body<0)return stop('检测到时间回退，不自动推进');
 let desired,bodyDays=0,bodyMinute=null,healthMinutes=0;
 if(primary==='biotracker'){
  desired=health;
  const expectedDays=Math.floor((before.minute+desired)/1440),expectedMinute=Math.floor((before.minute+desired)%1440);
  if(day>expectedDays||(!dateOnly&&body>desired+1))return stop('周期引擎推进超过健康引擎，保留两边现状');
  bodyDays=expectedDays-day;bodyMinute=expectedMinute;
 }else{
  desired=body;
  if(dateOnly&&day===0&&health>0&&health<1440&&before.minute+health<1440){desired=health;bodyMinute=Math.floor(before.minute+health)}
  else if(health>desired+1)return stop('健康引擎推进超过周期引擎，保留两边现状');
  healthMinutes=Math.max(0,desired-health);
 }
 if(desired>365*1440||bodyDays>365||healthMinutes>365*1440)return stop('本轮跨度超过365天，需手动确认');
 if(bodyMinute===after.minute)bodyMinute=null;
 return {status:bodyDays||bodyMinute!==null||healthMinutes?'apply':'aligned',desired,bodyDays,bodyMinute,healthMinutes};
}
export const successfulRound=(engine,result)=>!!result&&!result.skipped&&!result.cached&&(engine==='bodycord'?result.ok===true:result.triggeredCount>0);
