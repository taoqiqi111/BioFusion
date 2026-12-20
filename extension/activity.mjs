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
export function mountActivity(doc,runtime){
 const el=(tag,cls,text)=>{const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
 const node=el('div','bf-task-notice');node.id='bf-task-notice';node.hidden=true;node.setAttribute('role','status');node.setAttribute('aria-live','off');
 const spinner=el('span','bf-task-spinner');spinner.setAttribute('aria-hidden','true');
 const content=el('div','bf-task-content'),title=el('strong',null,'正在执行任务'),label=el('span','bf-task-label'),duration=el('span','bf-task-duration');
 const announce=el('span','bf-task-sr');announce.setAttribute('aria-live','polite');announce.setAttribute('role','status');
 content.append(title,label);node.append(spinner,content,duration);doc.body.append(node,announce);
 let interval=null,hideTimer=null,previousLabel='';
 function paint(){
  const snapshot=activitySnapshot(runtime),ball=doc.getElementById('bf-fab');
  if(snapshot){
   if(hideTimer!==null){clearTimeout(hideTimer);hideTimer=null}
   node.hidden=false;ball?.setAttribute('data-bf-busy','true');
   if(previousLabel!==snapshot.label){label.textContent=snapshot.label;announce.textContent='BioFusion 正在'+snapshot.label;previousLabel=snapshot.label}
   duration.textContent=elapsedText(snapshot.elapsed);
   if(interval===null)interval=setInterval(paint,500);
  }else{
   if(interval!==null){clearInterval(interval);interval=null}
   if(hideTimer===null&&!node.hidden)hideTimer=setTimeout(()=>{hideTimer=null;if(activitySnapshot(runtime)){paint();return}node.hidden=true;doc.getElementById('bf-fab')?.removeAttribute('data-bf-busy');announce.textContent='';previousLabel=''},160);
   else if(node.hidden)ball?.removeAttribute('data-bf-busy');
  }
 }
 runtime.activityChanged=paint;paint();
 return {refresh:paint,dispose(){if(runtime.activityChanged===paint)delete runtime.activityChanged;if(interval!==null)clearInterval(interval);if(hideTimer!==null)clearTimeout(hideTimer);doc.getElementById('bf-fab')?.removeAttribute('data-bf-busy');node.remove();announce.remove()}};
}
