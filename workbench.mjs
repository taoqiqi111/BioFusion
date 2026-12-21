// One registered identity drives all feature projections; no native state is overwritten by rendering.
import {registeredEntries,registeredPairs,trackerChat,currentChatId} from './registry.mjs';
export const WORK_PAGES=Object.freeze(['overview','characters','health','reproductive','cycle','calendar','history','diary','inventory','skills','family','life','rules','backup','compat']);
export const list=v=>Array.isArray(v)?v:[];
export const scalar=v=>typeof v==='string'||typeof v==='number'&&Number.isFinite(v)||typeof v==='boolean'?v:null;
const fields=(obj,keys)=>Object.fromEntries(keys.map(k=>[k,scalar(obj?.[k])]).filter(([,v])=>v!==null&&v!==''));
export function selectRole(ctx,preferred){
 const roles=registeredEntries(ctx);return roles.some(x=>x.id===preferred)?preferred:roles[0]?.id||'';
}
export function projectRole(ctx,id){
 if(!currentChatId(ctx)||!registeredEntries(ctx).some(r=>r.id===id))return null;
 const t=trackerChat(ctx),c=t?.characters?.[id],p=c?.profile||{};
 const pairs=registeredPairs(ctx),bodyId=[...pairs].find(([,v])=>v===id)?.[0]||null;
 const b=bodyId?ctx?.chatMetadata?.bodycord_state?.targets?.[bodyId]:null;
 const name=registeredEntries(ctx).find(x=>x.id===id)?.name||id;
 return {id,name,bodyId,lastSettleDate:scalar(b?.lastSettleDate),
  health:fields(p.base,['vitality','psyStress','isHere','selfCareLevel','age','stage','days','vitalityLevel','psyStressLevel']),
  needs:fields(p.metabolism,['hunger','sleep','excretion','companionship','flux']),
  cycle:fields(b?.profile,['phase','sub']),
  pregnancy:fields(p.pregnant,['pregnantDays','effectivePregnantDays','fetusesCount','laborPhase','laborHours','effectiveLaborHours','deliveredCount']),
  wardrobe:list(p.wardrobe?.items).map(x=>fields(x,['id','name','title','category','slot','description','note'])),
  skills:list(p.skills).map(x=>fields(x,['skillId','name','level','exp'])),
  talents:list(p.talents).map(x=>fields(x,['skillId','name','level','exp'])),
  children:list(p.children).map(x=>fields(x,['id','name','age','birthday','registeredAs'])),
  diary:list(p.diary).map(x=>fields(x,['time','date','title','content','text','summary'])),
  note:scalar(b?.note)||'',description:p.descriptions?.normalDescription??[],psychology:fields(p.psychology,['mood','stress','description']),outfit:{mainItemId:p.outfit?.mainItemId??null,accessoryItemIds:list(p.outfit?.accessoryItemIds),transientItems:list(p.outfit?.transientItems).map(x=>fields(x,['id','name','slot','note','category']))}};
}
export function projectChat(ctx){
 const key=currentChatId(ctx),b=key?ctx?.chatMetadata?.bodycord_state:null,s=key?trackerChat(ctx):null;
 return {key,date:scalar(b?.fictionDate)||'',clockMinute:scalar(b?.fictionTime),minutes:scalar(s?.minutesPassed),roles:registeredEntries(ctx),
  events:list(b?.calendarEvents).map(x=>fields(x,['id','date','title','note','start','end','allDay'])),
  skills:list(s?.skillCatalog).map(x=>fields(x,['id','name','description','body'])),
  operationLogs:list(s?.lastOperationLogs).map(x=>fields(x,['name','message','applied'])),
  achievements:list(b?.achievements).map(x=>fields(x,['id','name','why','target','date','floor'])),
  bodySnapshots:list(b?.snapshots).map(x=>({floor:Number.isInteger(x?.messageIndex)?x.messageIndex+1:null,date:scalar(x?.date),at:scalar(x?.ts),keys:Object.keys(x?.raw||{}),hash:scalar(x?.hash),swipe:scalar(x?.swipe)})),
  trackerSnapshots:list(s?.snapshots).map((x,index)=>({index,floor:scalar(x?.messageCount),reason:scalar(x?.reason),at:scalar(x?.createdAt)}))};
}
export function historyFor(ctx,id,trackerRows=[]){
 const p=projectRole(ctx,id);if(!p)return [];
 const b=projectChat(ctx).bodySnapshots.filter(x=>p.bodyId&&x.keys.includes(p.bodyId)).map(x=>({...x,source:'周期记录'}));
 return [...b,...trackerRows].sort((a,b)=>(b.floor??-1)-(a.floor??-1)||(b.at??0)-(a.at??0)).slice(0,60);
}
export function mergeSpecies(trackerNames=[],codexEntries=[]){
 const map=new Map();
 for(const name of trackerNames){if(typeof name==='string'&&name.trim())map.set(name.trim(),{name:name.trim(),health:true,rules:[]})}
 for(const item of codexEntries){const name=String(item?.name||'').trim();if(!name)continue;const row=map.get(name)||{name,health:false,rules:[]};row.rules.push({id:String(item.id||''),category:String(item.cat||'')});map.set(name,row)}
 return [...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh'));
}
export function safeNewName(name,roles){const s=String(name||'').normalize('NFC').trim();if(!s||s.length>80||['__proto__','prototype','constructor'].includes(s))throw Error('请输入有效人物名称');if(roles.some(x=>x.name===s||x.id===s))throw Error('人物已注册，请选择现有档案');return s}
