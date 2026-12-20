export const GROUPS=Object.freeze([
 {label:'角色',items:[['overview','状态总览'],['track-list','健康与心理'],['register','人物档案'],['body-status','周期与孕育']]},
 {label:'时间与记录',items:[['story-calendar','剧情日历'],['body-calendar','日程提醒'],['body-archive','历史档案'],['body-ach','成就']]},
 {label:'角色拓展',items:[['wardrobe','衣柜'],['skill-catalog','技能天赋'],['race-encyclopedia','种族百科'],['body-codex','种族规则'],['full-state','变量与家谱']]},
 {label:'系统',items:[['settings','统一设置'],['worldbook-filter','世界书'],['body-modules','规则补丁'],['tracker-preset','追踪预设'],['body-judge','判定设置'],['body-tracking','追踪对象'],['body-stages','阶段插画'],['theme','外观主题'],['system','高级接口'],['body-general','高级设置'],['body-avatar','头像外观'],['body-basicInfo','基础信息'],['logs','日志']]}
]);
const local=new Set(['overview','settings','logs']);
export function resolvePage(id){
 if(!GROUPS.some(g=>g.items.some(x=>x[0]===id)))id='overview';
 if(local.has(id))return {id,slot:'local'};
 if(id.startsWith('body-'))return {id,slot:'bodycord',view:id.slice(5)==='status'?'status':'settings',sub:id.slice(5)};
 return {id,slot:'biotracker',view:id};
}
export function snapBall(x,y,width,height,size=44){
 const w=Math.max(size,Number(width)||size),h=Math.max(size,Number(height)||size);
 return {edge:Number(x)+size/2<w/2?'left':'right',y:Math.max(0,Math.min(1,(Number(y)||0)/Math.max(1,h-size)))};
}
export function combinedRoles(records,links){
 const a=new Map(records.bodycord.map(x=>[x.id,x])),b=new Map(records.biotracker.map(x=>[x.id,x])),out=[];
 for(const l of links){if(!a.has(l.b)||!b.has(l.s))continue;const left=a.get(l.b),right=b.get(l.s);out.push({key:'linked:'+l.b+':'+l.s,name:left.name===right.name?left.name:left.name+' / '+right.name,body:left,tracker:right});a.delete(l.b);b.delete(l.s)}
 for(const v of a.values())out.push({key:'body:'+v.id,name:v.name,body:v,tracker:null});
 for(const v of b.values())out.push({key:'tracker:'+v.id,name:v.name,body:null,tracker:v});
 return out;
}
