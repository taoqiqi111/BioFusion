import {currentChatId,trackerChat,registeredEntries,registeredPairs} from './registry.mjs';
export function boundedDays(value){const n=Number(value);if(!Number.isInteger(n)||n<1||n>365)throw Error('请输入 1—365 的整数天数');return n}
export function descriptionLines(value){return (Array.isArray(value)?value:[value]).flatMap(x=>typeof x==='string'?[x]:x&&typeof x==='object'?[x.title,x.label,x.text,x.content,x.description].filter(y=>typeof y==='string'):[]).map(x=>x.trim()).filter(Boolean).slice(0,80)}
export function skillReferenced(state,id){
 const wanted=Number(id);
 const stack=[state?.characters,state?.sires,state?.snapshots];const seen=new Set();
 while(stack.length){const v=stack.pop();if(!v||typeof v!=='object'||seen.has(v))continue;seen.add(v);if(Object.hasOwn(v,'skillId')&&Number(v.skillId)===wanted)return true;for(const x of Object.values(v))if(x&&typeof x==='object')stack.push(x)}
 return false;
}
export function eventPatch(title,note,start,end,allDay){
 const name=String(title||'').trim();if(!name)throw Error('请填写日程标题');
 const valid=x=>/^([01]\d|2[0-3]):[0-5]\d$/.test(x);
 if(!allDay&&(!valid(start)||!valid(end)||end<start))throw Error('请输入有效起止时间，结束不能早于开始');
 return {title:name,note:String(note||'').trim(),allDay:!!allDay,start:allDay?'':start,end:allDay?'':end};
}
export function chatBackup(ctx){
 const key=currentChatId(ctx);if(!key)throw Error('请先打开聊天');
 return {format:'biofusion-chat-backup',version:1,chat:key,createdAt:new Date().toISOString(),bodycord:ctx?.chatMetadata?.bodycord_state??null,biotracker:trackerChat(ctx)??null,memo:String(ctx?.chatMetadata?.biofusion_memo_v1||''),links:Array.isArray(ctx?.chatMetadata?.biofusion_links_v1)?ctx.chatMetadata.biofusion_links_v1.filter(x=>x?.chat===key):[]};
}
export function assertRegisteredClock(ctx,body,tracker){
 const entries=registeredEntries(ctx),pairs=registeredPairs(ctx,body?.targets);
 if(!entries.length||entries.some(e=>![...pairs.values()].includes(e.id)))throw Error('请先为每个已注册人物建立并关联周期档案');
 if(Object.keys(body?.targets||{}).some(k=>!pairs.has(k))||Object.values(tracker?.characters||{}).some(x=>x?.initialized!==true))throw Error('存在旧的未注册档案。为避免误推进，请先在兼容区整理档案');
 if(!body?.fictionDate)throw Error('请先设置剧情日期');
}
export function cloneJson(value){return JSON.parse(JSON.stringify(value))}
export function restoreObject(target,backup){for(const k of Object.keys(target))delete target[k];Object.assign(target,cloneJson(backup))}

export function validateBackup(raw,chat){
 if(typeof raw!=='string'||raw.length>50*1024*1024)throw Error('备份文件超过 50 MB 或格式错误');
 const v=JSON.parse(raw),obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 if(!obj(v)||v.format!=='biofusion-chat-backup'||v.version!==1||!chat||v.chat!==chat)throw Error('只允许恢复当前聊天的 BioFusion v1 备份');
 if(!obj(v.bodycord)||!obj(v.bodycord.targets)||!Array.isArray(v.bodycord.order)||!obj(v.biotracker)||!obj(v.biotracker.characters)||!Array.isArray(v.biotracker.snapshots)||!Array.isArray(v.links))throw Error('备份缺少完整的两套档案');
 const stack=[v];let count=0;while(stack.length){const x=stack.pop();if(++count>2000000)throw Error('备份结构过大');for(const k of Object.keys(x)){if(['__proto__','constructor','prototype'].includes(k))throw Error('备份含不安全字段');const value=x[k];if(value&&typeof value==='object')stack.push(value)}}
 return {bodycord:v.bodycord,biotracker:v.biotracker,links:v.links.filter(x=>x&&x.chat===chat&&typeof x.b==='string'&&typeof x.s==='string'),memo:typeof v.memo==='string'?v.memo.slice(0,20000):''};
}
