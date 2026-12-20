// Shared runtime gates: no chat or API secrets stored here.
import {beginActivity} from './activity.mjs';
export function planFor(mode,primary='biotracker'){
 if(mode==='fusion')return {engines:['bodycord','biotracker'],primary:primary==='bodycord'?'bodycord':'biotracker'};
 return {engines:['bodycord','biotracker'].includes(mode)?[mode]:[],primary:['bodycord','biotracker'].includes(mode)?mode:'off'};
}
export function allowed(runtime,engine,kind='auto'){
 if(!runtime||runtime.stop||!runtime.plan?.engines.includes(engine))return false;
 if(kind==='inject')return runtime.plan.primary===engine;
 if(runtime.clockSync)return false;
 if(runtime.coordination)return kind==='manual'&&runtime.coordination.activeEngine===engine;
 if(kind==='manual')return runtime.plan.primary===engine||runtime.allowSecondaryManual===true;
 return runtime.plan.primary===engine;
}
export function permit(engine,kind='auto'){return allowed(globalThis.__biofusion_runtime__,engine,kind)}
// Native same-engine locks remain authoritative; this gate prevents cross-engine requests.
export async function withEngine(runtime,engine,task,blocked){
 if(!runtime||runtime.stop||runtime.clockSync)return blocked();
 if(runtime.lease&&runtime.lease.engine!==engine)return blocked();
 const lease=runtime.lease??={engine,count:0};
 lease.count++;
 const finish=beginActivity(runtime,engine==='bodycord'?'周期推演':'健康档案处理',10);
 try{return await task()}finally{if(--lease.count===0&&runtime.lease===lease)runtime.lease=null;finish()}
}
export const runExclusive=(engine,task,blocked)=>withEngine(globalThis.__biofusion_runtime__,engine,task,blocked);
