import {currentChatId} from './registry.mjs';
import {beginActivity} from './activity.mjs';
// Exact immutable prefix, including edits and swipe identity; new tail messages are not edits.
const floorStamp=m=>m==null?null:JSON.stringify([String(m.mes??''),m.swipe_id??null,!!m.is_user,!!m.is_system,String(m.name??''),m.send_date??null]);
export function captureTicket(ctx){const key=currentChatId(ctx),chat=ctx?.chat;if(!key||!Array.isArray(chat)||!chat.length)return null;const last=chat.at(-1);return {key,length:chat.length,text:String(last?.mes??''),swipe:last?.swipe_id??null,user:!!last?.is_user,prefix:Array.from(chat,floorStamp)}}
export function continuesTicket(a,b){
 if(!a||!b||a.key!==b.key||b.length<a.length)return false;
 if(!Array.isArray(a.prefix)||!Array.isArray(b.prefix))return a.length===b.length&&a.text===b.text&&a.swipe===b.swipe&&a.user===b.user;
 return a.prefix.length===a.length&&b.prefix.length===b.length&&a.prefix.every((v,i)=>v===b.prefix[i]);
}
export function sameTicket(a,b){return !!a&&!!b&&a.length===b.length&&continuesTicket(a,b)}
// A run owns one native tracker lock across preflight, request, side inference and final write.
export async function serialTracker(runtime,task,blocked){
 if(!runtime||runtime.stop||runtime.trackerFlight)return blocked();
 const token={};runtime.trackerFlight=token;
 try{return await task()}finally{if(runtime.trackerFlight===token)runtime.trackerFlight=null}
}
export function pendingBodyDelay(ms){return Math.max(500,Math.min(3000,Number(ms)||1000))}

export async function coordinate(runtime,ticket,current,engines,execute){
 if(runtime.stop||runtime.coordination||runtime.lease)throw Error('已有推演正在进行');
 if(!sameTicket(ticket,current()))throw Error('聊天已变化，请重新推演');
 const lock={activeEngine:null};runtime.coordination=lock;const results=[];const finish=beginActivity(runtime,'联合推演',5);
 try{for(const engine of engines){
  if(runtime.stop||!sameTicket(ticket,current())){results.push({engine,skipped:true,reason:'聊天变化或插件已停止'});break}
  if(!runtime.plan?.engines.includes(engine)){results.push({engine,skipped:true,reason:'模块未启用'});continue}
  lock.activeEngine=engine;
  try{const result=await execute(engine);results.push({engine,result})}catch(e){results.push({engine,error:String(e?.message||e)});break}
  if(results.at(-1)?.result?.ok===false&&!results.at(-1)?.result?.blocked)break;
 }return results}finally{if(runtime.coordination===lock)runtime.coordination=null;finish()}
}
export function shouldFollow(runtime,engine,result){return runtime?.autoBoth===true&&!runtime.stop&&!runtime.coordination&&runtime.plan?.primary===engine&&!!result&&!result.skipped&&!result.cached&&(engine==='bodycord'?result.ok===true:result.triggeredCount>0)}
