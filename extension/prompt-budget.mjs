// Global main-story context budget; never changes tracking state.
import {registeredEntries,registeredPairs,trackerChat} from './registry.mjs';
export function normalizePromptRatio(value){return typeof value==='number'&&Number.isFinite(value)?Math.max(0,Math.min(100,Math.round(value))):100;}
export function promptRatio(ctx){return normalizePromptRatio(ctx?.extensionSettings?.biofusion_v010?.mainPromptRatio);}
const safeStage=v=>typeof v==='string'&&/^(卵泡期|排卵期|黄体期|月经期|乏情期|产后恢复|假孕期|回归期|无经期|未激活)$/.test(v)?v:null;
const scalar=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
const safeName=v=>String(v||'').replace(/[\r\n<>{}]/g,' ').slice(0,80);
export function compactHealthPrompt(ctx,original,ratio=promptRatio(ctx)){
 const n=normalizePromptRatio(ratio),length=String(original||'').length;
 if(n===0||length===0)return '';
 if(n===100)return original;
 const cap=Math.floor(length*n/100);
 const header='[BioFusion 健康状态摘要]\n仅供虚构剧情连续性参考；尊重人物选择与边界，未知不视为事实。\n';
 if(cap<=header.length)return '';
 const state=trackerChat(ctx),targets=ctx?.chatMetadata?.bodycord_state?.targets||{},pairs=registeredPairs(ctx,targets);
 const linked=new Map([...pairs].map(([b,s])=>[s,targets[b]]));
 const candidates=registeredEntries(ctx).map(x=>{
  const p=state?.characters?.[x.id]?.profile||{},base=p.base||{},cycle=linked.get(x.id)?.profile||{};
  const row={人物:safeName(x.name)};
  if(typeof base.isHere==='boolean')row.在场=base.isHere;
  const stage=safeStage(base.stage),phase=safeStage(cycle.phase);
  if(stage)row.健康阶段=stage;if(phase)row.周期阶段=phase;
  const extra={};if(stage&&scalar(base.days)!==null)extra.阶段天数=base.days;
  if(scalar(base.vitality)!==null)extra.活力指数=base.vitality;
  if(scalar(base.psyStress)!==null)extra.心理压力指数=base.psyStress;
  return {row,extra};
 });
 const accepted=[];const render=()=>header+JSON.stringify(accepted);
 for(const {row} of candidates){accepted.push(row);if(render().length>cap)accepted.pop();}
 if(!accepted.length)return '';
 for(const row of accepted){const extra=candidates.find(x=>x.row===row)?.extra||{};for(const [k,v] of Object.entries(extra)){row[k]=v;if(render().length>cap)delete row[k];}}
 return render();
}
