import {validateApi} from './core.mjs';
export const normalizeSource=v=>['host','independent','legacy'].includes(v)?v:'legacy';
export function savedConnection(value){
 const v=value&&typeof value==='object'?value:{};
 return {source:normalizeSource(v.source),base:String(v.base||''),model:String(v.model||''),key:String(v.key||''),allowHttp:v.allowHttp===true};
}
export function independentDraft(base,model,key,requireModel=true,allowHttp=false){
 const raw=String(base||'').trim().replace(/\/+$/,'').replace(/\/models$/,'');
 const cfg=validateApi(raw,requireModel?model:'__list_models__',key,allowHttp);
 return {source:'independent',base:cfg.base,model:requireModel?cfg.model:String(model||'').trim(),key:cfg.key,allowHttp:cfg.base.startsWith('http://')&&allowHttp===true};
}
export function requestMode(c,pageProtocol=globalThis.location?.protocol){
 return String(c?.base||'').startsWith('http://')&&pageProtocol==='https:'?'backend':'auto';
}
export function permittedHttpBase(base,settings){
 try{
  const raw=String(base||'').trim().replace(/\/+$/,'');
  const consent=String(settings?.bfHttpConsentBase||'').trim().replace(/\/+$/,'');
  return raw.startsWith('http://')&&raw===consent&&validateApi(raw,'test','',true).base===raw;
 }catch{return false}
}
export function nativeBodyConfig(native,connection){
 const c=savedConnection(connection);
 return c.source==='independent'?{...native,baseUrl:c.base,model:c.model,apiKey:c.key,extraHeaders:'',extraBody:'',apiMode:requestMode(c)}:native;
}
export function nativeTrackerConfig(native,connection){
 const c=savedConnection(connection);
 if(c.source==='legacy')return native;
 if(c.source==='host')return {...native,apiFormat:'follow_host',hostFallbackEnabled:false};
 return {...native,apiFormat:'openai_compat',apiUrl:c.base,model:c.model,apiKey:c.key,hostFallbackEnabled:false,bfHttpConsentBase:c.allowHttp?c.base:''};
}
export function activeConnection(){
 return savedConnection(globalThis.__biofusion_runtime__?.connection);
}
export function cleanModels(list){return [...new Set((Array.isArray(list)?list:[]).filter(x=>typeof x==='string').map(x=>x.trim()).filter(x=>x&&x.length<=200))].sort((a,b)=>a.localeCompare(b)).slice(0,5000)}
export function safeApiError(error,key=''){
 let text=String(error?.message||error||'请求失败');
 if(key)text=text.split(key).join('[已隐藏]');
 return text.replace(/Bearer\s+[^\s,;]+/gi,'Bearer [已隐藏]').slice(0,350);
}
export async function hostBodyCompletion(ctx,messages,signal){
 const fail=(error,cancelled=false)=>({ok:false,text:'',usage:null,error,cancelled});
 if(signal?.aborted)return fail('请求已取消',true);
 if(typeof ctx?.generateRaw!=='function')return fail('当前宿主不支持 generateRaw，请使用独立 API');
 try{
  const systemPrompt=messages.filter(x=>x.role==='system').map(x=>String(x.content??'')).join('\n\n');
  const prompt=messages.filter(x=>x.role!=='system').map(x=>String(x.role)+': '+String(x.content??'')).join('\n\n');
  const result=await ctx.generateRaw({prompt,systemPrompt});
  if(signal?.aborted)return fail('请求已取消',true);
  const text=typeof result==='string'?result:String(result?.content??result?.text??result?.message??'');
  return text.trim()?{ok:true,text,usage:null,via:'host'}:fail('酒馆主 API 返回空内容');
 }catch(e){return fail(signal?.aborted?'请求已取消':safeApiError(e),!!signal?.aborted)}
}
