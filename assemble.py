#!/usr/bin/env python3
"""Fetch fixed upstream versions; copy authorized resources; never modify inputs."""
import argparse, json, shutil, subprocess, tempfile
from pathlib import Path
ROOT=Path(__file__).resolve().parent
SOURCES={
 'bodycord':('https://github.com/soduiz/SillyTavern-Bodycord.git','6ef80e057ae84737f10e992045ac77d633378130'),
 'biotracker':('https://github.com/Liuuuu54/st_bs_biotracker.git','26740da249ef1e72898000450089dea96053f0c9'),
}
def run(*a):subprocess.run(a,check=True)
def copy(src,dst):
 if src.is_symlink():raise RuntimeError(f'Symlink: {src}')
 if dst.exists():raise RuntimeError(f'Collision: {dst}')
 dst.parent.mkdir(parents=True,exist_ok=True)
 if src.is_dir():
  dst.mkdir()
  for p in src.iterdir():copy(p,dst/p.name)
 else:shutil.copy2(src,dst)
def patch(path,old,new):
 s=path.read_text(encoding='utf-8')
 if s.count(old)!=1:raise RuntimeError(f'Unexpected source structure: {path}')
 path.write_text(s.replace(old,new),encoding='utf-8')
def main():
 p=argparse.ArgumentParser();p.add_argument('--out',required=True);args=p.parse_args()
 out=Path(args.out).resolve()
 if out.exists():raise RuntimeError('Output exists')
 out.parent.mkdir(parents=True,exist_ok=True)
 with tempfile.TemporaryDirectory(prefix='biofusion-',dir=out.parent) as td:
  base=Path(td);roots={}
  for key,(url,sha) in SOURCES.items():
   src=base/key;run('git','init',str(src));run('git','-C',str(src),'fetch','--depth=1',url,sha);run('git','-C',str(src),'checkout','--detach','FETCH_HEAD')
   actual=subprocess.check_output(['git','-C',str(src),'rev-parse','HEAD'],text=True).strip()
   if actual!=sha:raise RuntimeError('Source hash mismatch')
   roots[key]=src
  b,s=roots['bodycord'],roots['biotracker']
  stage=base/'output';shutil.copytree(ROOT/'extension',stage)
  for src,key in [(b,'bodycord'),(s,'biotracker')]:
   for a,z in [('index.js',key+'-entry.js'),('style.css',key+'-style.css'),('LICENSE','LICENSE-'+key+'.txt'),('README.md','README-'+key+'.md')]:copy(src/a,stage/z)
  copy(b/'settings.html',stage/'bodycord-settings.html');copy(s/'settings.html',stage/'settings.html')
  copy(b/'src',stage/'src');copy(s/'scripts',stage/'scripts')
  copy(s/'assets',stage/'assets')
  for item in (b/'assets').iterdir():
   if item.name != 'stages':copy(item,stage/'assets'/item.name)
  for art_dir in ['belly','branding']:
   shutil.rmtree(stage/'assets'/art_dir,ignore_errors=True)
  copy(s/'docs',stage/'docs');copy(s/'Changelog.md',stage/'Changelog.md')
  patch(stage/'bodycord-entry.js',"renderTemplate('settings.html')","renderTemplate('bodycord-settings.html')")
  patch(stage/'src/st.js',"return list.some((n) => /bodycord/i.test(String(n)));","return list.some((n) => String(n).split('/').at(-1).toLowerCase() === decodeURIComponent(new URL('../', import.meta.url).pathname.split('/').filter(Boolean).at(-1)).toLowerCase());")
  # Shared runtime gate: automatic processing and main prompt have exactly one owner.
  def inject(path,old,new):patch(stage/path,old,new)
  def prepend(path,code):
   f=stage/path;f.write_text(code+'\n'+f.read_text(encoding='utf-8'),encoding='utf-8')
  prepend('bodycord-entry.js',"import {permit as bfPermit} from './gate.mjs';")
  inject('bodycord-entry.js',"async function doJudge(reason = '') {","async function doJudge(reason = '') {\n    if (!bfPermit('bodycord')) return;")
  inject('bodycord-entry.js',"function scheduleJudge(reason) {","function scheduleJudge(reason) {\n        if (!bfPermit('bodycord')) return;")
  prepend('src/prompt.js',"import {permit as bfPermit} from '../gate.mjs';")
  inject('src/prompt.js',"function injectionFilter() {","function injectionFilter() {\n    if (!bfPermit('bodycord','inject')) return false;")
  inject('src/prompt.js',"export function rebuildInjection() {\n    clearInjection();","export function rebuildInjection() {\n    clearInjection();\n    if (!bfPermit('bodycord','inject')) return;")
  prepend('src/judge.js',"import {permit as bfPermit, runExclusive as bfRun} from '../gate.mjs';")
  inject('src/judge.js',"export async function runJudge({ signal = null, force = false, rejudge = [], allowNoSystemFloor = false, floor = null } = {}) {","export async function runJudge(options = {}) {\n    const blocked=()=>({ok:false,blocked:true,error:'BioFusion: 当前引擎未获手动推演权限，或另一引擎正在执行'});\n    if (!bfPermit('bodycord','manual')) return blocked();\n    return bfRun('bodycord',()=>runJudgeNative(options),blocked);\n}\nasync function runJudgeNative({ signal = null, force = false, rejudge = [], allowNoSystemFloor = false, floor = null } = {}) {")
  prepend('src/intercept.js',"import {permit as bfPermit} from '../gate.mjs';")
  inject('src/intercept.js',"if (!data || !Array.isArray(data.chat)) return;","if (!bfPermit('bodycord','inject') || !data || !Array.isArray(data.chat)) return;")
  inject('src/intercept.js',"if (!data || typeof data.prompt !== 'string') return;","if (!bfPermit('bodycord','inject') || !data || typeof data.prompt !== 'string') return;")
  prepend('scripts/tracker.js',"import {permit as bfPermit, runExclusive as bfRun} from '../gate.mjs';")
  inject('scripts/tracker.js',"export async function runTracker(ctx, deps, reason = 'manual') {","export async function runTracker(ctx,deps,reason='manual') {\n  const blocked=()=>({skipped:true,reason:'biofusion_gate'});\n  if (!bfPermit('biotracker',reason==='poll'?'auto':'manual')) return blocked();\n  return bfRun('biotracker',()=>runTrackerNative(ctx,deps,reason),blocked);\n}\nasync function runTrackerNative(ctx, deps, reason = 'manual') {")
  inject('scripts/tracker.js',"export async function poll(ctx, deps) {","export async function poll(ctx, deps) {\n  if (!bfPermit('biotracker')) return;")
  prepend('biotracker-entry.js',"import {permit as bfPermit} from './gate.mjs';")
  inject('biotracker-entry.js',"const prompt = settings.enabled ? buildMainFlowPrompt(ctx, settings) : '';","const prompt = settings.enabled && bfPermit('biotracker','inject') ? buildMainFlowPrompt(ctx, settings) : '';")
  inject('biotracker-entry.js',"settings.enabled ? buildMainFlowCuePrompt(ctx, settings) : ''","settings.enabled && bfPermit('biotracker','inject') ? buildMainFlowCuePrompt(ctx, settings) : ''")
  inject('biotracker-entry.js',"function openModal(ctx) {","globalThis.__biofusion_open_biotracker__ = () => openModal(getContextSafe());\nfunction openModal(ctx) {")
  # Mount original feature content directly into the single persistent window.
  inject('src/ui.js',"document.body.appendChild(root);\n\n    return { root, head, paneWrap, panes, clock, navBtn: head.querySelector('#bc-nav') };","(document.getElementById('bf-slot-bodycord') || document.body).appendChild(root);\n\n    return { root, head, paneWrap, panes, clock, navBtn: head.querySelector('#bc-nav') };")
  inject('src/ui.js',"if (els.root && !els.root.isConnected) document.body.appendChild(els.root);","if (els.root && !els.root.isConnected) (document.getElementById('bf-slot-bodycord') || document.body).appendChild(els.root);")
  inject('src/ui.js',"export function openTab(tab) {","globalThis.__biofusion_body_page__ = (tab,sub) => {\n    if (!els) return false;\n    els.root.classList.add('show');\n    showPane(tab); applyTheme();\n    if (tab === 'settings' && sub) els.root.querySelector('.bc-setnav-item[data-sub='+sub+']')?.click();\n    return true;\n};\nexport function openTab(tab) {")
  inject('src/ui.js',"function placeRoot(root) {","function placeRoot(root) {\n    if (root.closest('#bf-slot-bodycord')) return;")
  inject('src/ui.js',"const root = els?.root;\n    if (!root) return;\n    // 手机形态铺满整屏","const root = els?.root;\n    if (!root || root.closest('#bf-slot-bodycord')) return;\n    // 手机形态铺满整屏")
  inject('bodycord-entry.js',"    installWandMenuEntryWhenReady();","    // Unified BioFusion wand owns the entry.")
  inject('bodycord-entry.js',"    mountDrawer().catch(e => console.warn('[Bodycord] 抽屉挂载失败', e));","    // Unified BioFusion settings owns the entry.")
  inject('bodycord-entry.js',"// 提供给控制台调试用","globalThis.__biofusion_body_run__ = async () => {\n    if (!settings().enabled) return {ok:false,error:'周期追踪未启用'};\n    return await doJudge('BioFusion manual');\n};\n// 提供给控制台调试用")
  inject('biotracker-entry.js',"document.body.appendChild(modal);\n  applySettingsToForm(ctx);","(document.getElementById('bf-slot-biotracker') || document.body).appendChild(modal);\n  applySettingsToForm(ctx);")
  inject('biotracker-entry.js',"    await registerMenuItem(ctx);","    // Unified BioFusion wand owns the entry.")
  inject('biotracker-entry.js',"globalThis.__biofusion_open_biotracker__ = () => openModal(getContextSafe());","globalThis.__biofusion_tracker_page__ = async (view) => {\n    const c=getContextSafe(), modal=document.getElementById(MODAL_ID);\n    if (!c || !modal || !globalThis[BOOTSTRAP_RUNTIME_KEY]) return false;\n    modal.classList.add('is-open'); modal.setAttribute('aria-hidden','false');\n    if (view==='system') { applySettingsToForm(c); setView('system'); return true; }\n    if (view==='full-state') { openFullStateMenu(c); return true; }\n    if (view==='edit-gate') { setView(view); return true; }\n    const entry=document.querySelector('#bs-biotracker-settings [data-nav-view='+view+']');\n    if (entry) { entry.click(); return true; }\n    setView(view); return true;\n};\nglobalThis.__biofusion_tracker_run__ = async () => {\n    const c=getContextSafe(); if(!c || !getSettings(c).enabled) return {skipped:true,reason:'健康追踪未启用'};\n    return await runTracker(c,trackerDeps,'manual');\n};")
  # Current-chat initialized registry; historical unregistered objects remain untouched.
  prepend('src/store.js',"import {registeredPairs as bfPairs, registeredEntries as bfRegistered} from '../registry.mjs';")
  prepend('src/judge.js',"import {ensureBaseTargets} from './store.js';")
  inject("src/store.js","export function targetList() {\n    const s = state();\n    return s.order.map(k => s.targets[k]).filter(Boolean);\n}","export function targetList() {\n    const s=state(), allowed=bfPairs(getCtx(),s.targets);\n    return s.order.filter(k=>allowed.has(k)).map(k=>s.targets[k]).filter(Boolean);\n}")
  inject("src/store.js","export function trackingRoster() {","export function trackingRoster() {\n    return targetList().filter(t=>!isTargetLoose(t.key));\n}\nfunction legacyTrackingRoster() {")
  inject("src/store.js","export function applyNewFacesReport(list) {","export function applyNewFacesReport(list) { return []; }\nfunction legacyNewFacesReport(list) {")
  inject("src/store.js","    const t = createTarget(key === USER_KEY ? '{{user}}' : key, { key });","    if (!bfPairs(getCtx(),s.targets).has(String(key))) return null;\n    const t = createTarget(key === USER_KEY ? '{{user}}' : key, { key });")
  inject("src/store.js","export function ensureBaseTargets() {","export function ensureBaseTargets() {\n    const st=state(); const c=getCtx();\n    const matched=new Set(bfPairs(c,st.targets).values());\n    // Seed only explicitly initialized characters, and only when the cycle engine is the authority.\n    if(globalThis.__biofusion_runtime__?.plan?.primary==='bodycord')for(const e of bfRegistered(c)){\n        if(matched.has(e.id)) continue;\n        const name=e.name;\n        if(!name||['__proto__','constructor','prototype','user','{{user}}','{{char}}'].includes(name)||Object.hasOwn(st.targets,name)||Object.values(st.targets).some(t=>t&&displayName(t)===name))continue;\n        if(bfRegistered(c).filter(x=>x.name===name).length!==1)continue;\n        createTarget(name);\n    }\n    const allowed=bfPairs(c,st.targets);if(!allowed.has(st.active))st.active=[...allowed.keys()][0]||null;\n    commit();\n}\nfunction legacyEnsureBaseTargets() {")
  inject("src/store.js","export function findOrCreateLightTarget(name) {","export function findOrCreateLightTarget(name) {\n    const nm=stripNameDecor(String(name||'').trim());\n    const t=resolveExistingTargetByName(nm);\n    return t&&bfPairs(getCtx(),state().targets).has(t.key)?t:null;\n}\nfunction legacyFindOrCreateLightTarget(name) {")
  inject("src/judge.js","(s.targetMode === 'auto' || s.targetMode === 'autoFemale')\n            ? (() => {","false\n            ? (() => {")
  inject("src/judge.js","    let roster = trackingRoster();","    ensureBaseTargets();\n    let roster = trackingRoster();")
  # Independent connection overrides only request arguments, never host or native saved credentials.
  prepend('src/api.js',"import {activeConnection, nativeBodyConfig, hostBodyCompletion} from '../connections.mjs';")
  prepend('scripts/api.js',"import {activeConnection as bfConnection, nativeTrackerConfig as bfTrackerConfig} from '../connections.mjs';")
  inject("src/api.js","    const cfg = opts.cfg || currentApi() || {};","    const connection=activeConnection();\n    if(!opts.cfg && connection.source==='host') return hostBodyCompletion(globalThis.SillyTavern?.getContext?.()||globalThis.Luker?.getContext?.(),messages,opts.signal);\n    const cfg = opts.cfg || nativeBodyConfig(currentApi() || {},connection);")
  inject("scripts/api.js","export async function callOpenAICompatible(settings, payload, systemPrompt = DEFAULT_SYSTEM_PROMPT, options = {}) {","export async function callOpenAICompatible(settings, payload, systemPrompt = DEFAULT_SYSTEM_PROMPT, options = {}) {\n  settings=bfTrackerConfig(settings,bfConnection());")
  # Expose focused native services, without routing ordinary features through original screens.
  inject("biotracker-entry.js","async function unregisterCharacter(ctx, name) {","globalThis.__biofusion_unregister__ = async name => unregisterCharacter(getContextSafe(),name);\nglobalThis.__biofusion_refresh_tracker__ = () => { const c=getContextSafe(); if(c){renderStatusPanel(c);updateMainFlowPrompt(c);} };\nasync function unregisterCharacter(ctx, name) {")
  # Allow explicitly consented HTTP endpoints in the unified independent connection only.
  prepend('scripts/api.js',"import {permittedHttpBase as bfPermittedHttpBase} from '../connections.mjs';")
  inject("scripts/api.js","export function assertSafeDirectApiBase(apiBase) {","export function assertSafeDirectApiBase(apiBase, settings = null) {")
  inject("scripts/api.js","if (!isLocalNetworkHost(host)) {","if (!isLocalNetworkHost(host) && !bfPermittedHttpBase(raw,settings)) {")
  inject("scripts/api.js","    assertSafeDirectApiBase(apiBase);","    assertSafeDirectApiBase(apiBase,settings);")
  inject("src/api.js","const arr = Array.isArray(data?.data) ? data.data : (Array.isArray(data) ? data : []);","const arr = Array.isArray(data?.data) ? data.data : (Array.isArray(data?.models) ? data.models : (Array.isArray(data) ? data : []));")
  inject('scripts/api.js',"  const url = `${apiBase}/models`;\n  assertSafeDirectApiBase(apiBase);","  const url = `${apiBase}/models`;\n  assertSafeDirectApiBase(apiBase,settings);")
  # No illustration UI or illustration assets in BioFusion. Keep native schema for old saves.
  inject("src/settings.js","export function stagesOn() { return stagesCfg().on !== false; }","export function stagesOn() { return false; }")
  inject("src/settings.js","export function stageTextOnly() { return stagesCfg().textOnly === true; }","export function stageTextOnly() { return true; }")
  inject("src/stages.js","function resolveStageImage(mode, playerKey, builtinFile) {","function resolveStageImage(mode, playerKey, builtinFile) { return ''; }\nfunction legacyResolveStageImage(mode, playerKey, builtinFile) {")
  inject("biotracker-entry.js","function renderBellyCloseupSection(viewModel) {","function renderBellyCloseupSection(viewModel) { return ''; }\nfunction legacyRenderBellyCloseupSection(viewModel) {")
  # Sequential orchestration. Native automatic entry stays single; explicit second pass uses a scoped gate.
  prepend('bodycord-entry.js',"import {activeConnection as bfConnection, nativeBodyConfig as bfBodyConfig} from './connections.mjs';")
  inject("bodycord-entry.js","async function doJudge(reason = '') {\n    if (!bfPermit('bodycord')) return;","async function doJudge(reason = '') {\n    const ticket=globalThis.__biofusion_ticket__?.();\n    const result=await doJudgeNative(reason);\n    if(reason!=='BioFusion coordinated'&&reason!=='BioFusion manual')await globalThis.__biofusion_after_primary__?.('bodycord',result,ticket);\n    return result;\n}\nasync function doJudgeNative(reason = '') {\n    if (!bfPermit('bodycord',reason==='BioFusion coordinated'?'manual':'auto')) return {skipped:true,reason:'biofusion_gate'};")
  inject("bodycord-entry.js","    const apiCfg = currentApi();\n    if (s.api.mode !== 'st'","    const connection=bfConnection();const apiCfg=bfBodyConfig(currentApi()||{},connection);\n    if (connection.source!=='host' && (connection.source==='independent'||s.api.mode !== 'st')")
  inject("bodycord-entry.js","        }\n    } catch (e) {\n        console.error('[Bodycord] 推演异常', e);","        }\n        return r;\n    } catch (e) {\n        console.error('[Bodycord] 推演异常', e);\n        return {ok:false,error:String(e?.message||e)};")
  inject("bodycord-entry.js","globalThis.__biofusion_body_run__ = async () => {\n    if (!settings().enabled) return {ok:false,error:'周期追踪未启用'};\n    return await doJudge('BioFusion manual');\n};","globalThis.__biofusion_body_run__ = async (auto=false) => {\n    if (!settings().enabled) return {skipped:true,reason:'周期追踪未启用'};\n    if(auto&&(!settings().autoUpdate||isCardExcluded()))return {skipped:true,reason:'周期自动追踪已关闭或角色卡已排除'};\n    return await doJudge('BioFusion coordinated');\n};")
  inject("scripts/tracker.js","  return bfRun('biotracker',()=>runTrackerNative(ctx,deps,reason),blocked);","  const ticket=globalThis.__biofusion_ticket__?.();\n  const result=await bfRun('biotracker',()=>runTrackerNative(ctx,deps,reason),blocked);\n  if(reason==='poll')await globalThis.__biofusion_after_primary__?.('biotracker',result,ticket);\n  return result;")
  inject("biotracker-entry.js","globalThis.__biofusion_tracker_run__ = async () => {\n    const c=getContextSafe(); if(!c || !getSettings(c).enabled) return {skipped:true,reason:'健康追踪未启用'};\n    return await runTracker(c,trackerDeps,'manual');\n};","globalThis.__biofusion_tracker_run__ = async (auto=false) => {\n    const c=getContextSafe(); if(!c || !getSettings(c).enabled) return {skipped:true,reason:'健康追踪未启用'};\n    if(auto&&getSettings(c).autoTrackEnabled===false)return {skipped:true,reason:'健康自动追踪已关闭'};\n    return await runTracker(c,trackerDeps,'manual');\n};")
  inject("biotracker-entry.js","const requestedView = view === 'time-lapse' ? 'story-calendar' : view;","const requestedView = view === 'race-encyclopedia' ? 'home' : (view === 'time-lapse' ? 'story-calendar' : view);")
  inject('src/judge.js',"    return { ok: true, updated, missed: misses.map(t => displayName(t)), usage: r.usage || null, log };","    return { ok: true, updated, missed: misses.map(t => displayName(t)), usage: r.usage || null, log, clockUnsafe: parseTimeJump(json?.time_jump).dir !== 'none' || (timeJumpSkipsBodyManual() && timeJumpSkipsBody()) };")
  (stage/'package.json').write_text(json.dumps({'name':'biofusion','version':'0.8.0','private':True,'type':'module'},indent=2))
  (stage/'fusion-build.json').write_text(json.dumps({'version':'0.8.0','upstream':{k:v[1] for k,v in SOURCES.items()},'artIncluded':False,'mode':'feature-first workbench with native service adapters','sharedState':'registered identity projection, independent native state'},indent=2))
  for f in sorted(stage.rglob('*')):
   if f.suffix in ('.js','.mjs'):run('node','--check',str(f))
  stage.rename(out)
 print('Assembled:',out)
if __name__=='__main__':main()
