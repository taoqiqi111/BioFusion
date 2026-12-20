// Current-chat registration is authoritative. Never treat an observed name as a registration.
const own=(v,k)=>v&&typeof v==='object'&&Object.hasOwn(v,k);
const text=v=>typeof v==='string'?v.normalize('NFC').trim():'';
export function currentChatId(ctx){
 try{const k=ctx?.getCurrentChatId?.()??ctx?.chatId;return k==null?'':String(k)}catch{return ''}
}
export function trackerChat(ctx){
 const file=currentChatId(ctx);if(!file)return null;
 let key=file;try{key=globalThis.__biofusion_runtime__?.trackerKey?.(ctx)||file}catch{return null}
 const states=ctx?.extensionSettings?.bs_biotracker?.chatStates;
 return own(states,key)?states[key]:null;
}
export function registeredEntries(ctx){
 const chars=trackerChat(ctx)?.characters;
 return Object.entries(chars||{}).filter(([,v])=>v?.initialized===true).map(([id,v])=>({id,name:text(v.name)||id}));
}
export function bodyName(ctx,t,id){
 const n=text(t?.name)||String(id);
 if(n==='{{user}}')return text(ctx?.name1)||n;
 if(n==='{{char}}')return text(ctx?.name2)||n;
 return n;
}
// Explicit, valid one-to-one links take precedence; exact name match must be unique on both sides.
export function registeredPairs(ctx,targets=ctx?.chatMetadata?.bodycord_state?.targets||{}){
 const entries=registeredEntries(ctx), reg=new Map(entries.map(e=>[e.id,e])), body=Object.entries(targets||{}).filter(([,t])=>t&&typeof t==='object');
 const map=new Map(),used=new Set();
 const links=ctx?.chatMetadata?.biofusion_links_v1;
 if(Array.isArray(links))for(const l of links){
  if(l?.chat!==currentChatId(ctx)||!reg.has(l.s)||!own(targets,l.b)||map.has(l.b)||used.has(l.s))continue;
  map.set(l.b,l.s);used.add(l.s);
 }
 for(const [id,t] of body){
  if(map.has(id)||t.light===true||t.estrusOnly===true)continue;
  const name=bodyName(ctx,t,id),same=entries.filter(x=>x.name===name||x.id===name);
  if(same.length!==1||used.has(same[0].id))continue;
  if(body.filter(([k,x])=>bodyName(ctx,x,k)===name).length!==1)continue;
  map.set(id,same[0].id);used.add(same[0].id);
 }
 return map;
}
export const isRegisteredBody=(ctx,id,targets)=>registeredPairs(ctx,targets).has(String(id));
