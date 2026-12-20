import test from 'node:test';
import assert from 'node:assert/strict';
import {readOverview,normalizeMode,disabled,legacyRunning,saveMode} from '../extension/core.mjs';
test('unknown mode defaults off',()=>assert.equal(normalizeMode('both'),'off'));
test('disabled exact directory',()=>{assert.equal(disabled({disabledExtensions:['third-party/BioFusion']},'BioFusion'),true);assert.equal(disabled({disabledExtensions:['otherBioFusion']},'BioFusion'),false)});
test('legacy guard',()=>assert.equal(legacyRunning({__bodycord:{}}),true));
test('save rollback',async()=>{const c={extensionSettings:{biofusion_v010:{mode:'off'}},saveSettingsDebounced:()=>{throw Error('fail')}};await assert.rejects(saveMode(c,'bodycord'));assert.equal(c.extensionSettings.biofusion_v010.mode,'off')});
test('same name retains separate records and no mutation',()=>{const c={chatId:'x',name1:'甲',chatMetadata:{bodycord_state:{targets:{a:{name:'{{user}}'},b:{name:'甲'}}}},extensionSettings:{bs_biotracker:{chatStates:{x:{characters:{甲:{name:'甲',initialized:true}},minutesPassed:7},y:{characters:{乙:{}}}}}}};const before=JSON.stringify(c);const v=readOverview(c);assert.equal(v.rows.length,1);assert.deepEqual(v.rows[0].bodycord,[]);assert.deepEqual(v.rows[0].biotracker,['甲']);assert.equal(v.time.biotracker,7);assert.equal(JSON.stringify(c),before)});
test('no key never leaks stale chat',()=>assert.deepEqual(readOverview({chatMetadata:{bodycord_state:{targets:{a:{name:'甲'}}}}}).rows,[]));
test('missing source marked unavailable',()=>assert.deepEqual(readOverview({chatId:'x'}).sources,{bodycord:false,biotracker:false}));
test('unregistered prototype names hidden',()=>{const c={chatId:'x',chatMetadata:{bodycord_state:{targets:{a:{name:'__proto__'}}}}};assert.deepEqual(readOverview(c).rows,[])});

import {planFor,allowed,withEngine} from '../extension/gate.mjs';
import {changeLink,linksFor,sourceRecords,validateApi} from '../extension/core.mjs';
test('fusion loads both with single authority',()=>{let r={plan:planFor('fusion','bodycord')};assert.deepEqual(r.plan.engines,['bodycord','biotracker']);assert.equal(allowed(r,'bodycord'),true);assert.equal(allowed(r,'biotracker'),false);assert.equal(allowed(r,'biotracker','manual'),false);r.allowSecondaryManual=true;assert.equal(allowed(r,'biotracker','manual'),true);r.stop=true;assert.equal(allowed(r,'bodycord'),false)});
test('unknown and absent plans fail closed',()=>{assert.equal(allowed(null,'bodycord'),false);assert.equal(allowed({plan:planFor('invalid')},'bodycord'),false)});
test('cross-engine lease, release after exception',async()=>{const r={};let done;const running=withEngine(r,'bodycord',()=>new Promise(x=>{done=x}),()=>null);assert.equal(await withEngine(r,'biotracker',()=>1,()=>0),0);done(2);assert.equal(await running,2);await assert.rejects(withEngine(r,'biotracker',async()=>{throw Error('x')},()=>0));assert.equal(r.lease,null)});
const mockLink=()=>({chatId:'x',chatMetadata:{bodycord_state:{targets:{a:{name:'甲',profile:{phase:'状态'}},b:{name:'乙'}}}},extensionSettings:{bs_biotracker:{chatStates:{x:{characters:{c:{name:'丙',initialized:true,profile:{base:{stage:'阶段',vitality:0}}}}}}}},saveMetadata:async()=>{}});
test('explicit cross-name link, no native data change',async()=>{const c=mockLink();const before=JSON.stringify(c.chatMetadata.bodycord_state);await changeLink(c,'a','c');assert.deepEqual(linksFor(c),[{chat:'x',b:'a',s:'c'}]);assert.equal(JSON.stringify(c.chatMetadata.bodycord_state),before);assert.equal(sourceRecords(c).biotracker[0].vitality,0);await assert.rejects(changeLink(c,'b','c'));await changeLink(c,'a','c',true);assert.deepEqual(linksFor(c),[])});
test('failed link save restores metadata',async()=>{const c=mockLink();c.saveMetadata=()=>{throw Error('fail')};await assert.rejects(changeLink(c,'a','c'));assert.equal(c.chatMetadata.biofusion_links_v1,undefined)});
test('API endpoint sanitization',()=>{assert.equal(validateApi('https://example.org/v1/chat/completions','m','k').base,'https://example.org/v1');assert.throws(()=>validateApi('http://example.org/v1','m','k'));assert.throws(()=>validateApi('https://user:password@example.org','m','k'));});

import {resolvePage,snapBall,combinedRoles,GROUPS} from '../extension/navigation.mjs';
test('feature pages resolve to mounted content slots',()=>{assert.equal(resolvePage('wardrobe').slot,'biotracker');assert.deepEqual(resolvePage('body-archive'),{id:'body-archive',slot:'bodycord',view:'settings',sub:'archive'});assert.equal(resolvePage('bogus').id,'overview');const ids=GROUPS.flatMap(g=>g.items.map(x=>x[0]));assert.equal(new Set(ids).size,ids.length)});
test('floating ball clamps position and snaps to nearest edge',()=>{assert.deepEqual(snapBall(0,-30,400,800),{edge:'left',y:0});assert.deepEqual(snapBall(350,9999,400,800),{edge:'right',y:1})});
test('overview combines only explicit valid identities',()=>{const rows={bodycord:[{id:'a',name:'甲'},{id:'b',name:'乙'}],biotracker:[{id:'c',name:'甲'},{id:'d',name:'乙'}]};assert.equal(combinedRoles(rows,[]).length,4);const joined=combinedRoles(rows,[{b:'a',s:'c'},{b:'missing',s:'d'},{b:'a',s:'d'}]);assert.equal(joined.length,3);assert.equal(joined[0].body.id,'a');assert.equal(joined[0].tracker.id,'c')});

import {registeredEntries,registeredPairs} from '../extension/registry.mjs';
import {effectiveLinks} from '../extension/core.mjs';
const registryFixture=()=>({chatId:'x',name1:'本人',chatMetadata:{bodycord_state:{targets:{a:{name:'甲'},b:{name:'路人'},user:{name:'{{user}}'},l:{name:'乙',light:true}}}},extensionSettings:{bs_biotracker:{chatStates:{x:{characters:{甲:{initialized:true,name:'甲'},路人:{initialized:false,name:'路人'},乙:{initialized:true,name:'乙'}}},y:{characters:{本人:{initialized:true}}}}}}});
test('registered-only overview excludes all observed and uninitialized records',()=>{const c=registryFixture();assert.deepEqual(registeredEntries(c).map(e=>e.id),['甲','乙']);assert.deepEqual([...registeredPairs(c)],[['a','甲']]);assert.equal(combinedRoles(sourceRecords(c),effectiveLinks(c)).length,2);assert.equal(readOverview(c).rows.some(x=>x.name==='路人'||x.name==='本人'),false)});
test('unregistration immediately removes associated cycle role, keeps original archive',()=>{const c=registryFixture();c.extensionSettings.bs_biotracker.chatStates.x.characters.甲.initialized=false;assert.equal(registeredPairs(c).has('a'),false);assert.ok(c.chatMetadata.bodycord_state.targets.a)});
test('no cross-chat registration leak',()=>{const c=registryFixture();c.chatId='missing';assert.equal(registeredEntries(c).length,0);assert.equal(readOverview(c).rows.length,0)});

import {mountExtensionDrawer} from '../extension/drawer.mjs';
function drawerFixture(){
 const nodes=[];
 const doc={createElement(tag){const n={tag,children:[],style:{},attrs:{},events:{},className:'',append(...xs){this.children.push(...xs)},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this.events[k]=fn},click(){this.events.click?.()},classList:{contains(k){return n.className.split(' ').includes(k)}}};nodes.push(n);return n},getElementById(id){return nodes.find(n=>n.id===id)}};
 const host=doc.createElement('div');return {doc,host};
}
test('extension drawer follows native host structure and starts collapsed',()=>{const {doc,host}=drawerFixture();let opened=0;const root=mountExtensionDrawer(doc,host,()=>opened++);assert.equal(root.className,'inline-drawer');const [header,content]=root.children;assert.equal(header.className,'inline-drawer-toggle inline-drawer-header');assert.match(header.children[1].className,/fa-circle-chevron-down down/);assert.equal(content.className,'inline-drawer-content');assert.equal(content.style.display,'none');assert.equal(header.attrs['aria-expanded'],'false');content.children[0].click();assert.equal(opened,1);assert.equal(mountExtensionDrawer(doc,host,()=>{}),root);assert.equal(host.children.length,1)});
test('native drawer keyboard activation delegates to header click',()=>{const {doc,host}=drawerFixture();const [header]=mountExtensionDrawer(doc,host,()=>{}).children;let clicks=0,prevented=0;header.click=()=>clicks++;header.events.keydown({key:'Enter',preventDefault(){prevented++}});header.events.keydown({key:' ',preventDefault(){prevented++}});header.events.keydown({key:'Tab',preventDefault(){prevented++}});assert.equal(clicks,2);assert.equal(prevented,2)});
