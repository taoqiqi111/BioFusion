// Explicit user saves only; no notifications on automatic tracking or canceled dialogs.
const timers=new WeakMap();
export function noticeContent(message,{kind='success',refresh=false}={}){
 const title=kind==='error'?'保存失败':kind==='pending'?'已提交保存':'保存成功';
 return {title,message:String(message||'')+(refresh?' · 刷新酒馆后生效':''),kind,duration:kind==='error'?4500:2400};
}
export function saveNotice(doc,message,options={}){
 const shell=doc?.getElementById('bf-window');if(!shell||shell.hidden)return;
 const data=noticeContent(message,options);
 let node=doc.getElementById('bf-save-notice');
 if(!node){node=doc.createElement('div');node.id='bf-save-notice';node.className='bf-save-notice';shell.append(node)}
 if(timers.has(node))clearTimeout(timers.get(node));
 node.dataset.kind=data.kind;node.setAttribute('role',data.kind==='error'?'alert':'status');node.setAttribute('aria-live',data.kind==='error'?'assertive':'polite');
 const icon=doc.createElement('span');icon.className='bf-save-notice-icon';icon.setAttribute('aria-hidden','true');icon.textContent=data.kind==='error'?'!':data.kind==='pending'?'↻':'✓';
 const content=doc.createElement('div'),title=doc.createElement('strong'),detail=doc.createElement('span');title.textContent=data.title;detail.textContent=data.message;content.append(title,detail);
 node.replaceChildren(icon,content);node.hidden=false;
 timers.set(node,setTimeout(()=>{node.hidden=true;timers.delete(node)},data.duration));
}
export const isSaveAction=label=>/^保存|^关联选中|^解除关联|^新增衣物|^确认加入衣柜|^应用技能草稿|^添加技能定义|^验证并恢复备份|^推送选中难产情节|^撤销剧情推送/.test(String(label||''));
