import {currentChatId} from './registry.mjs';
import {beginActivity} from './activity.mjs';
export function captureTicket(ctx){const key=currentChatId(ctx),chat=ctx?.chat;if(!key||!Array.isArray(chat)||!chat.length)return null;const last=chat.at(-1);return {key,length:chat.length,text:String(last?.mes??''),swipe:last?.swipe_id??null,user:!!last?.is_user}}
export function sameTicket(a,b){return !!a&&!!b&&a.key===b.key&&a.length===b.length&&a.text===b.text&&a.swipe===b.swipe&&a.user===b.user}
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
