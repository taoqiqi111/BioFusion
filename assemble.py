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
  # Detailed textual health projection; reuse native calculated values instead of inventing fields.
  prepend('biotracker-entry.js',"import {field as bfDetailField,group as bfDetailGroup,describeRows as bfDescribeRows,known as bfKnown,formatValue as bfFormatValue,progressRow as bfProgressRow,fetalRows as bfFetalRows} from './detail-model.mjs';")
  prepend('scripts/tracker.js',"import {DETAIL_GUIDES as bfDetailGuides} from '../detail-model.mjs';")
  prepend('scripts/descriptions.js',"import {canonicalFields as bfCanonicalFields} from '../detail-model.mjs';")
  inject("biotracker-entry.js","function openModal(ctx) {","globalThis.__biofusion_text_profile__ = (profile,minutesPassed) => {\n const p=profile||{},base=p.base||{},preg=p.pregnant||{},met=p.metabolism||{},des=p.descriptions||{};\n const field=bfDetailField,group=bfDetailGroup,desc=bfDescribeRows;\n const out={health:[],cycle:[]};\n const healthCap=VITALITY_CAPS[Math.max(1,Math.min(7,Math.round(Number(base.vitalityLevel)||4)))];\n const stressCap=PSY_STRESS_CAPS[Math.max(1,Math.min(7,Math.round(Number(base.psyStressLevel)||4)))];\n const score=(value,cap)=>bfKnown(value)?bfFormatValue(value)+(bfKnown(cap)?' / '+cap:''):null;\n out.health.push(group('身体健康',[field('年龄',base.age),field('活力',score(base.vitality,healthCap)),field('活力等级',base.vitalityLevel),field('是否在场',base.isHere),field('当前生理阶段',base.stage),field('自理能力',SELF_CARE_LEVELS[getSelfCareLevel(p)]?.label),field('现有症状',listActiveSymptomBadges(p).map(x=>typeof x==='string'?x:x?.label).filter(Boolean).join('、')||null)]));\n const psy=getPsychologyView(p);\n const axes=(psy?.items||[]).filter(x=>['信心','接受','展现','掌控','自主'].includes(x.label)&&bfKnown(x.value));\n out.health.push(group('心理状态',[field('心理压力',score(base.psyStress,stressCap)),field('压力等级',base.psyStressLevel),...axes.map(x=>field(x.label,x.value,x.prompt||'')),...desc(des.normalDescription,minutesPassed).filter(x=>/心理|情绪|表情|认知|想法/.test(x.label))]));\n const summary=getMetabolismSummary(met,p.immune,base.derivedType,preg.blockage,preg.acceleration,preg.expansion);\n const needRows=summary&&typeof summary==='object'?getMetabolismNeedItems(summary).filter(x=>x.key!=='flux'&&bfKnown(met[x.key])).map(x=>field(x.label,score(x.value,x.cap),[x.level,x.poolText,x.blocked?'存在阻塞':'',x.accelerated?'累积加快':'',x.expanded?'容量扩展':''].filter(Boolean).join(' · '))):[field('代谢状态',summary)];\n const held=buildHoldingView(p);\n out.health.push(group('日常生理需求',[...needRows,field('暂缓的需求',held.needs.filter(x=>x.held).map(x=>x.label).join('、')||'无暂缓记录',held.reason),...desc(des.normalDescription,minutesPassed).filter(x=>/需求|饮食|睡眠|休养|照料|清洁/.test(x.label))]));\n const general=desc(des.normalDescription,minutesPassed).filter(x=>!/私处|后庭|性器|性交|性欲|胸部/.test(x.label));\n out.health.push(group('完整文字记录',general));\n const cognition=Array.isArray(p.cognitionRecords)?p.cognitionRecords:[];\n out.health.push(group('认知与情绪变化记录',[...(describeCognitionSummary(p.cognitionSummary)?[field('更早记录',describeCognitionSummary(p.cognitionSummary))]:[]),...cognition.slice().reverse().map(x=>field(String(x.time||'时间未记录'),x.content,x.method||''))]));\n out.cycle.push(group('健康引擎周期进度',[field('当前阶段',base.stage),field('本阶段已过天数',base.days),bfProgressRow('阶段进度',bfKnown(base.days)&&bfKnown(base.stage)?getStageProgress(p):null),field('周期长度比例',p.bio?.menstrualLengthRatio),field('本轮周期系数',base.cycleLengthFactor),field('恢复期天数',p.bio?.recoveryDays),...general.filter(x=>/周期|经期/.test(x.label))]));\n const visible=(Array.isArray(preg.fetuses)?preg.fetuses:[]).filter(isFetusKnownToCharacter);\n const active=visible.length>0||/孕|产程|产兆|产后/.test(String(base.stage||''));\n out.cycle.push(group('孕期与母体状态',[field('孕期状态',base.stage),field('实际孕期天数',active?preg.pregnantDays:null),field('有效发育天数',active?preg.effectivePregnantDays:null),field('已知胎儿数量',active?visible.length:null),field('护理状态',active&&preg.prenatalCare?PRENATAL_CARE_LEVELS[getPrenatalCareKey(preg)]?.label:null),field('母体活力',score(base.vitality,healthCap)),field('母体心理压力',score(base.psyStress,stressCap)),field('产程阶段',preg.laborPhase),field('产程小时',/产程|产兆/.test(String(base.stage||''))?preg.laborHours:null),field('宫缩相关压力',active?base.uterinePressure:null)]));\n if(active){\n  for(const [i,fetus] of visible.entries()){\n   const organ=describeOrganForTracker(preg,fetus,id=>visible.findIndex(x=>x.embryoId===id)+1,x=>getFetusGrowthShape(p,x));\n   const rows=bfFetalRows(fetus,preg.effectivePregnantDays,{healthLabel:bfKnown(fetus.health)?getFetalHealthTier(fetus)?.label:'',sizeLabel:bfKnown(fetus.weight)?getFetalSizeTier(fetus.weight).label||'适中':'',growthLabel:bfKnown(fetus.weight)&&bfKnown(fetus.weightAtConception)?getFetalGrowthLag(fetus).label||'未标记偏缓':'',supplyLabel:describeFetusSupply(p,fetus),position:describeFetalPosition(preg,fetus)});\n   if(organ?.visible)rows.push(field('供养器官',organ.label,[organ.spot,organ.sharing,...(organ.tags||[])].filter(Boolean).join(' · ')));\n   out.cycle.push(group('胎儿 '+(i+1)+' · 发育档案',rows));\n  }\n  const round=getFluidRoundSummary(p);\n  out.cycle.push(group('孕液与护理变化',[field('本轮液体流出量',round?.gush?.totalMl==null?null:round.gush.totalMl+' mL'),field('本轮持续流出量',round?.leak?.totalMl==null?null:round.leak.totalMl+' mL'),field('本轮液体调整量',round?.adjust?.totalMl==null?null:round.adjust.totalMl+' mL'),field('见红记录',round?.bloodyShow),field('护理说明',desc(des.pregnantDescription,minutesPassed).find(x=>/护理/.test(x.label))?.value)]));\n  out.cycle.push(group('孕期完整文字记录',desc(des.pregnantDescription,minutesPassed)));\n  const timeline=buildFetalEventTimelineView(preg);\n  out.cycle.push(group('母胎变化与发育事件',[...(timeline.earlier?[field('更早记录',timeline.earlier)]:[]),...timeline.events.slice().reverse().map(x=>field([x.time,x.label,x.target].filter(Boolean).join(' · '),x.content,[x.effectText,x.counted===false?'未计入数值':''].filter(Boolean).join(' · ')))]));\n }\n return out;\n};\nfunction openModal(ctx) {")
  inject("scripts/tracker.js","buildTrackerSystemPrompt(settings.systemPrompt || DEFAULT_SYSTEM_PROMPT, settings.registryDescriptionGuides || null, payload)","buildTrackerSystemPrompt(settings.systemPrompt || DEFAULT_SYSTEM_PROMPT, {...(settings.registryDescriptionGuides||{}),...bfDetailGuides}, payload)")
  inject("scripts/descriptions.js","    if (!entry) {\n      if (!result.unknown.includes(name)) result.unknown.push(name);","    if (!entry) {\n      if (bfCanonicalFields.has(name) && value && list.length<100) {const next={name,value,updatedAt:now};list.push(next);byName.set(name,next);result.updated.push(name);continue;}\n      if (!result.unknown.includes(name)) result.unknown.push(name);")
  inject("scripts/prompts/rules.js","- 不要新增角色原本没有的描述字段；只能更新 existing_state 中该角色该 descriptions 已存在的字段名。唯一例外：当本提示词包含 [pregnantDescription 初始化] 段时，可为其中点名角色的空 pregnantDescription 建立规范内的首批字段。","- 通常只更新 existing_state 中已有的描述字段；允许按 BioFusion 健康描述规范补充下列字段：normalDescription 的身体健康、心理状态、日常需求、周期状态、行动与休养、乳房健康、乳头与乳晕健康、阴蒂健康、外阴健康、阴道健康、宫颈健康、子宫健康、肛门与直肠健康、周期当下体感、周期情绪与表现、周期卫生与护理、周期照料需求；pregnantDescription 的母体状态、母体心理、胎儿发育、供养与羊水、护理与风险、母胎变化、妊娠认知、孕期当下征兆、泌乳与乳房护理、腹中体感与发育观察、孕龄与检查依据、胎儿生物测量、羊水检查、胎盘与脐带检查、母体产科检查、产检计划与结果、母体心情与持续因素、胎动感知与母体想法、分娩与产后观察。仅在妊娠相关阶段写孕期描述。旧字段保留；其他未定义字段不新增。")
  inject("scripts/prompts/rules.js","    '- 不要为了简短而漏掉确实受影响的字段；因上下文不足而没把握的字段不要编造，留给下次。',","    '- 不要为了简短而漏掉确实受影响的字段；因上下文不足而没把握的字段不要编造，留给下次。',\n    '- BioFusion：逐一检查已注册角色的身体健康、心理状态、日常需求、周期状态、行动与休养，以及生殖与相关器官的客观健康记录；仅记录有依据的疼痛、不适、异常变化及恢复情况，不编造检查结果；补查周期当下体感、周期情绪与表现、周期卫生与护理、周期照料需求，仅记录真实剧情依据；妊娠相关阶段再检查母体状态、母体心理、胎儿发育、供养与羊水、护理与风险、母胎变化，以及妊娠认知、孕期当下征兆、泌乳与乳房护理、腹中体感与发育观察。结合 Pregnancy 产科知识规范逐项检查孕龄来源、胎儿生物测量、羊水检查、胎盘与脐带检查、母体产科检查、产检计划与结果、母体心情与持续因素、胎动感知与母体想法、分娩与产后观察。只记录明确归属且有剧情依据的产检与健康事实，区分测量值和参考模型；无结果不判正常，不按孕周虚构胎心、胎位或胎盘成熟度；多胎各自归属，不用母体情绪直接改变胎儿数值，不重复推进。已明确变化的字段用 bsSetDescription 更新；每次健康追踪必须检查所有已注册人物的八项器官健康字段，包括未出场人物的已有档案；有明确设定或既有健康记录时确认存在情况，已明确不存在写「已确认不存在」，已确认存在写「已确认存在；」并附当前已知健康状态，无明确检查结果写「健康状态待评估」，存在情况未知写「存在情况待确认；健康状态待评估」。首次遗漏或存在情况改变时必须通过 bsSetDescription 补齐，保留已有事实，无新依据不重复编造或覆盖已有记录；无依据不伪造，不把推测当事实，不重复结算时间或数值。描述聚焦健康与剧情记录，使用非色情、客观措辞。',")
  # Initialize required clinical record fields at native load and successful write boundaries.
  prepend('scripts/state.js',"import {ensureOrganRecords as bfEnsureOrgans} from '../sensory-profile.mjs';")
  prepend('scripts/registry.js',"import {ensureOrganRecords as bfEnsureOrgans} from '../sensory-profile.mjs';")
  prepend('scripts/tracker.js',"import {ensureOrganRecords as bfEnsureOrgans} from '../sensory-profile.mjs';")
  inject("scripts/state.js","  if (migrateChatStateSchema(chatState)) shouldSave = true;","  if (migrateChatStateSchema(chatState)) shouldSave = true;\n  if (bfEnsureOrgans(chatState)) shouldSave = true;")
  inject("scripts/registry.js","    if (bundleOutput) character = applyRegistryBundle(chatState, targetName, bundleOutput, workingSkills, bundleReport);\n    recordChatStateSnapshot(ctx, chatState, { reason: 'registry' });","    if (bundleOutput) character = applyRegistryBundle(chatState, targetName, bundleOutput, workingSkills, bundleReport);\n    bfEnsureOrgans(chatState);\n    recordChatStateSnapshot(ctx, chatState, { reason: 'registry' });")
  inject("scripts/tracker.js","  const trackedFloor = getHostChat(ctx)[messageIndex];\n  const trackedSnapshot = recordChatStateSnapshot(ctx, chatState, {","  bfEnsureOrgans(chatState);\n  const trackedFloor = getHostChat(ctx)[messageIndex];\n  const trackedSnapshot = recordChatStateSnapshot(ctx, chatState, {")
  # Pregnancy knowledge: read-only reference projection using the same visible fetal roster as native UI.
  prepend('biotracker-entry.js',"import {obstetricReference as bfObstetricReference,obObservationGroups as bfObObservationGroups,isObField as bfIsObField} from './obstetric-knowledge.mjs';")
  inject('biotracker-entry.js',"  out.cycle.push(group('孕期完整文字记录',desc(des.pregnantDescription,minutesPassed)));","  out.cycle.push(group('孕期完整文字记录',desc(des.pregnantDescription,minutesPassed).filter(x=>!bfIsObField(x.label))));\n  if(visible.length>0 && !/产后/.test(String(base.stage||''))){const all=Array.isArray(preg.fetuses)?preg.fetuses:[];out.cycle.push(...bfObstetricReference({days:preg.pregnantDays,confirmed:true,singleton:visible.length===1&&all.length===1}));}\n  if(visible.length>0||/产后|产程|产兆/.test(String(base.stage||'')))out.cycle.push(...bfObObservationGroups(desc(des.pregnantDescription,minutesPassed)));")
  # Record explicit examination facts in the native character snapshot, not simulation values.
  prepend('scripts/tracker.js',"import {recordExamFloor as bfRecordExamFloor} from '../exam-records.mjs';")
  inject("scripts/tracker.js","    recordChatStateSnapshot(ctx, chatState, { messageCount: messageIndex + 1, reason: 'skip' });","    bfRecordExamFloor(chatState,message,messageIndex);\n    recordChatStateSnapshot(ctx, chatState, { messageCount: messageIndex + 1, reason: 'skip' });")
  inject("scripts/tracker.js","  const trackedFloor = getHostChat(ctx)[messageIndex];\n  const trackedSnapshot = recordChatStateSnapshot(ctx, chatState, {","  const trackedFloor = getHostChat(ctx)[messageIndex];\n  const examAdded=bfRecordExamFloor(chatState,trackedFloor,messageIndex);\n  if(examAdded)console.info('[BioFusion] 本轮已记录 '+examAdded+' 项明确产检结果');\n  const trackedSnapshot = recordChatStateSnapshot(ctx, chatState, {")
  # Rebrand native notification/log prefixes only in bundled engine JS; keep IDs, storage and callbacks unchanged.
  for notice_source in [stage/'biotracker-entry.js',stage/'bodycord-entry.js',*sorted((stage/'scripts').rglob('*.js')),*sorted((stage/'src').rglob('*.js'))]:
   content=notice_source.read_text(encoding='utf-8')
   branded=content.replace('[BS BioTracker]','[BioFusion]').replace('[Bodycord]','[BioFusion]')
   if notice_source==stage/'src/ui.js':branded=branded.replace('重新勾选 Bodycord，然后刷新页面','重新勾选 BioFusion，然后刷新页面')
   if branded!=content:notice_source.write_text(branded,encoding='utf-8')
  (stage/'package.json').write_text(json.dumps({'name':'biofusion','version':'0.9.1','private':True,'type':'module'},indent=2))
  (stage/'fusion-build.json').write_text(json.dumps({'version':'0.9.1','upstream':{k:v[1] for k,v in SOURCES.items()},'artIncluded':False,'mode':'feature-first workbench with native service adapters','sharedState':'registered identity projection, independent native state'},indent=2))
  for f in sorted(stage.rglob('*')):
   if f.suffix in ('.js','.mjs'):run('node','--check',str(f))
  stage.rename(out)
 print('Assembled:',out)
if __name__=='__main__':main()
