// Activity reflects actual outstanding promises, not a guessed progress percentage.
const states=new WeakMap();
const noop=()=>{};
function state(runtime){let s=states.get(runtime);if(!s){s={tasks:new Map(),startedAt:null};states.set(runtime,s)}return s}
function notify(runtime){try{runtime.activityChanged?.()}catch{/* UI must never interrupt a task */}}
export function beginActivity(runtime,label,priority=0,now=Date.now()){
 if(!runtime||runtime.stop)return noop;
 const s=state(runtime),id=Symbol();if(!s.tasks.size)s.startedAt=now;
 s.tasks.set(id,{label:String(label),priority,startedAt:now});notify(runtime);
 return ()=>{if(!s.tasks.delete(id))return;if(!s.tasks.size)s.startedAt=null;notify(runtime)};
}
export async function trackActivity(runtime,label,task,priority=0){
 const finish=beginActivity(runtime,label,priority);
 try{return await task()}finally{finish()}
}
export function activitySnapshot(runtime,now=Date.now()){
 if(!runtime||runtime.stop)return null;
 const s=states.get(runtime);if(!s?.tasks.size)return null;
 const active=[...s.tasks.values()].sort((a,b)=>b.priority-a.priority||b.startedAt-a.startedAt)[0];
 return {label:active.label,elapsed:Math.max(0,Math.floor((now-s.startedAt)/1000)),count:s.tasks.size};
}
export function elapsedText(seconds){
 const n=Math.max(0,Math.floor(seconds)||0),m=Math.floor(n/60),s=n%60;
 return m?m+' 分 '+String(s).padStart(2,'0')+' 秒':s+' 秒';
}
const explicit=new Map([['拉取模型','拉取模型'],['测试连接','测试 API 连接'],['AI 注册','注册人物'],['AI 生成草稿','生成日记草稿'],['AI 生成备装','生成备装'],['生成技能草稿','生成技能草稿'],['两套时钟同步推进','同步剧情时间'],['验证并恢复备份','恢复聊天备份']]);
export const taskLabel=label=>explicit.get(label)||null;
// One inline status label, anchored to the existing draggable floating button.
export function mountActivity(doc,runtime){
 let mountedBall=null,label=null;
 function paint(){
  const ball=doc.getElementById('bf-fab');
  if(ball!==mountedBall){label?.remove();mountedBall=ball;label=null;
   if(ball){label=doc.createElement('span');label.className='bf-fab-status';label.textContent='推演中';label.hidden=true;label.setAttribute('role','status');label.setAttribute('aria-live','polite');ball.append(label)}}
  const busy=!!activitySnapshot(runtime);
  if(!ball||!label)return;
  label.hidden=!busy;
  if(busy)ball.setAttribute('data-bf-busy','true');else ball.removeAttribute('data-bf-busy');
 }
 runtime.activityChanged=paint;paint();
 return {refresh:paint,dispose(){if(runtime.activityChanged===paint)delete runtime.activityChanged;mountedBall?.removeAttribute('data-bf-busy');label?.remove();mountedBall=null;label=null}};
}
