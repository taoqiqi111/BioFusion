// Resolve the host palette to opaque, readable colors. No host settings are modified.
export const normalizeTheme=v=>['host','light','dark'].includes(v)?v:'host';
export function parseColor(input){
 const s=String(input||'').trim();
 if(/^#[0-9a-f]{3,8}$/i.test(s)){
  let h=s.slice(1);if(h.length===3||h.length===4)h=[...h].map(x=>x+x).join('');
  if(h.length!==6&&h.length!==8)return null;
  return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16),h.length===8?parseInt(h.slice(6),16)/255:1];
 }
 const m=s.match(/^rgba?\(([^)]+)\)$/i);if(!m)return null;
 const a=m[1].trim().split(/[,\s/]+/);if(a.length<3||a.length>4)return null;
 const n=a.map((x,i)=>x.endsWith('%')?parseFloat(x)*(i===3?0.01:2.55):Number(x));if(n.some(x=>!Number.isFinite(x)))return null;
 return [0,1,2].map(i=>Math.max(0,Math.min(255,n[i]))).concat(Math.max(0,Math.min(1,n[3]??1)));
}
const rgb=v=>v.slice(0,3);
const mix=(a,b,k)=>a.slice(0,3).map((v,i)=>Math.round(v*(1-k)+b[i]*k));
const composite=(v,b)=>v?mix(b,v,v[3]??1):b;
const lum=c=>c.slice(0,3).map(x=>{x=x/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
export const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
const css=c=>'rgb('+c.map(Math.round).join(', ')+')';
const LIGHT=[250,249,248], DARK=[28,29,34], BLACK=[24,25,29], WHITE=[245,245,247];
export function palette(mode,host={}){
 mode=normalizeTheme(mode);
 const rawFg=parseColor(host.text),rawBg=parseColor(host.panel);
 const prefersDark=rawFg?lum(rawFg)>.38:!!host.dark;
 const base=mode==='dark'||(mode==='host'&&prefersDark)?DARK:LIGHT;
 const bg=mode==='host'?composite(rawBg,base):base;
 let fg=mode==='host'&&rawFg?composite(rawFg,bg):lum(bg)<.24?WHITE:BLACK;
 if(contrast(fg,bg)<4.5)fg=contrast(WHITE,bg)>contrast(BLACK,bg)?WHITE:BLACK;
 const surface=mix(bg,fg,.055), elevated=mix(bg,fg,.09);
 let accent=mode==='host'?composite(parseColor(host.accent),fg):mix(fg,bg,.12);
 if(contrast(accent,bg)<4.5)accent=fg;
 let muted=mix(fg,bg,.32);if(contrast(muted,bg)<4.5)muted=fg;
 const line=mode==='host'&&parseColor(host.border)?composite(parseColor(host.border),bg):mix(bg,fg,.2);
 const border=contrast(line,bg)<1.18?mix(bg,fg,.22):line;
 return {dark:lum(bg)<.24,vars:{'--bf-bg':css(bg),'--bf-fg':css(fg),'--bf-muted':css(muted),'--bf-surface':css(surface),'--bf-elevated':css(elevated),'--bf-line':css(border),'--bf-accent':css(accent),'--bf-active':css(mix(bg,accent,.16))}};
}
export function hostTokens(style,dark=false){
 const read=k=>style?.getPropertyValue?.(k)?.trim()||'';
 return {text:read('--SmartThemeBodyColor')||style?.color,panel:read('--SmartThemeBlurTintColor')||read('--SmartThemeChatTintColor')||style?.backgroundColor,border:read('--SmartThemeBorderColor'),accent:read('--SmartThemeQuoteColor')||read('--SmartThemeBodyColor'),dark};
}
export function compactChatName(key){
 return String(key||'').replace(/\s+-\s+\d{4}-\d{2}-\d{2}@\d{2}h\d{2}m\d{2}s\d+ms(?:\.jsonl)?$/,'')||String(key||'');
}
