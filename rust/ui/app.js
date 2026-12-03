"use strict";
const $=id=>document.getElementById(id);
const post=(cmd,extra={})=>window.ipc.postMessage(JSON.stringify({cmd,...extra}));
const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!==undefined)node.textContent=text;return node;};
const paths={sidebar:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M9 5v14"/>',back:'<path d="m14 5-7 7 7 7"/>',forward:'<path d="m10 5 7 7-7 7"/>',reload:'<path d="M20 9a8 8 0 1 0 .1 6M20 4v5h-5"/>',stop:'<path d="m6 6 12 12M18 6 6 18"/>',more:'<circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="20" cy="12" r="1" fill="currentColor"/>',plus:'<path d="M12 4v16M4 12h16"/>',close:'<path d="m6 6 12 12M18 6 6 18"/>',window:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18"/>',private:'<path d="M4 14c1-3 4-3 8-1 4-2 7-2 8 1-1 5-5 5-8 0-3 5-7 5-8 0Z"/><path d="M7 8h10M9 4h6l2 4H7Z"/>',history:'<path d="M4 4v5h5M4 9a8 8 0 1 1-1 6M12 7v5l3 2"/>',bookmark:'<path d="M6 3h12v18l-6-4-6 4Z"/>',download:'<path d="M12 3v12m-4-4 4 4 4-4M4 15v5h16v-5"/>',key:'<circle cx="8" cy="8" r="5"/><path d="m12 12 8 8m-4-4 3-3"/>',settings:'<path d="M3 7h18M3 17h18"/><circle cx="8" cy="7" r="3"/><circle cx="16" cy="17" r="3"/>',extension:'<path d="M4 8h5V5a3 3 0 0 1 6 0v3h5v5h-3a3 3 0 0 0 0 6h3v2H4Z"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V3H3v13h5"/>',trash:'<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',folder:'<path d="M3 6h7l2 3h9v11H3Z"/>'};
paths.pause='<path d="M8 5v14M16 5v14"/>';paths.play='<path d="m8 4 12 8-12 8Z"/>';paths.reveal='<path d="M3 6h7l2 3h9v11H3Z"/><path d="M13 13h5m-2-2 2 2-2 2"/>';
paths.translate='<path d="M3 5h12M9 3v2M5 5c1 6 5 9 9 10M13 5c-1 5-5 9-10 11M14 21l4-11 4 11M15.5 17h5"/>';paths.pageTools='<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M8 8v8M5 12h6M15 9h3M15 15h3"/>';paths.share='<path d="M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3"/>';paths.camera='<path d="M3 7h4l2-3h6l2 3h4v14H3Z"/><circle cx="12" cy="13" r="4"/>';
Object.assign(paths,{location:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',camera:'<rect x="3" y="6" width="18" height="15" rx="3"/><path d="M8 6V3h8v3"/><circle cx="12" cy="13" r="4"/>',microphone:'<rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8"/>',speaker:'<path d="m11 4-6 5H2v6h3l6 5ZM15 8a6 6 0 0 1 0 8M18 5a10 10 0 0 1 0 14"/>',bell:'<path d="M4 17h16l-2-3V9a6 6 0 0 0-12 0v5ZM9 21h6"/>',play:'<circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/>',vr:'<rect x="2" y="7" width="20" height="12" rx="4"/><circle cx="8" cy="13" r="2"/><circle cx="16" cy="13" r="2"/>'});
function icon(name){const span=el('span');span.innerHTML=`<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name]||paths.window}</svg>`;return span.firstChild;}
function button(label,handler,cls='soft-button',iconName){const b=el('button',cls,iconName?undefined:label);b.type='button';b.setAttribute('aria-label',label);if(iconName){b.append(icon(iconName));if(cls==='back-browser')b.append(document.createTextNode(label));}b.addEventListener('click',handler);return b;}
document.querySelectorAll('[data-icon]').forEach(n=>n.append(icon(n.dataset.icon)));
document.querySelectorAll('[data-cmd]').forEach(n=>n.addEventListener('click',()=>post(n.dataset.cmd)));
let state,renderedView,tabStructureSignature='',listSignature='',settingsUiSignature='';
function contextAnchor(event,node){const r=node.getBoundingClientRect();return {x:event?.clientX??r.left,y:event?.clientY??r.bottom};}
function tabIcon(t){if(/^data:image\/png;base64,/.test(t.favicon||'')){const img=el('img','tab-favicon');img.src=t.favicon;img.alt='';img.addEventListener('error',()=>img.replaceWith(icon('window')),{once:true});return img;}return icon(t.url==='slim://newtab'?'plus':'window');}
const sections=[['general','Основные'],['appearance','Внешний вид'],['layout','Боковая панель и вкладки'],['search','Поисковая система'],['privacy','Приватность и ресурсы'],['passwords','Пароли и автозаполнение'],['downloads','Загрузки'],['network','Сеть'],['languages','Языки'],['permissions','Разрешения и данные'],['extensions','Расширения и темы']];
const popup=!!window.__popup;if(popup)document.body.classList.add('popup');
let themeSignature='';function theme(s){const range=$('glass-transparency'),transparency=range&&document.activeElement===range?Number(range.value):s.GlassTransparency,signature=JSON.stringify([s.DarkMode,s.Glass,transparency]);if(signature===themeSignature)return;themeSignature=signature;document.documentElement.classList.toggle('dark',s.DarkMode);document.documentElement.style.setProperty('--alpha',s.Glass?String(.96-transparency*.008):'1');document.documentElement.style.setProperty('--field-alpha',s.Glass?'.5':'1');}
function applySidebarWidth(width){
    state.pageLeft=width;document.documentElement.style.setProperty('--sidebar-width',`${width}px`);
    const handle=$('sidebar-resizer'),compact=state.settings.BrowserLayout==='compact',unified=state.settings.BrowserLayout==='unified';
    handle.style.left=`${width-7}px`;handle.setAttribute('aria-valuenow',String(width));handle.setAttribute('aria-valuemin',compact?'64':unified?'240':'180');handle.setAttribute('aria-valuemax',String(Math.max(compact?64:unified?240:180,Math.min(compact?160:480,innerWidth-440))));
    $('workspace').style.left=state.view?'0':`${width}px`;
}
function transparencySettings(root){
    const card=settingsCard(root,tr('Прозрачность интерфейса'),tr('Полупрозрачный материал для панелей браузера. Содержимое сайтов сохраняет свой фон.'));toggle(card,tr('Прозрачные панели'),'Glass');
    const label=el('label','slider-label',tr('Прозрачность'));label.htmlFor='glass-transparency';const output=el('output');output.id='transparency-output';output.htmlFor='glass-transparency';label.append(output);
    const range=el('input');range.type='range';range.id='glass-transparency';range.dataset.setting='GlassTransparency';range.min='0';range.max='100';range.step='1';range.value=state.settings.GlassTransparency;range.setAttribute('aria-label',tr('Прозрачность панелей'));
    range.addEventListener('input',()=>{output.value=`${range.value} %`;theme({...state.settings,GlassTransparency:Number(range.value)});});range.addEventListener('change',()=>post('setting',{key:'GlassTransparency',value:Number(range.value)}));card.append(label,range);
    const scale=el('div','range-scale');scale.append(el('span','',tr('Матовый')),el('span','',tr('Прозрачный')));card.append(scale);note(card,tr('При системном уменьшении прозрачности панели становятся непрозрачными.'));
}
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const sidebarScroll=$('sidebar-scroll');
const newTabButton=$('new-tab');
newTabButton.dataset.motionKey='new-tab';
const tabRows=new Map(),folderRows=new Map();
let selectedTab;
let sidebarDrag=null;
function sidebarPositions(){
    const positions=new Map();
    if(reducedMotion.matches)return positions;
    const viewport=sidebarScroll.getBoundingClientRect();
    if(!viewport.height)return positions;
    for(const node of sidebarScroll.querySelectorAll('[data-motion-key]')){
        if(node.closest('[inert]'))continue;
        const rect=node.getBoundingClientRect();
        if(rect.height&&rect.bottom>viewport.top&&rect.top<viewport.bottom)positions.set(node.dataset.motionKey,rect);
    }
    return positions;
}
function animateSidebarChanges(previous){
    if(!previous.size||reducedMotion.matches||sidebarDrag)return;
    const rows=sidebarScroll.querySelectorAll('[data-motion-key]');
    for(const row of rows){
        for(const animation of row.getAnimations()){
            if(animation.id==='sidebar-move')animation.cancel();
        }
    }
    const viewport=sidebarScroll.getBoundingClientRect();
    const changes=[];
    for(const row of rows){
        const old=previous.get(row.dataset.motionKey);
        if(!old||row.closest('[inert]'))continue;
        const rect=row.getBoundingClientRect();
        if(rect.height&&rect.bottom>viewport.top&&rect.top<viewport.bottom)changes.push([row,old,rect]);
    }
    for(const [node,old,rect]of changes){
        const x=old.left-rect.left,y=old.top-rect.top;
        if(Math.abs(x)+Math.abs(y)>.5)node.animate([{transform:`translate(${x}px,${y}px)`},{transform:'none'}],{id:'sidebar-move',duration:220,easing:'cubic-bezier(.22,1,.36,1)'});
    }
}
reducedMotion.addEventListener('change',()=>{if(reducedMotion.matches)document.getAnimations().forEach(a=>a.cancel());});
function clearDropIndicators(){document.querySelectorAll('.drop-target,.drop-before,.drop-after').forEach(n=>n.classList.remove('drop-target','drop-before','drop-after'));}
function endSidebarDrag(){if(!sidebarDrag)return;sidebarDrag=null;clearDropIndicators();document.querySelectorAll('.dragging').forEach(n=>n.classList.remove('dragging'));renderTabs();}
function moveTabBy(id,direction){const tab=state.tabs.find(t=>t.id===id);if(!tab)return;const siblings=state.tabs.filter(t=>t.folder_id===tab.folder_id&&(t.folder_id||t.url!=='slim://newtab')),index=siblings.findIndex(t=>t.id===id);if(index+direction<0||index+direction>=siblings.length)return;post('tab_reorder',{tab:id,folder:tab.folder_id??null,before:direction<0?siblings[index-1].id:siblings[index+2]?.id??null});}
function moveFolderBy(id,direction){const index=state.folders.findIndex(f=>f.id===id);if(index+direction<0||index+direction>=state.folders.length)return;post('folder_reorder',{folder:id,before:direction<0?state.folders[index-1].id:state.folders[index+2]?.id??null});}
function dropBefore(node,y,key){const rect=node.getBoundingClientRect();return y<rect.top+rect.height/2?Number(node.dataset[key]):node.nextElementSibling?.dataset[key]?Number(node.nextElementSibling.dataset[key]):null;}
function updateTabRow({row,select,label,close},tab,previous){
    for(const flag of ['sleeping','loading','pinned','muted']){
        if(tab[flag]!==previous?.[flag])row.classList.toggle(flag,!!tab[flag]);
    }
    if(!previous||!!tab.downloads!==!!previous.downloads)row.classList.toggle('downloading',!!tab.downloads);
    if(!previous)select.prepend(tabIcon(tab));
    else if(tab.favicon!==previous.favicon)select.firstChild.replaceWith(tabIcon(tab));
    const titleChanged=!previous||tab.title!==previous.title;
    if(!titleChanged&&tab.sleeping===previous.sleeping&&tab.pinned===previous.pinned&&tab.muted===previous.muted)return;
    const title=tab.url==='slim://newtab'?tr('Новая вкладка'):tab.title||tr('Новая вкладка');
    if(titleChanged){
        label.textContent=title;
        close.setAttribute('aria-label',tr`Закрыть вкладку: ${title}`);
    }
    select.setAttribute('aria-label',tr`Вкладка: ${title}${tab.sleeping?tr(', выгружена'):''}${tab.pinned?tr(', закреплена'):''}${tab.muted?tr(', звук отключён'):''}`);
}
function updateTabSelection(rebuilt=false){
    if(!rebuilt&&selectedTab===state.active)return;
    const previous=tabRows.get(selectedTab),active=tabRows.get(state.active);
    if(previous&&previous!==active){
        previous.row.classList.remove('active');
        previous.select.setAttribute('aria-selected','false');
    }
    if(active){
        active.row.classList.add('active');
        active.select.setAttribute('aria-selected','true');
    }
    const home=state.tabs.find(t=>!t.folder_id&&t.url==='slim://newtab');
    const homeSelected=!!home&&home.id===state.active;
    newTabButton.classList.toggle('active',homeSelected);
    newTabButton.setAttribute('aria-pressed',String(homeSelected));
    if(selectedTab!==undefined&&selectedTab!==state.active){
        const target=homeSelected?newTabButton:active?.row;
        if(target?.getClientRects().length&&!target.closest('[inert]'))target.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    selectedTab=state.active;
}
function renderTabs(){
    // Native drag owns these nodes until drop; progress snapshots must not detach them.
    if(sidebarDrag||document.documentElement.classList.contains('sidebar-resizing'))return;
    const structure=JSON.stringify([state.tabs.map(t=>[t.id,t.folder_id,t.url==='slim://newtab']),state.folders.map(f=>[f.id,f.name]),state.folderRename]);
    if(structure===tabStructureSignature){
        for(const folder of state.folders){
            const {panel,toggle}=folderRows.get(folder.id);
            if(panel.inert===folder.collapsed)continue;
            panel.inert=folder.collapsed;
            toggle.setAttribute('aria-expanded',String(!folder.collapsed));
        }
        for(const tab of state.tabs){
            const entry=tabRows.get(tab.id);
            if(!entry)continue;
            updateTabRow(entry,tab,entry.tab);
            entry.tab=tab;
        }
        updateTabSelection();
        return;
    }
    tabStructureSignature=structure;
    const positions=sidebarPositions(),focused=document.activeElement,focusKey=focused.closest?.('[data-motion-key]')?.dataset.motionKey,focusClose=focused.classList?.contains('tab-close');
    let inlineToFocus;const draft=document.querySelector('.folder-inline-name')?.value;const root=$('tabs'),folders=$('folders');root.replaceChildren();folders.replaceChildren();
    tabRows.clear();
    folderRows.clear();
    const startDrag=(e,kind,id,node)=>{sidebarDrag={kind,id};e.dataTransfer.setData(kind==='tab'?'application/x-slim-tab':'application/x-slim-folder',String(id));e.dataTransfer.setData('text/plain',String(id));e.dataTransfer.effectAllowed='move';node.classList.add('dragging');};
    const tabRow=t=>{
        const row=el('div','tab');row.dataset.tabId=t.id;row.dataset.motionKey=`tab-${t.id}`;
        const select=button('',()=>{state.active=t.id;updateTabSelection();post('select_tab',{id:t.id});},'tab-select');
        select.setAttribute('role','tab');select.setAttribute('aria-selected','false');
        const label=el('span','tab-label'),close=button('',()=>post('close_tab',{id:t.id}),'tab-close','close');
        select.append(label);
        const entry={row,select,label,close,tab:t};
        updateTabRow(entry,t);
        tabRows.set(t.id,entry);
        row.append(select,close);row.draggable=true;
        row.addEventListener('dragstart',e=>startDrag(e,'tab',t.id,row));row.addEventListener('dragend',endSidebarDrag);
        row.addEventListener('dragover',e=>{if(sidebarDrag?.kind!=='tab')return;e.preventDefault();e.stopPropagation();clearDropIndicators();row.classList.add(e.clientY<row.getBoundingClientRect().top+row.offsetHeight/2?'drop-before':'drop-after');e.dataTransfer.dropEffect='move';});
        row.addEventListener('dragleave',e=>{if(!row.contains(e.relatedTarget))row.classList.remove('drop-before','drop-after');});
        row.addEventListener('drop',e=>{if(sidebarDrag?.kind!=='tab')return;e.preventDefault();e.stopPropagation();const before=dropBefore(row,e.clientY,'tabId');if(before!==sidebarDrag.id)post('tab_reorder',{tab:sidebarDrag.id,before,folder:t.folder_id??null});endSidebarDrag();});
        row.addEventListener('contextmenu',e=>{e.preventDefault();post('tab_menu',{id:t.id,...contextAnchor(e,row)});});
        select.addEventListener('keydown',e=>{if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();moveTabBy(t.id,e.key==='ArrowUp'?-1:1);}else if(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10')){e.preventDefault();post('tab_menu',{id:t.id,...contextAnchor(null,row)});}});return row;
    };
    const dropTarget=(node,folder)=>{
        node.ondragover=e=>{if(sidebarDrag?.kind!=='tab')return;e.preventDefault();e.stopPropagation();clearDropIndicators();node.classList.add('drop-target');e.dataTransfer.dropEffect='move';};
        node.ondragleave=e=>{if(!node.contains(e.relatedTarget))node.classList.remove('drop-target');};
        node.ondrop=e=>{if(sidebarDrag?.kind!=='tab')return;e.preventDefault();e.stopPropagation();post('tab_reorder',{tab:sidebarDrag.id,folder,before:null});endSidebarDrag();};
    };
    const groups=new Map();
    for(const tab of state.tabs){
        if(!groups.has(tab.folder_id))groups.set(tab.folder_id,[]);
        groups.get(tab.folder_id).push(tab);
    }
    for(const folder of state.folders){
        const group=el('section','tab-folder'),header=el('div','folder-header');group.dataset.folderId=folder.id;header.dataset.motionKey=`folder-${folder.id}`;
        const open=button(folder.name,()=>post('folder_toggle',{id:folder.id}),'folder-toggle');open.setAttribute('aria-expanded',String(!folder.collapsed));const chevron=icon('forward');chevron.classList.add('folder-chevron');open.replaceChildren(icon('folder'),el('span','folder-name',folder.name),chevron);
        const more=button(tr`Действия с папкой: ${folder.name}`,()=>post('folder_menu',{id:folder.id,...contextAnchor(null,header)}),'folder-edit','more');header.append(open,more);header.draggable=true;
        header.addEventListener('dragstart',e=>startDrag(e,'folder',folder.id,header));header.addEventListener('dragend',endSidebarDrag);
        header.addEventListener('contextmenu',e=>{e.preventDefault();post('folder_menu',{id:folder.id,...contextAnchor(e,header)});});
        open.addEventListener('keydown',e=>{if(e.altKey&&['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();moveFolderBy(folder.id,e.key==='ArrowUp'?-1:1);}});
        if(state.folderRename===folder.id){const name=el('input','folder-inline-name');name.value=draft??folder.name;name.maxLength=80;name.setAttribute('aria-label',tr('Название папки'));let done=false;const finish=save=>{if(done)return;done=true;if(save&&name.value.trim()&&name.value.trim()!==folder.name)post('folder_rename',{id:folder.id,name:name.value.trim()});else post('folder_edit_inline',{id:null});};name.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.stopPropagation();finish(e.key==='Enter');}});name.addEventListener('blur',()=>finish(true));header.replaceChildren(icon('folder'),name);header.draggable=false;inlineToFocus=name;}
        group.append(header);dropTarget(header,folder.id);
        const tabOver=header.ondragover,tabDrop=header.ondrop;
        header.ondragover=e=>{if(sidebarDrag?.kind!=='folder'){tabOver(e);return;}e.preventDefault();e.stopPropagation();clearDropIndicators();header.classList.add(e.clientY<header.getBoundingClientRect().top+header.offsetHeight/2?'drop-before':'drop-after');e.dataTransfer.dropEffect='move';};
        header.ondrop=e=>{if(sidebarDrag?.kind!=='folder'){tabDrop(e);return;}e.preventDefault();e.stopPropagation();const rect=header.getBoundingClientRect(),before=e.clientY<rect.top+rect.height/2?folder.id:group.nextElementSibling?.dataset.folderId?Number(group.nextElementSibling.dataset.folderId):null;if(before!==sidebarDrag.id)post('folder_reorder',{folder:sidebarDrag.id,before});endSidebarDrag();};
        const children=el('div','folder-tabs');for(const tab of groups.get(folder.id)??[])children.append(tabRow(tab));if(!children.children.length)children.append(el('p','folder-empty',tr('Перетащите сюда вкладку')));dropTarget(children,folder.id);
        const panel=el('div','folder-panel'),clip=el('div','folder-clip');
        panel.inert=folder.collapsed;
        clip.append(children);panel.append(clip);group.append(panel);folders.append(group);
        folderRows.set(folder.id,{panel,toggle:open});
    }
    for(const t of state.tabs.filter(t=>!t.folder_id&&t.url!=='slim://newtab'))root.append(tabRow(t));dropTarget(root,null);
    if(inlineToFocus){inlineToFocus.focus({preventScroll:true});if(draft===undefined)inlineToFocus.select();}
    else if(focusKey)document.querySelector(`[data-motion-key="${focusKey}"]`)?.querySelector(focusClose?'.tab-close':'.tab-select,.folder-toggle')?.focus({preventScroll:true});
    animateSidebarChanges(positions);
    updateTabSelection(true);
}
function renderMainMenu(){const root=$('popup-menu');root.replaceChildren();const add=(label,cmd,ico,shortcut='',extra={})=>{const b=button(label,()=>post(cmd,extra),'menu-item');b.replaceChildren(icon(ico),el('span','label',label),el('span','shortcut',shortcut));root.append(b);};const separator=()=>root.append(el('div','menu-separator'));
add(tr('Новая вкладка'),'new_tab','plus','Ctrl+T');add(tr('Новое окно'),'new_window','window','Ctrl+N');add(tr('Новое пустое окно'),'empty_window','window');add(tr('Новое приватное окно'),'private_window','private','Ctrl+Shift+P');add(state.settings.SidebarVisible?tr('Скрыть боковую панель'):tr('Показать боковую панель'),'toggle_sidebar','sidebar');separator();add(tr('Журнал'),'view','history','',{value:'history'});add(tr('Закладки'),'view','bookmark','',{value:'bookmarks'});add(tr('Добавить страницу в закладки'),'bookmark','bookmark');add(tr('Загрузки'),'downloads','download');add(tr('Пароли'),'view','key','',{value:'passwords'});separator();add(tr('Расширения и темы'),'view','extension','',{value:'extensions'});add(tr('Настройки'),'view','settings','',{value:'appearance'});}
let popupSignature='';
function menuStateKey(){
    const {popupMode:mode,settings:s}=state;
    const active=state.tabs.find(t=>t.id===state.active);
    const target=state.tabs.find(t=>t.id===state.menuTab);
    const extra=mode==='downloads'?[state.transfers,s.DownloadUnits]:mode==='organize'?[]:
        mode==='folder-menu'?[state.folderEdit]:mode==='tab-menu'||mode==='tab-folders'?[state.menuTab,target?.pinned,target?.muted,state.folders.map(f=>[f.id,f.name])]:
        mode==='page'?[state.extensions,state.private,active?.url]:mode==='translate'?[active?.url,s.TranslationLanguage,state.translationLanguages]:[s.SidebarVisible,state.wideMenu];
    return JSON.stringify([mode,state.popupSession,s.Language,extra]);
}
function renderMenu(){const signature=menuStateKey();if(signature===popupSignature)return;popupSignature=signature;document.documentElement.classList.toggle('wide-menu',state.wideMenu&&state.popupMode==='menu');document.documentElement.dataset.popup=state.popupMode;if(state.popupMode==='downloads')renderDownloads();else if(state.popupMode==='organize')renderOrganize();else if(state.popupMode==='folder-menu')renderFolderMenu();else if(state.popupMode==='tab-menu'||state.popupMode==='tab-folders')renderTabMenu();else if(state.popupMode==='page')renderPageActions();else if(state.popupMode==='translate')renderTranslation();else renderMainMenu();}
let popupMotion,presentedPopup;
function renderPopup(){
    renderMenu();
    if(!state.menuOpen||presentedPopup===state.popupSession)return;
    presentedPopup=state.popupSession;
    popupMotion?.cancel();
    popupMotion=undefined;
    if(!reducedMotion.matches){
        popupMotion=$('popup-menu').animate(
            [{opacity:.82},{opacity:1}],
            {duration:160,easing:'cubic-bezier(.22,1,.36,1)'}
        );
        popupMotion.pause();
        popupMotion.currentTime=0;
    }
    post('popup_present',{session:presentedPopup});
}
window.revealPopup=()=>{if(!reducedMotion.matches)popupMotion?.play();};
window.focusPopup=()=>{const root=$('popup-menu');if(state?.popupMode==='organize')root.querySelector('input')?.focus({preventScroll:true});else root.querySelector('button:not(:disabled),select')?.focus({preventScroll:true});};
function validPage(){return state.tabs.some(t=>t.id===state.active&&/^https?:\/\//.test(t.url));}
function renderOrganize(){
const root=$('popup-menu');root.replaceChildren();root.setAttribute('aria-label',tr('Вкладки и папки'));root.append(el('h3','panel-title',tr('Вкладки и папки')),button(tr('Новая вкладка'),()=>post('new_tab'),'menu-item'));
const form=el('form','folder-form'),name=el('input','field');name.placeholder=tr('Название папки');name.setAttribute('aria-label',tr('Название папки'));name.maxLength=80;name.required=true;const save=el('button','soft-button',tr('Создать папку'));save.type='submit';form.append(name,save);form.addEventListener('submit',e=>{e.preventDefault();if(name.value.trim())post('folder_create',{name:name.value.trim()});});root.append(form);
}
function renderFolderMenu(){const root=$('popup-menu');root.replaceChildren();root.setAttribute('aria-label',tr('Действия с папкой'));root.append(button(tr('Переместить папку выше'),()=>moveFolderBy(state.folderEdit,-1),'menu-item'),button(tr('Переместить папку ниже'),()=>moveFolderBy(state.folderEdit,1),'menu-item'),button(tr('Изменить название папки'),()=>post('folder_edit_inline',{id:state.folderEdit}),'menu-item'),button(tr('Удалить папку'),()=>post('folder_delete',{id:state.folderEdit}),'menu-item destructive'));}
function renderTabMenu(){const root=$('popup-menu');root.replaceChildren();root.setAttribute('aria-label',tr('Действия с вкладкой'));const tab=state.tabs.find(t=>t.id===state.menuTab);if(!tab)return;const add=(label,action)=>root.append(button(label,()=>post('tab_action',{id:tab.id,action}),'menu-item'));if(state.popupMode==='tab-folders'){root.append(button(tr('Назад'),()=>post('tab_menu',{id:tab.id}),'back-browser','back'),el('h3','panel-title',tr('Добавить вкладку в папку')));const list=el('div','folder-menu-list');list.append(button(tr('Без папки'),()=>post('folder_move',{tab:tab.id,folder:null}),'menu-item'));for(const f of state.folders)list.append(button(f.name,()=>post('folder_move',{tab:tab.id,folder:f.id}),'menu-item'));if(!state.folders.length)list.append(el('p','panel-note',tr('Создайте папку кнопкой «+» на боковой панели.')));root.append(list);return;}root.append(button(tr('Добавить вкладку в папку'),()=>post('tab_folders'),'menu-item'),button(tr('Переместить вкладку выше'),()=>moveTabBy(tab.id,-1),'menu-item'),button(tr('Переместить вкладку ниже'),()=>moveTabBy(tab.id,1),'menu-item'));add(tr('Открыть вкладку в новом окне'),'window');root.append(el('div','menu-separator'));add(tr('Перезагрузить'),'reload');add(tr('Дублировать'),'duplicate');add(tab.pinned?tr('Открепить'):tr('Закрепить'),'pin');add(tab.muted?tr('Включить звук на сайте'):tr('Отключить звук на сайте'),'mute');root.append(el('div','menu-separator'));add(tr('Закрыть'),'close');add(tr('Закрыть другие вкладки'),'close_others');add(tr('Закрыть вкладки справа'),'close_right');}
function bytes(value){if(value===null||value===undefined)return tr('размер неизвестен');const bits=state.settings.DownloadUnits==='bits';let n=value*(bits?8:1);const step=bits?1000:1024,units=bits?[tr('бит'),tr('Кбит'),tr('Мбит'),tr('Гбит'),tr('Тбит')]:[tr('Б'),tr('КБ'),tr('МБ'),tr('ГБ'),tr('ТБ')];let i=0;while(n>=step&&i<units.length-1){n/=step;i++;}return `${n.toLocaleString(interfaceLanguage,{maximumFractionDigits:1})} ${units[i]}`;}
function renderDownloads(){
const root=$('popup-menu');root.setAttribute('aria-label',tr('Загрузки'));let list=$('transfer-list');if(!list){root.replaceChildren(el('h3','panel-title',tr('Загрузки')));list=el('div','transfer-list');list.id='transfer-list';root.append(list);const actions=el('div','panel-actions');actions.append(button(tr('Открыть папку загрузок'),()=>post('open_downloads')));root.append(actions);}
if(!state.transfers.length){if(!list.querySelector('.panel-note'))list.append(el('p','panel-note',tr('Здесь появятся загрузки этой сессии.')));return;}list.querySelector('.panel-note')?.remove();
for(const d of state.transfers){let row=list.querySelector(`[data-download="${d.id}"]`);if(!row){row=el('article','transfer');row.dataset.download=d.id;const head=el('div','transfer-head'),actions=el('div','transfer-actions');for(const [label,action,ico]of [[tr('Приостановить'),'pause','pause'],[tr('Продолжить'),'resume','play'],[tr('Отменить'),'cancel','close'],[tr('Показать файл'),'reveal','reveal']]){const b=button(label,()=>post(action==='reveal'?'download_reveal':'download_action',{id:d.id,action}),'icon-button',ico);b.dataset.downloadAction=action;actions.append(b);}head.append(el('div','transfer-name',d.name),actions);const meta=el('div','transfer-meta');meta.append(el('div','transfer-amount'),el('div','transfer-status'));const progress=el('progress');progress.max=100;progress.setAttribute('aria-label',tr`Загрузка ${d.name}`);row.append(head,meta,progress);list.append(row);}row.querySelector('.transfer-name').title=d.name;row.querySelector('.transfer-amount').textContent=tr`${bytes(d.received)} из ${bytes(d.total)}`;const progress=row.querySelector('progress');if(d.total)progress.value=Math.min(100,d.received/d.total*100);else if(d.state==='completed')progress.value=100;else progress.removeAttribute('value');row.querySelector('.transfer-status').textContent=d.state==='completed'?tr('Загружено'):d.state==='interrupted'?(d.can_resume?tr('Пауза'):tr('Прервана')):tr`${bytes(Math.round(d.speed))}/с`;row.querySelector('[data-download-action=pause]').hidden=d.state!=='progress';row.querySelector('[data-download-action=resume]').hidden=!d.can_resume;row.querySelector('[data-download-action=cancel]').hidden=d.state!=='progress'&&!d.can_resume;row.querySelector('[data-download-action=reveal]').hidden=d.state!=='completed';}
}
function extensionIcon(x){if(x.icon?.startsWith('data:image/png;base64,')){const img=el('img','extension-icon');img.src=x.icon;img.alt='';return img;}return icon('extension');}
function renderPageActions(){const root=$('popup-menu');root.replaceChildren();root.setAttribute('aria-label',tr('Действия со страницей и расширения'));const enabled=validPage();
const quick=el('div','page-quick-actions');for(const [label,cmd,ico]of [[tr('Поделиться страницей'),'share_page','share'],[tr('Снимок видимой области'),'screenshot','camera'],[tr('Копировать ссылку'),'copy_link','copy'],[tr('Добавить в закладки'),'bookmark','bookmark']]){const b=button(label,()=>post(cmd),'icon-button',ico);b.disabled=!enabled;quick.append(b);}root.append(quick,el('h3','panel-title',tr('Расширения')));
const extensions=quickExtensions(state.extensions);const list=el('div','popup-extensions');if(!extensions.length)list.append(el('p','panel-note',state.private?tr('Управление доступно в обычном окне'):tr('Нет добавленных расширений')));
for(const x of extensions){const row=el('div','popup-extension');const tile=button(x.name,()=>post('extension_open',{id:x.id}),'extension-tile');tile.textContent='';tile.disabled=!x.enabled;const img=extensionIcon(x);tile.append(img,el('span','extension-name visually-hidden',x.name));row.append(tile);list.append(row);}const add=button(tr('Магазин расширений'),()=>post('extension_store'),'extension-tile extension-add','plus');add.disabled=state.private;list.append(add);root.append(list);
const actions=el('div','panel-actions');const manage=button(tr('Управление расширениями'),()=>post('view',{value:'extensions'}));manage.disabled=state.private;actions.append(manage);root.append(actions);if(!enabled)root.append(el('p','panel-note',tr('Откройте страницу для действий с ней.')));}
function renderTranslation(){const root=$('popup-menu');root.replaceChildren();root.setAttribute('aria-label',tr('Google Переводчик'));root.append(el('h3','panel-title',tr('Перевести страницу')),el('p','panel-note',tr('Google Переводчик · язык оригинала определяется автоматически')));
const label=el('label','translation-language',tr('Язык перевода'));const select=el('select');select.id='translation-language';select.setAttribute('aria-label',tr('Язык перевода'));for(const [code,name]of state.translationLanguages){const option=el('option','',tr(name));option.value=code;select.append(option);}select.value=state.settings.TranslationLanguage;label.append(select);root.append(label);const go=button(tr('Перевести через Google'),()=>post('translate',{language:select.value}),'soft-button translate-submit');go.disabled=!validPage();root.append(go);if(!validPage())root.append(el('p','panel-note',tr('Сначала откройте страницу.')));}
window.setWindowState=edge=>document.documentElement.classList.toggle('edge-to-edge',edge);
function note(root,text){root.append(el('p','description',text));}
function quickExtensions(items){return items.filter(x=>!['microsoft clipboard extension','microsoft edge pdf viewer'].includes(x.name.trim().toLowerCase()));}
function settingsCard(root,title,description){const card=el('section','settings-card');card.append(el('h3','',title));if(description)note(card,description);root.append(card);return card;}
function visualChoices(root,key,options,kind){
    const group=el('div',`visual-choices ${kind}-choices`);group.setAttribute('role','radiogroup');group.setAttribute('aria-label',key==='BrowserLayout'?tr('Макет браузера'):tr('Цветовая схема сайтов'));
    for(const [value,label,description]of options){
        const b=button(label,()=>post('setting',{key,value}),'visual-choice');b.dataset.cardSetting=key;b.dataset.value=value;b.setAttribute('role','radio');
        const preview=el('span',`choice-preview ${kind}-${value}`);preview.setAttribute('aria-hidden','true');
        if(kind==='scheme')preview.innerHTML='<span class="mini-site"><i></i><i></i><i></i></span>';
        else preview.innerHTML='<span class="mini-browser"><i class="mini-chrome"></i><i class="mini-address"></i><i class="mini-sidebar"><b></b><b></b><b></b></i><i class="mini-page"></i></span>';
        b.replaceChildren(preview,el('span','choice-label',label));if(description)b.append(el('span','choice-description',description));
        b.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return;e.preventDefault();const buttons=[...group.children],index=buttons.indexOf(b);const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(['ArrowRight','ArrowDown'].includes(e.key)?1:-1)+buttons.length)%buttons.length;buttons[next].focus();post('setting',{key,value:buttons[next].dataset.value});});group.append(b);
    }root.append(group);
}
function toggle(root,label,key){const row=el('label','toggle-row');const input=el('input');input.type='checkbox';input.dataset.setting=key;input.checked=state.settings[key];input.addEventListener('change',()=>post('setting',{key,value:input.checked}));row.append(input,el('span','',label));root.append(row);}
function choice(root,label,key,options){note(root,label);const select=el('select');select.setAttribute('aria-label',label);select.dataset.setting=key;options.forEach(([value,text])=>{const option=el('option','',text);option.value=String(value);select.append(option);});select.value=String(state.settings[key]);select.addEventListener('change',()=>post('setting',{key,value:typeof options[0][0]==='number'?Number(select.value):select.value}));root.append(select);}
function actions(root,items){const row=el('div','control-row');for(const [label,cmd,extra]of items)row.append(button(label,()=>post(cmd,extra||{})));root.append(row);}
function input(root,placeholder,type='text'){const field=el('input','field');field.placeholder=placeholder;field.setAttribute('aria-label',placeholder);field.type=type;field.autocomplete='off';root.append(field);return field;}
function settings(root,view){const layout=el('div','settings'),nav=el('nav','settings-nav'),content=el('article','settings-content');nav.setAttribute('aria-label',tr('Разделы настроек'));nav.append(button(tr('К браузеру'),()=>post('view',{value:''}),'back-browser','back'),el('h1','',tr('Настройки')));for(const [key,title]of sections){const b=button(tr(title),()=>post('view',{value:key}));b.className=key===view?'current':'';if(key===view)b.setAttribute('aria-current','page');nav.append(b);}content.append(el('h2','',tr(sections.find(x=>x[0]===view)?.[1]||'Настройки')));layout.append(nav,content);root.append(layout);
switch(view){case'general':const defaults=settingsCard(content,tr('Браузер по умолчанию'),tr('Откройте параметры Windows и выберите Slim Browser для HTTP, HTTPS и HTML-файлов.'));actions(defaults,[[tr('Выбрать Slim Browser в Windows'),'default_browser']]);note(defaults,tr('Окончательный выбор выполняется в системном окне Windows. После выбора ссылки из других программ открываются в Slim Browser.'));break;case'appearance':
transparencySettings(content);const sites=settingsCard(content,tr('Внешний вид веб-сайтов'),tr('Выберите общую цветовую схему для сайтов и интерфейса браузера. Системная схема следует настройкам Windows.'));visualChoices(sites,'SiteColorScheme',[['system',tr('Системная')],['light',tr('Светлая')],['dark',tr('Тёмная')]],'scheme');const zoom=settingsCard(content,tr('Масштаб страниц'),tr('Применяется к открытым и новым страницам.'));choice(zoom,tr('Масштаб'),'Zoom',[[.75,'75 %'],[.9,'90 %'],[1,'100 %'],[1.1,'110 %'],[1.25,'125 %'],[1.5,'150 %']]);break;
case'layout':content.querySelector('h2')?.remove();content.append(el('h2','',tr('Боковая панель и раскладка вкладок')));const layouts=settingsCard(content,tr('Макет браузера'),tr('Выберите расположение адресной строки и вкладок. Изменения применяются сразу.'));visualChoices(layouts,'BrowserLayout',[
['unified',tr('Всё в одной панели'),tr('Адрес и вкладки слева')],['split',tr('Несколько панелей'),tr('Адрес сверху, вкладки сбоку')],['compact',tr('Компактный список вкладок'),tr('Больше места для страницы')]],'layout');toggle(content,tr('Показывать боковую панель'),'SidebarVisible');note(content,tr('Кнопка боковой панели позволяет скрыть её в любом макете. Повторное нажатие возвращает выбранное расположение.'));actions(content,[[tr('Посмотреть макет'),'view',{value:''}]]);break;
case'search':const search=settingsCard(content,tr('Поисковая система по умолчанию'),tr('Используется в адресной строке и при поиске на новой вкладке.'));choice(search,tr('Поисковая система'),'SearchEngine',state.searchEngines);break;
case'privacy':privacySettings(content);break;
case'passwords':toggle(content,tr('Сохранять и заполнять пароли'),'SavePasswords');const vault=el('div');vault.id='vault-list';content.append(vault);note(content,tr('Добавить или обновить пароль:'));const form=el('form');const origin=input(form,'https://example.com','url'),user=input(form,tr('Логин')),secret=input(form,tr('Пароль'),'password');const current=state.tabs.find(t=>t.id===state.active);if(current?.url.startsWith('https://'))origin.value=new URL(current.url).origin;const save=el('button','soft-button',tr('Сохранить пароль'));save.type='submit';form.append(save);form.addEventListener('submit',e=>{e.preventDefault();post('save_password',{value:{Origin:origin.value,Username:user.value,Password:secret.value}});secret.value='';});content.append(form);note(content,tr('Пароли защищены текущей учётной записью Windows. Автозаполнение действует только при точном совпадении HTTPS-сайта и одного сохранённого аккаунта. Копирование оставляет пароль в буфере обмена.'));break;
case'downloads':choice(content,tr('Размер и скорость загрузок'),'DownloadUnits',[['bytes',tr('Байты — МБ и МБ/с')],['bits',tr('Биты — Мбит и Мбит/с')]]);note(content,tr('1 байт = 8 бит. Выбор меняет размер файлов и скорость передачи.'));note(content,tr('Папка для новых загрузок:'));const folder=el('p');folder.id='download-path';folder.style.overflowWrap='anywhere';content.append(folder);actions(content,[[tr('Выбрать папку'),'download_folder'],[tr('Открыть папку'),'open_downloads'],[tr('Показать загрузки'),'downloads']]);break;
case'network':networkSettings(content);break;
case'languages':choice(content,tr('Язык интерфейса и веб-движка:'),'Language',[['ru-RU',tr('Русский')],['en-US','English']]);note(content,tr('Интерфейс меняется сразу во всех окнах. Язык веб-движка полностью применяется после закрытия всех окон и повторного запуска.'));break;
case'permissions':permissionSettings(content);break;
case'extensions':note(content,tr('Оформление находится в разделе «Внешний вид».'));const extensions=el('div');extensions.id='extensions-list';content.append(extensions);actions(content,[[tr('Магазин расширений'),'extension_store'],[tr('Обновить список'),'extensions_refresh']]);note(content,tr('Совместимость расширений зависит от WebView2. Управление расширениями доступно в обычном окне.'));break;}}
function networkSettings(root){
const form=el('form','dns-form');const draft=structuredClone(state.settings.Dns);note(root,tr('DNS используется только SlimBrowser. Настройки Windows не меняются. Изменения применятся после закрытия всех окон и повторного запуска.'));
for(const [key,label]of [['Ipv4','IPv4'],['Ipv6','IPv6']]){const family=draft[key],card=settingsCard(form,label);const mode=el('select');mode.setAttribute('aria-label',`DNS ${label}`);for(const [value,text]of [['auto',tr('Автоматически — системный DNS')],['manual',tr('Указать DNS вручную')]]){const o=el('option','',text);o.value=value;mode.append(o);}mode.value=family.Manual?'manual':'auto';card.append(mode);const fields=el('div','dns-servers');fields.hidden=!family.Manual;mode.addEventListener('change',()=>{family.Manual=mode.value==='manual';fields.hidden=!family.Manual;});
for(const [role,title]of [['Preferred',tr('Предпочитаемый DNS')],['Alternative',tr('Альтернативный DNS')]]){const server=family[role],group=el('fieldset','dns-server');group.append(el('legend','',title));const address=el('input','field');address.value=server.Address;address.placeholder=key==='Ipv4'?'1.1.1.1':'2606:4700:4700::1111';address.setAttribute('aria-label',`${title} ${label}`);address.addEventListener('input',()=>server.Address=address.value.trim());const encryption=el('select');encryption.setAttribute('aria-label',tr`DNS через HTTPS: ${title} ${label}`);for(const [value,text]of [['automatic',tr('DNS через HTTPS — автоматически')],['manual',tr('DNS через HTTPS — вручную')],['off',tr('DNS через HTTPS — выключен')]]){const o=el('option','',text);o.value=value;encryption.append(o);}encryption.value=server.Doh;const template=el('input','field');template.type='url';template.value=server.Template;template.placeholder='https://dns.example/dns-query';template.setAttribute('aria-label',tr`Адрес DNS через HTTPS: ${title} ${label}`);template.hidden=server.Doh!=='manual';template.addEventListener('input',()=>server.Template=template.value.trim());encryption.addEventListener('change',()=>{server.Doh=encryption.value;template.hidden=server.Doh!=='manual';});group.append(address,encryption,template);fields.append(group);}card.append(fields);}
const message=el('p','description dns-feedback');message.id='dns-feedback';message.setAttribute('role','status');message.textContent=state.status||(state.dnsRestartRequired?tr('Настройки сохранены. Перезапустите браузер.'):'');const save=el('button','soft-button',tr('Сохранить настройки DNS'));save.type='submit';form.append(save,message);form.addEventListener('submit',e=>{e.preventDefault();post('dns_save',{value:draft});});root.append(form);note(root,tr('Автоматический DoH доступен для Cloudflare, Google и Quad9; при его недоступности используется обычный DNS. В ручном режиме HTTPS обязателен, перехода на обычный DNS нет. Предпочитаемый сервер проверяется первым, альтернативный — при ошибке.'));}
let storeSignature='';
function extensionStore(root){const content=el('article','store-content');content.append(button(tr('К браузеру'),()=>post('view',{value:''}),'back-browser','back'));const top=el('div','page-top');top.append(el('h2','',tr('Магазин расширений')),button(tr('Обновить каталог'),()=>post('store_refresh')));content.append(top);note(content,tr('Официальные пакеты из Chrome Web Store и репозиториев разработчиков. Разрешения показываются перед установкой.'));const search=input(content,tr('Найти расширение'));search.id='store-search';search.type='search';search.addEventListener('input',()=>{storeSignature='';updateExtensionStore();});const status=el('p','description');status.id='store-status';status.setAttribute('role','status');const list=el('div','store-list');list.id='store-list';content.append(status,list);root.append(content);storeSignature='';}
function updateExtensionStore(){if(!$('store-list')){const dialog=$('store-confirm');if(dialog){dialog.close();dialog.remove();}return;}const signature=JSON.stringify([state.catalog,state.catalogLoading,state.extensions,state.pendingInstall,state.storeBusy,state.status,$('store-search').value]);if(signature===storeSignature)return;storeSignature=signature;const root=$('store-list');root.replaceChildren();$('store-status').textContent=trMessage(state.status)||(state.catalogLoading?tr('Проверяем актуальные версии…'):state.catalog?.length?tr('Каталог загружен. Версия пакетов Chrome Web Store проверяется при установке.'):tr('Не удалось получить каталог. Проверьте подключение и повторите обновление.'));const query=$('store-search').value.trim().toLocaleLowerCase();for(const p of state.catalog||[]){if(!`${p.name} ${p.description}`.toLocaleLowerCase().includes(query))continue;const card=el('section','store-package');const title=el('div','store-package-title');title.append(icon('extension'),el('h3','',p.name));card.append(title,el('p','description',tr(p.description)));const version=el('p','store-version',p.version?(p.version.startsWith('Актуальная')?tr(p.version):tr`Версия ${p.version}`):trMessage(p.error)||tr('Версия недоступна'));card.append(version);const controls=el('div','control-row');const installed=state.extensions.some(x=>x.name.toLocaleLowerCase()===p.name.toLocaleLowerCase());const install=button(installed?tr('Установлено'):tr('Установить'),()=>post('store_prepare',{id:p.id}));install.disabled=installed||!p.download||state.storeBusy||!!state.pendingInstall;controls.append(install,button(tr('Разработчик'),()=>post('store_source',{id:p.id})));card.append(controls);root.append(card);}if(!root.children.length&&!state.catalogLoading)root.append(el('p','empty',tr('Расширения не найдены.')));let dialog=$('store-confirm');if(!state.pendingInstall){if(dialog){dialog.close();dialog.remove();}return;}const p=state.pendingInstall;if(!dialog){dialog=el('dialog','confirm-dialog store-confirm');dialog.id='store-confirm';dialog.setAttribute('aria-labelledby','install-title');const heading=el('h2','',tr`Установить ${p.name}?`);heading.id='install-title';dialog.append(heading,el('p','description',tr`Версия ${p.version}. Расширение запрашивает следующие разрешения:`));const permissions=el('ul','permission-list');for(const permission of p.permissions)permissions.append(el('li','',trMessage(permission)));if(!p.permissions.length)permissions.append(el('li','',tr('Дополнительные разрешения не указаны.')));dialog.append(permissions);const controls=el('div','control-row');controls.append(button(tr('Отмена'),()=>post('store_cancel')),button(tr('Установить'),()=>post('store_confirm')));dialog.append(controls);dialog.addEventListener('cancel',e=>{e.preventDefault();if(!state.storeBusy)post('store_cancel');});document.body.append(dialog);dialog.showModal();controls.firstChild.focus();}for(const b of dialog.querySelectorAll('button'))b.disabled=state.storeBusy;}
function library(root,kind){const content=el('article','library-content');content.append(button(tr('К браузеру'),()=>post('view',{value:''}),'back-browser','back'));const top=el('div','page-top');top.append(el('h2','',kind==='history'?tr('Журнал'):tr('Закладки')),button(tr('Очистить список'),()=>confirmClearLibrary(kind)));content.append(top);const list=el('div');list.id='library-list';content.append(list);root.append(content);}
function confirmClearLibrary(kind){const dialog=el('dialog','confirm-dialog');const heading=el('h2','',kind==='bookmarks'?tr('Удалить все закладки?'):tr('Очистить журнал?'));heading.id='confirm-title';dialog.setAttribute('aria-labelledby',heading.id);dialog.append(heading,el('p','description',kind==='bookmarks'?tr('Все закладки будут удалены. Отменить это действие нельзя.'):tr('Список посещённых страниц будет очищен. Отменить это действие нельзя.')));const actions=el('div','control-row');actions.append(button(tr('Отмена'),()=>dialog.close()),button(tr('Очистить список'),()=>{post('clear_library',{value:kind,confirmed:true});dialog.close();},'soft-button danger-button'));dialog.append(actions);dialog.addEventListener('close',()=>dialog.remove(),{once:true});dialog.addEventListener('click',e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();}});document.body.append(dialog);dialog.showModal();actions.firstChild.focus();}
function entries(root,items,emptyText,build){root.replaceChildren();if(!items.length){root.append(el('p','empty',emptyText));return;}const list=el('div','entry-list');items.forEach(item=>list.append(build(item)));root.append(list);}
function entry(title,subtitle){const row=el('div','entry'),main=el('div','entry-main');main.append(el('div','entry-title',title),el('div','entry-sub',subtitle));row.append(main);return row;}
function updateLists(){const signature=JSON.stringify([state.view,state.credentials,state.extensions,state.bookmarks,state.history]);if(signature===listSignature)return;listSignature=signature;if($('vault-list'))entries($('vault-list'),state.credentials,tr('Сохранённых паролей пока нет'),c=>{const row=entry(c.origin,c.username);row.append(button(tr('Копировать пароль'),()=>post('copy_password',{origin:c.origin,username:c.username}),'icon-button','copy'),button(tr('Удалить запись'),()=>post('delete_password',{origin:c.origin,username:c.username}),'icon-button','trash'));return row;});if($('extensions-list'))entries($('extensions-list'),state.extensions.filter(x=>x.id!=='cfhdojbkjhnklbpkdaibdccddilifddb'),tr('Установленных расширений нет'),x=>{const row=el('div','entry extension-entry');const open=button(x.name,()=>post('extension_open',{id:x.id}),'extension-open-name');open.textContent='';open.disabled=!x.enabled;open.append(extensionIcon(x),el('span','',x.name));const toggle=el('label','extension-toggle');const input=el('input');input.type='checkbox';input.setAttribute('role','switch');input.setAttribute('aria-label',tr`Включить ${x.name}`);input.checked=x.enabled;input.addEventListener('change',()=>{input.disabled=true;post('extension_toggle',{id:x.id});});toggle.append(input);row.append(open,toggle,button(tr`Удалить ${x.name}`,()=>confirmExtensionRemove(x),'icon-button','trash'));return row;});if($('library-list'))entries($('library-list'),state[state.view]||[],tr('Список пока пуст'),x=>{const row=entry(x.Title,x.Url);const open=button(tr('Открыть страницу'),()=>post('navigate',{value:x.Url}),'icon-button','forward');row.append(open);if(state.view==='bookmarks')row.append(button(tr`Удалить закладку: ${x.Title}`,()=>post('delete_bookmark',{url:x.Url}),'icon-button','trash'));row.addEventListener('dblclick',()=>post('navigate',{value:x.Url}));return row;});}
function updateSettings(){const signature=JSON.stringify(state.settings);if(signature!==settingsUiSignature){settingsUiSignature=signature;document.querySelectorAll('[data-card-setting]').forEach(b=>{const checked=state.settings[b.dataset.cardSetting]===b.dataset.value;b.setAttribute('aria-checked',String(checked));b.tabIndex=checked?0:-1;});document.querySelectorAll('[data-setting]').forEach(control=>{const key=control.dataset.setting,value=state.settings[key];if(control.type==='checkbox')control.checked=value;else if(document.activeElement!==control)control.value=String(value);if(key==='GlassTransparency')control.disabled=!state.settings.Glass;});document.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String((b.dataset.theme==='true')===state.settings.DarkMode)));if($('transparency-output'))$('transparency-output').value=`${document.activeElement===$('glass-transparency')?$('glass-transparency').value:state.settings.GlassTransparency} %`;if($('download-path'))$('download-path').textContent=state.settings.DownloadFolder;}if($('dns-feedback'))$('dns-feedback').textContent=trMessage(state.status)||(state.dnsRestartRequired?tr('Настройки сохранены. Перезапустите браузер.'):'');}
window.renderState=next=>{const languageChanged=state?.settings.Language!==next.settings.Language;setLanguage(next.settings.Language);if(languageChanged){renderedView=undefined;tabStructureSignature='';listSignature='';settingsUiSignature='';popupSignature='';storeSignature='';localizeStatic();$('popup-menu').replaceChildren();document.querySelectorAll('dialog').forEach(d=>d.remove());}const resizing=document.documentElement.classList.contains('sidebar-resizing'),liveWidth=state?.pageLeft;state=next;if(resizing&&liveWidth!==undefined)state.pageLeft=liveWidth;theme(state.settings);window.setWindowState(state.edgeToEdge);if(popup){renderPopup();return;}const active=state.tabs.find(t=>t.id===state.active);$('sidebar-toggle').setAttribute('aria-pressed',String(state.settings.SidebarVisible));$('menu-toggle').setAttribute('aria-pressed',String(state.menuOpen&&state.popupMode==='menu'));$('page-actions').setAttribute('aria-pressed',String(state.menuOpen&&state.popupMode==='page'));$('translate-toggle').setAttribute('aria-pressed',String(state.menuOpen&&state.popupMode==='translate'));$('back').disabled=!state.canBack;$('forward').disabled=!state.canForward;const reload=$('reload'),loading=!!active?.loading;if(languageChanged||reload.dataset.loading!==String(loading)){reload.dataset.loading=String(loading);reload.replaceChildren(icon(loading?'stop':'reload'));reload.setAttribute('aria-label',loading?tr('Остановить загрузку'):tr('Обновить страницу'));}$('status').textContent=trMessage(state.status)||(state.private?tr('Приватное окно'):'');const activeDownloads=state.transfers.filter(d=>d.state==='progress').length;$('download-count').textContent=activeDownloads||'';$('sidebar-downloads').classList.toggle('has-downloads',activeDownloads>0);$('sidebar-downloads').setAttribute('aria-label',activeDownloads?tr`Загрузки: ${activeDownloads} активных`:tr('Загрузки'));$('sidebar').hidden=!!state.view||!state.settings.SidebarVisible;document.documentElement.dataset.layout=state.settings.BrowserLayout;document.documentElement.classList.toggle('settings-open',!!state.view);document.documentElement.classList.toggle('sidebar-hidden',!state.settings.SidebarVisible);$('sidebar-resizer').hidden=!!state.view||!state.settings.SidebarVisible;applySidebarWidth(state.pageLeft);$('workspace').style.top=state.view?'94px':`${state.pageTop}px`;const engineName=state.searchEngines.find(([id])=>id===state.settings.SearchEngine)?.[1]||'Google';$('address').placeholder=tr`Адрес сайта или поиск ${engineName}`;$('address').setAttribute('aria-label',tr`Адрес сайта или поиск ${engineName}`);$('home-input').placeholder=tr`Поиск ${engineName} или адрес сайта`;$('home-input').setAttribute('aria-label',tr`Поиск ${engineName} или адрес сайта`);$('home').hidden=!!state.view||!active||active.url!=='slim://newtab';$('view').hidden=!state.view;if(document.activeElement!==$('address'))$('address').value=active?.url&&active.url!=='slim://newtab'?displayAddress(active.url):'';renderTabs();if(renderedView!==state.view){renderedView=state.view;$('view').replaceChildren();listSignature='';settingsUiSignature='';if(state.view){if(['history','bookmarks'].includes(state.view))library($('view'),state.view);else if(state.view==='extension-store')extensionStore($('view'));else settings($('view'),state.view);}}updateSettings();updatePrivacyControls();updateLists();updateExtensionStore();updateSiteData();document.body.setAttribute('aria-busy',String(state.busy));};
function displayAddress(url){try{return new URL(url).host}catch{return url;}}
window.focusAddress=()=>{if(document.documentElement.classList.contains('sidebar-resizing'))return;$('address').focus();const active=state?.tabs.find(t=>t.id===state.active);$('address').value=active?.url&&active.url!=='slim://newtab'?active.url:'';$('address').select();};
$('address').addEventListener('focus',()=>{const active=state?.tabs.find(t=>t.id===state.active);$('address').value=active?.url&&active.url!=='slim://newtab'?active.url:'';});$('address').addEventListener('blur',()=>{const active=state?.tabs.find(t=>t.id===state.active);$('address').value=active?.url&&active.url!=='slim://newtab'?displayAddress(active.url):'';});
$('address-form').addEventListener('submit',e=>{e.preventDefault();post('navigate',{value:$('address').value});$('address').blur();});$('home-form').addEventListener('submit',e=>{e.preventDefault();post('navigate',{value:$('home-input').value});$('home-input').value='';});
$('drag-region').addEventListener('pointerdown',e=>{if(e.button===0&&e.detail<2)post('drag');});$('drag-region').addEventListener('dblclick',()=>post('maximize'));
document.addEventListener('dragend',endSidebarDrag);
document.addEventListener('keydown',e=>{let cmd;if(e.ctrlKey&&!e.altKey){cmd=({l:'focus_address',t:'new_tab',w:'close_tab',n:e.shiftKey?'private_window':'new_window',p:e.shiftKey?'private_window':undefined})[e.key.toLowerCase()];}if(e.key==='F5')cmd='reload';if(e.key==='F11')cmd='fullscreen';if(e.altKey&&e.key==='ArrowLeft')cmd='back';if(e.altKey&&e.key==='ArrowRight')cmd='forward';if(e.key==='Escape'&&document.querySelector('dialog[open]'))return;if(e.key==='Escape')cmd=popup?'close_menu':'escape';if(cmd){e.preventDefault();post(cmd);}});
if(!popup){setupSidebarResize();for(const edge of ['n','s','e','w','ne','nw','se','sw']){const div=el('div');div.dataset.edge=edge;div.addEventListener('pointerdown',e=>{if(e.button===0)post('resize',{value:edge});});$('resize-edges').append(div);}document.addEventListener('pointerdown',e=>{if(state?.menuOpen&&!e.target.closest('#menu-toggle,#page-actions,#translate-toggle,#sidebar-add,#sidebar-downloads'))post('close_menu');});}
post('ready');

document.addEventListener('keydown',e=>{if(!popup||!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||document.activeElement.matches('input,select'))return;const items=[...$('popup-menu').querySelectorAll('button:not(:disabled)')].filter(b=>b.getClientRects().length);if(!items.length)return;e.preventDefault();const i=items.indexOf(document.activeElement),n=e.key==='Home'?0:e.key==='End'?items.length-1:(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;items[n].focus();});
