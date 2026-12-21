// Use the host's delegated inline-drawer handler and theme, not a separate custom card.
export function mountExtensionDrawer(doc,host,onOpen){
 const existing=doc.getElementById('bf-root');
 if(existing)return existing;
 const make=(tag,cls,text)=>{const node=doc.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node};
 const root=make('div','inline-drawer');root.id='bf-root';
 const header=make('div','inline-drawer-toggle inline-drawer-header');
 header.tabIndex=0;header.setAttribute('role','button');header.setAttribute('aria-expanded','false');header.setAttribute('aria-controls','bf-drawer-content');
 const icon=make('div','inline-drawer-icon fa-solid fa-circle-chevron-down down');icon.setAttribute('aria-hidden','true');
 header.append(make('b',null,'BioFusion · 生理状态'),icon);
 const content=make('div','inline-drawer-content');content.id='bf-drawer-content';content.style.display='none';
 const action=make('input','menu_button bf-drawer-open');action.type='button';action.value='打开面板';action.addEventListener('click',onOpen);
 const version=make('small','bf-drawer-version','v0.9.10');content.append(action,version);
 header.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();header.click()}});
 // The host toggles classes in its delegated click listener. Read after that event completes.
 header.addEventListener('click',()=>queueMicrotask(()=>header.setAttribute('aria-expanded',String(icon.classList.contains('up')))));
 root.append(header,content);host.append(root);return root;
}
