'use strict';
const $=id=>document.getElementById(id);
const presets=[
 {id:'google',name:'Google',url:'https://www.google.com/',icon:'G',color:'#32475d'},
 {id:'chatgpt',name:'ChatGPT',url:'https://chatgpt.com/',icon:'✳',color:'#2e4540'},
 {id:'youtube',name:'YouTube',url:'https://www.youtube.com/',icon:'▶',color:'#54303b'},
 {id:'wiki',name:'Wikipedia',url:'https://www.wikipedia.org/',icon:'W',color:'#4a4851'},
 {id:'github',name:'GitHub',url:'https://github.com/',icon:'GH',color:'#3d394b'},
 {id:'reddit',name:'Reddit',url:'https://www.reddit.com/',icon:'R',color:'#573a2e'}
];
const accents={lavender:['#b9a2ff','#211939','#302347'],mint:['#8dd5b9','#122b21','#1e3b34'],rose:['#f1a7c3','#371b2a','#44263a'],amber:['#efc084','#362615','#393027']};
const engines={google:'https://www.google.com/search?q=',duck:'https://duckduckgo.com/?q=',bing:'https://www.bing.com/search?q='};
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const newTab=()=>({id:id(),pages:[{view:'home'}],cursor:0});
const defaults=()=>{const t=newTab();return{tabs:[t],active:t.id,bookmarks:presets.map(x=>({...x})),history:[],engine:'google',accent:'lavender',remember:true,sidebar:true}};
const storageKey='velvet.workspace.v1';
function load(){
 try{
  const s=JSON.parse(localStorage.getItem(storageKey));
  if(s&&Array.isArray(s.tabs)&&s.tabs.length&&Array.isArray(s.bookmarks)&&Array.isArray(s.history)&&s.tabs.every(t=>Array.isArray(t.pages)&&t.pages[t.cursor]))return {...defaults(),...s};
 }catch{}
 return defaults();
}
let state=load(),editingId=null,timer=null;
const tab=()=>state.tabs.find(t=>t.id===state.active)||state.tabs[0];
const page=()=>tab().pages[tab().cursor];
if(!state.tabs.some(t=>t.id===state.active))state.active=state.tabs[0].id;
function save(){try{localStorage.setItem(storageKey,JSON.stringify(state));}catch{}}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');clearTimeout(timer);timer=setTimeout(()=>$('toast').classList.remove('show'),2400);}
function titleForPage(p){return p.view==='home'?'New tab':p.view==='destination'?(p.name||'Website'):({bookmarks:'Bookmarks',history:'History',settings:'Settings'}[p.view]||'New tab');}
function domain(url){try{return new URL(url).hostname.replace(/^www\./,'');}catch{return url;}}
function symbol(name){return (name||'?').trim().slice(0,1).toUpperCase();}
function sameUrl(a,b){try{return new URL(a).href===new URL(b).href;}catch{return false;}}
function normalize(raw,asSearch=true){
 const value=raw.trim();
 if(!value)return null;
 if(/^[a-z][a-z0-9+.-]*:/i.test(value)&&!/^https?:\/\//i.test(value))throw Error('Only HTTP and HTTPS website links are supported.');
 let candidate=value;
 if(!/^https?:\/\//i.test(candidate)){
  if(!/\s/.test(candidate)&&/^[^/.]+\.[^/]+(?:\/.*)?$/.test(candidate))candidate='https://'+candidate;
  else if(asSearch)return {url:engines[state.engine]+encodeURIComponent(value),name:value,view:'destination',search:true};
  else throw Error('Enter a complete website address.');
 }
 const u=new URL(candidate);
 if(!['http:','https:'].includes(u.protocol)||u.username||u.password)throw Error('Enter a normal website URL without embedded credentials.');
 return {url:u.href,name:domain(u.href),view:'destination'};
}
function element(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
function iconFor(b,cls='site-icon'){const s=element('span',cls,b.icon||symbol(b.name));if(b.color)s.style.background=b.color;return s;}
function navigate(p){const t=tab();const current=page();if(current.view===p.view&&current.url===p.url)return;t.pages=t.pages.slice(0,t.cursor+1);t.pages.push(p);t.cursor=t.pages.length-1;render();}
function goView(view){navigate({view});$('content').focus({preventScroll:true});document.querySelector('.body').classList.remove('mobile-sidebar');}
function addTab(){const t=newTab();state.tabs.push(t);state.active=t.id;render();$('address').focus();}
function closeTab(tabId){const i=state.tabs.findIndex(t=>t.id===tabId);if(i<0)return;state.tabs.splice(i,1);if(!state.tabs.length)state.tabs.push(newTab());if(state.active===tabId)state.active=state.tabs[Math.max(0,Math.min(i,state.tabs.length-1))].id;render();}
function step(d){const t=tab();const next=t.cursor+d;if(next>=0&&next<t.pages.length){t.cursor=next;render();}}
function registerOpen(p){
 if(state.remember){state.history.unshift({id:id(),name:p.name||domain(p.url),url:p.url,at:Date.now()});state.history=state.history.slice(0,300);save();}
 $('footerStatus').textContent='Requested: '+domain(p.url);renderHistory();
}
function openDirect(p){registerOpen(p);window.open(p.url,'_blank','noopener,noreferrer');}
function openBookmark(b){navigate({view:'destination',name:b.name,url:b.url});openDirect(b);}
function submit(raw){try{const p=normalize(raw);if(!p)return;navigate(p);openDirect(p);}catch(e){toast(e.message||'Invalid website address.');}}
function renderTabs(){
 $('tabs').replaceChildren();
 state.tabs.forEach(t=>{
  const selected=t.id===state.active,p=t.pages[t.cursor];const wrap=element('div','tab');wrap.setAttribute('role','tab');wrap.setAttribute('aria-selected',String(selected));
  const label=element('button','tab-label');label.type='button';label.append(element('span','tab-symbol',p.view==='destination'?'◈':'○'),element('span','',titleForPage(p)));label.addEventListener('click',()=>{state.active=t.id;render();});
  const close=element('button','close-tab','×');close.type='button';close.setAttribute('aria-label','Close '+titleForPage(p));close.addEventListener('click',()=>closeTab(t.id));
  wrap.append(label,close);$('tabs').append(wrap);
 });
}
function renderBookmarks(){
 $('bookmarkCount').textContent=state.bookmarks.length;
 $('quickLinks').replaceChildren();$('sideFavorites').replaceChildren();
 state.bookmarks.forEach((b,i)=>{
  if(i<12){const q=element('button','quick');q.title=b.url;q.append(iconFor(b),element('span','',b.name));q.addEventListener('click',()=>openBookmark(b));$('quickLinks').append(q);}
  if(i<8){const s=element('button','side-fav');s.append(iconFor(b,'mini-favicon'),element('span','',b.name));s.title=b.url;s.addEventListener('click',()=>openBookmark(b));$('sideFavorites').append(s);}
 });
 if(!state.bookmarks.length){$('quickLinks').append(element('div','empty','Add a shortcut to get started.'));}
 const query=$('bookmarkFilter').value.trim().toLowerCase();const matches=state.bookmarks.filter(b=>(b.name+' '+b.url).toLowerCase().includes(query));
 $('bookmarkList').replaceChildren();
 matches.forEach(b=>{
  const row=element('div','list-row');const info=element('button','list-main');info.append(element('strong','',b.name),element('small','',b.url));info.addEventListener('click',()=>openBookmark(b));
  const edit=element('button','row-action','Edit');edit.addEventListener('click',()=>showDialog(b));const remove=element('button','row-action','Remove');remove.addEventListener('click',()=>{state.bookmarks=state.bookmarks.filter(x=>x.id!==b.id);render();toast('Bookmark removed');});
  row.append(iconFor(b),info,edit,remove);$('bookmarkList').append(row);
 });
 if(!matches.length)$('bookmarkList').append(element('div','empty',query?'No matching bookmarks.':'No bookmarks yet.'));
}
function renderHistory(){
 const query=$('historyFilter').value.trim().toLowerCase();const matches=state.history.filter(b=>(b.name+' '+b.url).toLowerCase().includes(query));
 $('historyList').replaceChildren();
 matches.forEach(b=>{
  const row=element('div','list-row');const info=element('button','list-main');info.append(element('strong','',b.name),element('small','',domain(b.url)+' · '+new Date(b.at).toLocaleString()));info.addEventListener('click',()=>openBookmark(b));
  const remove=element('button','row-action','Remove');remove.addEventListener('click',()=>{state.history=state.history.filter(x=>x.id!==b.id);save();renderHistory();});row.append(iconFor(b),info,remove);$('historyList').append(row);
 });
 if(!matches.length)$('historyList').append(element('div','empty',query?'No matching history.':'No links opened yet.'));
}
function render(){
 save();renderTabs();
 const p=page(),t=tab();const a=accents[state.accent]||accents.lavender;
 ['--accent','--accent-ink','--radial'].forEach((key,i)=>document.documentElement.style.setProperty(key,a[i]));
 document.querySelector('.body').classList.toggle('sidebar-collapsed',!state.sidebar);
 document.querySelectorAll('[data-view]').forEach(x=>x.classList.toggle('active',x.dataset.view===p.view));
 document.querySelectorAll('.view').forEach(x=>x.classList.add('hidden'));($(p.view+'View')||$('homeView')).classList.remove('hidden');
 $('back').disabled=t.cursor===0;$('forward').disabled=t.cursor===t.pages.length-1;
 $('address').value=p.view==='destination'?p.url:p.view==='home'?'':titleForPage(p);
 $('star').disabled=p.view!=='destination';const saved=p.url&&state.bookmarks.some(b=>sameUrl(b.url,p.url));$('star').classList.toggle('saved',!!saved);$('star').textContent=saved?'★':'☆';
 if(p.view==='destination'){
  $('destinationTitle').textContent=p.name;$('destinationUrl').textContent=p.url;$('destinationIcon').textContent=symbol(p.name);$('openLink').href=p.url;$('saveDestination').textContent=saved?'Remove bookmark':'Save bookmark';
 }
 $('engine').value=state.engine;$('remember').checked=state.remember;
 document.querySelectorAll('[data-accent]').forEach(b=>{b.classList.toggle('selected',state.accent===b.dataset.accent);b.setAttribute('aria-pressed',String(state.accent===b.dataset.accent));});
 renderBookmarks();renderHistory();$('footerStatus').textContent='Ready — direct navigation';
}
function showDialog(b=null){editingId=b?.id||null;$('dialogTitle').textContent=b?'Edit bookmark':'Add bookmark';$('bookmarkName').value=b?.name||'';$('bookmarkUrl').value=b?.url||'';$('dialogError').textContent='';$('bookmarkDialog').showModal();$('bookmarkName').focus();}
function toggleBookmark(){
 const p=page();if(p.view!=='destination')return;
 const b=state.bookmarks.find(x=>sameUrl(x.url,p.url));
 if(b){state.bookmarks=state.bookmarks.filter(x=>x.id!==b.id);toast('Bookmark removed');}
 else{state.bookmarks.push({id:id(),name:p.name,url:p.url});toast('Bookmark saved');}
 render();
}
$('addressForm').addEventListener('submit',e=>{e.preventDefault();submit($('address').value);});
$('searchForm').addEventListener('submit',e=>{e.preventDefault();submit($('search').value);$('search').value='';});
$('newTab').onclick=addTab;$('back').onclick=()=>step(-1);$('forward').onclick=()=>step(1);$('home').onclick=()=>goView('home');$('menu').onclick=()=>goView('settings');
$('toggleSidebar').onclick=()=>{if(matchMedia('(max-width: 600px)').matches){document.querySelector('.body').classList.toggle('mobile-sidebar');}else{state.sidebar=!state.sidebar;render();}};
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}catch{toast('Fullscreen is unavailable.');}};
document.querySelectorAll('[data-view]').forEach(x=>x.onclick=()=>goView(x.dataset.view));
$('star').onclick=toggleBookmark;$('saveDestination').onclick=toggleBookmark;
$('openLink').addEventListener('click',()=>{const p=page();if(p.view==='destination')registerOpen(p);});
$('addFavorite').onclick=()=>showDialog();$('addBookmark').onclick=()=>showDialog();
$('closeDialog').onclick=$('cancelDialog').onclick=()=>$('bookmarkDialog').close();
$('bookmarkForm').addEventListener('submit',e=>{
 e.preventDefault();
 try{
  const name=$('bookmarkName').value.trim();if(!name)throw Error('Enter a name.');const p=normalize($('bookmarkUrl').value,false);if(!p)throw Error('Enter a valid website.');
  const others=state.bookmarks.filter(b=>b.id!==editingId);if(others.some(b=>sameUrl(b.url,p.url)))throw Error('This website is already bookmarked.');
  if(editingId){const current=state.bookmarks.find(b=>b.id===editingId);if(current){Object.assign(current,{name,url:p.url});current.icon=symbol(name);}}
  else state.bookmarks.push({id:id(),name,url:p.url});
  $('bookmarkDialog').close();render();toast('Bookmark saved');
 }catch(e){$('dialogError').textContent=e.message||'Invalid website address.';}
});
$('bookmarkFilter').oninput=renderBookmarks;$('historyFilter').oninput=renderHistory;
$('clearHistory').onclick=()=>{if(!state.history.length)return;if(confirm('Clear all Velvet link history?')){state.history=[];save();renderHistory();toast('Link history cleared');}};
$('engine').onchange=()=>{state.engine=$('engine').value;save();toast('Search engine updated');};
$('remember').onchange=()=>{state.remember=$('remember').checked;save();toast(state.remember?'History enabled':'History disabled');};
document.querySelectorAll('[data-accent]').forEach(x=>x.onclick=()=>{state.accent=x.dataset.accent;render();});
$('reset').onclick=()=>{if(confirm('Reset your Velvet workspace? This removes all saved tabs, history, and bookmarks.')){state=defaults();render();toast('Workspace reset');}};
document.addEventListener('keydown',e=>{if(e.altKey&&e.key.toLowerCase()==='l'){e.preventDefault();$('address').focus();$('address').select();}if(e.altKey&&e.key.toLowerCase()==='t'){e.preventDefault();addTab();}});
render();
