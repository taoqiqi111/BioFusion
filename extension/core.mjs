import {registeredEntries,registeredPairs,trackerChat,bodyName} from './registry.mjs';
export const KEY = 'biofusion_v010';
export const ENGINES = Object.freeze({
  bodycord: {label:'Bodycord 2.8', js:'bodycord-entry.js', css:'bodycord-style.css'},
  biotracker: {label:'BS BioTracker 1.7.5', js:'biotracker-entry.js', css:'biotracker-style.css'},
});
export const normalizeMode = v => (v==='fusion'||Object.hasOwn(ENGINES,v)) ? v : 'off';
export const disabled = (s,folder) => Array.isArray(s?.disabledExtensions) && s.disabledExtensions.some(n=>String(n).split('/').at(-1).toLowerCase()===folder.toLowerCase());
export const legacyRunning = scope => Boolean(scope.__bodycord || scope.__bs_biotracker_bootstrap__ || scope.__bs_biotracker_app_ready_handler__);
export function settingsFor(ctx){
 const root=ctx?.extensionSettings;
 if(!root || typeof root!=='object') throw Error('宿主设置不可用');
 return root[KEY] ??= {mode:'off'};
}
export async function saveMode(ctx,value){
 const s=settingsFor(ctx), old=s.mode;
 if(typeof ctx.saveSettingsDebounced!=='function') throw Error('宿主保存接口不可用');
 s.mode=normalizeMode(value);
 try{await ctx.saveSettingsDebounced()}catch(e){s.mode=old;throw e}
 return s.mode;
}
const obj=v=>v && typeof v==='object'&&!Array.isArray(v)?v:null;
const clean=v=>typeof v==='string'?v.normalize('NFC').trim():'';
export function chatKey(ctx){
 try{const v=ctx?.getCurrentChatId?.() ?? ctx?.chatId;return v==null?'':String(v)}catch{return ''}
}
export function readOverview(ctx){
 const key=chatKey(ctx);
 if(!key)return {key:'',rows:[],sources:{bodycord:false,biotracker:false}};
 const b=obj(ctx?.chatMetadata?.bodycord_state);
 const s=trackerChat(ctx);
 const registered=new Set(registeredEntries(ctx).map(x=>x.id));
 const pairs=registeredPairs(ctx,b?.targets);
 const rows=new Map();
 function add(raw,source,id){
   let name=clean(raw);
   if(!name)return;
   let row=rows.get(name);
   if(!row){row={name,bodycord:[],biotracker:[]};rows.set(name,row)}
   row[source].push(String(id));
 }
 for(const [id,t] of Object.entries(obj(b?.targets)||{})){
   if(!obj(t)||!pairs.has(id))continue;
   let n=clean(t.name);
   if(n==='{{user}}')n=clean(ctx?.name1)||n;
   if(n==='{{char}}')n=clean(ctx?.name2)||n;
   add(n||id,'bodycord',id);
 }
 for(const [id,t] of Object.entries(obj(s?.characters)||{})){
   if(obj(t)&&registered.has(id))add(clean(t.name)||id,'biotracker',id);
 }
 return {key,rows:[...rows.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans')),sources:{bodycord:!!b,biotracker:!!s},time:{bodycord:clean(b?.fictionDate)||null,biotracker:Number.isFinite(s?.minutesPassed)?s.minutesPassed:null}};
}

export function linksFor(ctx){
 const key=chatKey(ctx), arr=ctx?.chatMetadata?.biofusion_links_v1;
 return key&&Array.isArray(arr)?arr.filter(x=>x&&x.chat===key&&typeof x.b==='string'&&typeof x.s==='string'):[];
}
export async function changeLink(ctx,b,s,remove=false){
 const key=chatKey(ctx),meta=ctx?.chatMetadata;
 if(!key||!obj(meta)||typeof ctx.saveMetadata!=='function')throw Error('当前聊天不支持关联保存');
 const rows=readOverview(ctx).rows;
 if(!remove&&(!Object.hasOwn(meta?.bodycord_state?.targets||{},b)||!rows.some(x=>x.biotracker.includes(s))))throw Error('角色已变化，请刷新');
 const old=meta.biofusion_links_v1;
 const list=Array.isArray(old)?old:[];
 const existing=list.filter(x=>x?.chat===key);
 if(!remove&&existing.some(x=>(x.b===b||x.s===s)&&!(x.b===b&&x.s===s)))throw Error('角色已有其他关联，请先解除');
 const next=list.filter(x=>!(x?.chat===key&&x.b===b&&x.s===s));
 if(!remove)next.push({chat:key,b,s});
 meta.biofusion_links_v1=next;
 try{await ctx.saveMetadata()}catch(e){if(old===undefined)delete meta.biofusion_links_v1;else meta.biofusion_links_v1=old;throw e}
 return next;
}
export function sourceRecords(ctx){
 const overview=readOverview(ctx),key=overview.key;
 if(!key)return {bodycord:[],biotracker:[]};
 const b=obj(ctx?.chatMetadata?.bodycord_state?.targets)||{};
 const s=obj(trackerChat(ctx)?.characters)||{};
 const label=(v)=>typeof v==='string'?v.slice(0,200):null;
 const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
 const a=[],z=[];
 for(const row of overview.rows){
  for(const id of row.bodycord){const t=b[id];a.push({id,name:row.name,stage:label(t?.profile?.phase),detail:label(t?.profile?.sub),updated:num(t?.updatedAt)})}
  for(const id of row.biotracker){const p=s[id]?.profile?.base;z.push({id,name:row.name,stage:label(p?.stage),days:num(p?.days),vitality:num(p?.vitality),stress:num(p?.psyStress),race:label(p?.race)})}
 }
 return {bodycord:a,biotracker:z};
}
export function validateApi(base,model,key,allowHttp=false){
 const url=new URL(String(base).trim());const m=String(model).trim();
 if(!['https:','http:'].includes(url.protocol)||url.username||url.password||url.search||url.hash||!m||m.length>200)throw Error('请输入有效 Base URL 与模型名（不含账号、查询参数或片段）');
 if(url.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(url.hostname)&&allowHttp!==true)throw Error('HTTP 接口未授权：请勾选允许 HTTP 明文连接，或使用 HTTPS');
 url.pathname=url.pathname.replace(/\/+$|\/chat\/completions$/g,'').replace(/\/+$|\/chat\/completions$/g,'')||'/';
 return {base:url.href.replace(/\/+$/,''),model:m,key:String(key).trim()};
}

export function effectiveLinks(ctx){return [...registeredPairs(ctx)].map(([b,s])=>({chat:chatKey(ctx),b,s}));}
export function bodyCandidates(ctx){return Object.entries(ctx?.chatMetadata?.bodycord_state?.targets||{}).filter(([,t])=>t&&typeof t==='object').map(([id,t])=>({id,name:bodyName(ctx,t,id)}));}
