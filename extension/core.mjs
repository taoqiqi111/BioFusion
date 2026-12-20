export const KEY = 'biofusion_v010';
export const ENGINES = Object.freeze({
  bodycord: {label:'Bodycord 2.8', js:'bodycord-entry.js', css:'bodycord-style.css'},
  biotracker: {label:'BS BioTracker 1.7.5', js:'biotracker-entry.js', css:'biotracker-style.css'},
});
export const normalizeMode = v => Object.hasOwn(ENGINES,v) ? v : 'off';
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
 const states=obj(ctx?.extensionSettings?.bs_biotracker?.chatStates);
 const s=states&&Object.hasOwn(states,key)?obj(states[key]):null;
 const rows=new Map();
 function add(raw,source,id){
   let name=clean(raw);
   if(!name)return;
   let row=rows.get(name);
   if(!row){row={name,bodycord:[],biotracker:[]};rows.set(name,row)}
   row[source].push(String(id));
 }
 for(const [id,t] of Object.entries(obj(b?.targets)||{})){
   if(!obj(t))continue;
   let n=clean(t.name);
   if(n==='{{user}}')n=clean(ctx?.name1)||n;
   if(n==='{{char}}')n=clean(ctx?.name2)||n;
   add(n||id,'bodycord',id);
 }
 for(const [id,t] of Object.entries(obj(s?.characters)||{})){
   if(obj(t))add(clean(t.name)||id,'biotracker',id);
 }
 return {key,rows:[...rows.values()].sort((a,b)=>a.name.localeCompare(b.name,'zh-Hans')),sources:{bodycord:!!b,biotracker:!!s},time:{bodycord:clean(b?.fictionDate)||null,biotracker:Number.isFinite(s?.minutesPassed)?s.minutesPassed:null}};
}
