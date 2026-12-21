import {captureClock,clockPlan} from './clock-sync.mjs';
import {beginActivity} from './activity.mjs';
import {continuesTicket} from './coordinator.mjs';
import {registeredEntries,registeredPairs} from './registry.mjs';
import {cloneJson,restoreObject} from './editor-actions.mjs';
import {safeApiError} from './connections.mjs';
export async function syncClock(runtime,before,currentTicket,ctx,primary,rows,log){
 if(runtime.autoClock===false||runtime.stop||!before?.clock||runtime.clockSync||runtime.lease||runtime.coordination)return;
 const lock={};runtime.clockSync=lock;const finish=beginActivity(runtime,'同步剧情时间',15);
 const record=(status,message)=>{runtime.clockStatus={key:before.key,status,message,at:Date.now()};log('时间同步：'+message)};
 const current=()=>continuesTicket(before,currentTicket())&&!runtime.stop;
 try{
  if(!current())return record('blocked','聊天内容已变化，本轮跳过');
  if(rows.some(x=>x.error||x.result?.ok===false&&!x.result?.blocked))return record('blocked','有模块推演失败，暂不补算');
  const [B,F,S,T,J]=await Promise.all([import('./src/store.js'),import('./src/fiction-date.js'),import('./scripts/state.js'),import('./scripts/tools.js'),import('./src/judge.js')]);
  if(!current())return record('blocked','聊天已变化');
  const host=ctx(),after=captureClock(host),body=B.state(),settings=S.getSettings(host),key=S.getChatKey(host),tracker=S.getChatState(host,settings);
  const plan=clockPlan(before.clock,after,primary,{diffDays:F.diffDays,dateOnly:B.timeUnitNow()==='none',unsafe:rows.some(x=>x.result?.clockUnsafe)||(body.timeJumpSkipsBodyManual===true&&body.timeJumpSkipsBody===true)||(body.timeJumpExceptKeys||[]).length>0});
  if(plan.status==='blocked')return record('blocked',plan.reason);
  if(plan.status==='aligned')return record('aligned','本轮已对齐，无需重复推进');
  if(!registeredEntries(host).length)return record('blocked','尚无注册人物');
  const pairs=registeredPairs(host,body.targets);
  if((plan.bodyDays||plan.bodyMinute!==null)&&(!pairs.size||registeredEntries(host).some(e=>![...pairs.values()].includes(e.id))))return record('blocked','请先关联全部注册人物的周期档案');
  if(plan.healthMinutes&&(!settings.enabled||Object.values(tracker.characters||{}).some(x=>x?.initialized!==true)))return record('blocked','健康模块未启用或含未注册旧档案');
  if((plan.bodyDays||plan.bodyMinute!==null)&&globalThis.__bodycord?.settings?.()?.enabled===false)return record('blocked','周期模块未启用');
  const oldBody=cloneJson(body),oldTracker=S.cloneValue(tracker);let bodyChanged=false,trackerChanged=false;
  try{
   if(plan.healthMinutes){
    const next=S.cloneValue(tracker),out=T.applyToolCall(next,{name:'bsPassedTime',arguments:{minute:plan.healthMinutes}},{diaryEnabled:S.isDiarySystemEnabled(settings)});
    if(!out?.applied||Math.abs(next.minutesPassed-tracker.minutesPassed-plan.healthMinutes)>1e-6)throw Error('健康时间补算未完整执行');
    if(!current())throw Error('聊天已变化');
    trackerChanged=true;settings.chatStates[key]=next;const boundary=S.getLatestMatchingSnapshot(host,tracker)?.messageCount;S.recordChatStateSnapshot(host,next,{reason:'biofusion_auto_clock',messageCount:Number.isInteger(boundary)?boundary:0});await S.saveSettingsNow(host);
    if(!current())throw Error('保存期间聊天已变化');
   }
   if(plan.bodyDays||plan.bodyMinute!==null){
    bodyChanged=true;
    if(plan.bodyDays){
     const next=B.advanceDate(plan.bodyDays);if(!next)throw Error('剧情日期推进失败');
     const anchor=String(body.tracesDecayedOn||after.date),decay=F.diffDays(anchor,next);
     for(const id of pairs.keys()){B.refreshCycleFieldsOf(id);if(decay>0)B.decayTracesForTarget(id,decay)}
     if(decay!==null&&decay>=0)body.tracesDecayedOn=next;
     J.settleAfterTimeShift();B.refreshDueDates();
    }
    if(plan.bodyMinute!==null&&!B.setCurrentTime(plan.bodyMinute))throw Error('剧情钟点更新失败');
    B.commit();if(typeof host.saveMetadata==='function')await host.saveMetadata();
    if(!current())throw Error('保存期间聊天已变化');
   }
   if(current()){globalThis.__bodycord?.rebuildInjection?.();globalThis.__biofusion_refresh_tracker__?.()}
   record('aligned','已补算：周期 '+plan.bodyDays+' 天，健康 '+plan.healthMinutes+' 分钟'+(plan.bodyMinute!==null?'，剧情钟点已对齐':''));
  }catch(e){
   if(trackerChanged)settings.chatStates[key]=oldTracker;if(bodyChanged)restoreObject(body,oldBody);
   if(current())try{if(bodyChanged){B.commit();if(typeof host.saveMetadata==='function')await host.saveMetadata()}if(trackerChanged)await S.saveSettingsNow(host)}catch{log('时间同步回滚保存未确认，请检查档案')}
   record('error','补算失败：'+safeApiError(e,runtime.connection?.key));
  }
 }catch(e){record('error',safeApiError(e,runtime.connection?.key))}finally{if(runtime.clockSync===lock)runtime.clockSync=null;finish()}
}
