import {currentChatId,registeredEntries} from './registry.mjs';
export function assertIdentity(ctx,chatKey,roleId){
 if(!chatKey||currentChatId(ctx)!==chatKey)throw Error('聊天已切换，请重新操作');
 if(!registeredEntries(ctx).some(r=>r.id===roleId))throw Error('人物未注册或已注销');
}
export function additionOnlyWardrobe(draft){
 if(!draft||!Array.isArray(draft.items))throw Error('衣柜草稿格式错误');
 return {...draft,items:draft.items,remove:[]};
}
export function diaryDraft(time,content){
 const t=String(time||'').trim(),c=String(content||'').trim();
 if(!t||!c)throw Error('请填写日记日期与正文');
 return {time:t,content:c};
}
