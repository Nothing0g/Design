(()=>{
'use strict';
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)],root=document.documentElement;
const reduced=matchMedia('(prefers-reduced-motion: reduce)'),desktop=matchMedia('(hover:hover) and (pointer:fine) and (min-width: 800px)');
const gs=window.gsap,animated=()=>gs&&!reduced.matches;
if(gs)gs.registerPlugin(Flip,SplitText,ScrollTrigger);
let lenis;
function scrolling(){
 lenis?.destroy();lenis=null;
 if(!animated()||!window.Lenis)return;
 lenis=new Lenis({anchors:true,lerp:.115,syncTouch:false,smoothWheel:true,autoRaf:false,prevent:el=>!!el.closest?.('dialog,input,select,[data-lenis-prevent],.contents,pre')});
 lenis.on('scroll',ScrollTrigger.update);
}
scrolling();reduced.addEventListener('change',scrolling);
gs?.ticker.add(time=>lenis?.raf(time*1000));
for(const a of all('#links a')){
 const label=a.textContent;
 a.innerHTML='<span class="roll">'+label+'</span><span class="roll-shadow" aria-hidden="true">'+label+'</span>';
}
const theme=$('#theme'),menu=$('#menu'),dock=$('#dock'),picker=$('#picker'),browse=$('#browse'),mast=$('#mast');
function syncTheme(){theme.setAttribute('aria-label',root.dataset.theme==='dark'?'Switch to Day mode':'Switch to Night mode')}
let switching;
theme.onclick=e=>{
 const next=root.dataset.theme==='dark'?'light':'dark';
 const apply=()=>{
  root.dataset.theme=next;
  syncTheme();
  try{localStorage.setItem('air-theme',next)}catch{}
 };
 if(reduced.matches||!document.startViewTransition){apply();return}
 switching?.skipTransition();
 const box=theme.getBoundingClientRect();
 const pointer=e.detail>0||!!e.pointerType;
 const x=pointer?e.clientX:box.left+box.width/2;
 const y=pointer?e.clientY:box.top+box.height/2;
 const reach=Math.hypot(Math.max(x,innerWidth-x),Math.max(y,innerHeight-y));
 root.style.setProperty('--origin',x+'px '+y+'px');
 root.style.setProperty('--reach',(Math.ceil(reach)+2)+'px');
 root.classList.add('changing-sky');
 const transition=document.startViewTransition(apply);
 switching=transition;
 transition.ready.catch(()=>{});
 transition.finished.finally(()=>{
  if(switching!==transition)return;
  switching=null;
  root.classList.remove('changing-sky');
  root.style.removeProperty('--origin');
  root.style.removeProperty('--reach');
 });
};
syncTheme();
function toggle(menuButton,open){menuButton.setAttribute('aria-expanded',open);if(menuButton===menu){mast.classList.toggle('expanded',open);return}
 picker.hidden=!open;if(open&&animated())gs.fromTo(picker,{y:10,opacity:0,scale:.96},{opacity:1,y:0,scale:1,duration:.3,overwrite:true,ease:'power3.out'});
}
for(const el of [browse,menu])el.onclick=()=>toggle(el,el.getAttribute('aria-expanded')!=='true');
document.addEventListener('click',e=>{
 if(!e.target.closest('#menu'))toggle(menu,false);
 if(!e.target.closest('#browse'))toggle(browse,false);
});
const controls=all('#dock .rail > *'),rail=$('#dock .rail'),homePage=!!$('#hero');
const tabs=all('.contents a').map(a=>[a,document.getElementById(a.hash.slice(1))]).filter(pair=>pair[1]);
const sections=homePage?['hero','projects','experience','about','contact'].map((id,i)=>[$('#'+id),controls[i===4?5:i]]):[];
const fades=[$('#links'),$('#find'),menu];
let reading,shown,activeLink;
const tip=document.createElement('span');
tip.id='dock-tip';tip.hidden=true;tip.setAttribute('aria-hidden','true');
document.body.append(tip);
let tipWidth=0,tipHeight=0;
function clearTip(){tip.hidden=true}
function followIcon(e){
 const button=e.target.closest('a,button');
 if(!button||e.pointerType!=='mouse')return clearTip();
 const name=button.getAttribute('aria-label');
 if(tip.hidden||name!==tip.textContent){
  tip.textContent=name;tip.hidden=false;
  tipWidth=tip.offsetWidth;tipHeight=tip.offsetHeight;
  if(!reduced.matches)tip.animate([{opacity:.45,translate:'0 3px'},{opacity:1,translate:'0 0'}],{duration:125});
 }
 const x=e.clientX+tipWidth+24<root.clientWidth?e.clientX+15:e.clientX-15-tipWidth;
 const y=Math.min(e.clientY+12,innerHeight-tipHeight-6);
 tip.style.transform='translate3d('+Math.max(6,x)+'px,'+y+'px,0)';
}
rail.addEventListener('pointermove',followIcon);
rail.addEventListener('pointerover',followIcon);
rail.addEventListener('pointerleave',clearTip);
rail.addEventListener('pointercancel',clearTip);
addEventListener('pagehide',clearTip);

// Hover controls the temporary preview and the Projects popover.
let projectDelay;
function cancelPreview(){clearTimeout(projectDelay)}
function endPeek(){
 clearTip();
 cancelPreview();
 if(!dock.classList.contains('peek'))return;
 dock.classList.remove('peek');
 if(!picker.matches(':focus-within'))toggle(browse,false);
}
function peek(e){
 if(e.pointerType!=='mouse'||dock.classList.contains('peek'))return;
 dock.classList.add('peek');
}
rail.addEventListener('pointerenter',peek);
rail.addEventListener('pointermove',peek);
browse.addEventListener('pointerenter',e=>{
 if(e.pointerType!=='mouse'||!picker.hidden)return;
 cancelPreview();
 projectDelay=setTimeout(()=>{
  if(dock.classList.contains('peek')&&browse.matches(':hover'))toggle(browse,true);
 },180);
});
browse.addEventListener('pointerleave',cancelPreview);
browse.addEventListener('pointerdown',cancelPreview);
rail.addEventListener('pointerover',e=>{
 if(e.pointerType==='mouse'&&e.target.closest('a,button')&&!browse.contains(e.target))toggle(browse,false);
});
dock.addEventListener('pointerleave',endPeek);
addEventListener('pagehide',endPeek);
addEventListener('blur',endPeek);
dock.addEventListener('focusout',()=>requestAnimationFrame(()=>{
 if(!dock.contains(document.activeElement)){toggle(browse,false);queueTravel()}
}));
dock.addEventListener('keydown',e=>{
 const idx=controls.indexOf(e.target);
 if(idx>=0&&['ArrowLeft','ArrowRight'].includes(e.key)){
  e.preventDefault();
  const items=controls.filter(c=>!c.hidden);
  items[(items.indexOf(e.target)+(e.key==='ArrowLeft'?-1:1)+items.length)%items.length].focus({preventScroll:true});
 }else if(e.target===browse&&['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();toggle(browse,true);picker.querySelector('a').focus();
 }else if(picker.contains(e.target)&&['ArrowDown','ArrowUp','Home','End'].includes(e.key)){
  e.preventDefault();const items=all('#picker a'),n=items.length;
  const next=e.key==='Home'?0:e.key==='End'?n-1:(items.indexOf(e.target)+(e.key==='ArrowDown'?1:-1)+n)%n;
  items[next].focus();
 }
});
const strip=$('.contents .frame'),bar=strip?.parentElement;
let centerTab=()=>{};
if(strip){
 const arrow=(direction,label,symbol)=>{
  const button=document.createElement('button');
  button.type='button';button.setAttribute('aria-label',label);button.textContent=symbol;
  button.onclick=()=>strip.scrollBy({left:direction*strip.clientWidth*.76,behavior:reduced.matches?'instant':'smooth'});
  return button;
 };
 const prev=arrow(-1,'Show previous sections','‹'),next=arrow(1,'Show more sections','›');
 bar.prepend(prev);bar.append(next);
 function edges(){
  prev.disabled=strip.scrollLeft<1;
  next.disabled=strip.scrollLeft+strip.clientWidth>=strip.scrollWidth-1;
 }
 centerTab=a=>{
  if(!a||!bar.classList.contains('overflowing'))return;
  strip.scrollTo({left:a.offsetLeft+(a.offsetWidth-strip.clientWidth)/2,behavior:reduced.matches?'instant':'smooth'});
 };
 function fit(){
  bar.classList.remove('overflowing');
  const overflow=strip.scrollWidth>strip.clientWidth+1;
  bar.classList.toggle('overflowing',overflow);
  prev.hidden=next.hidden=!overflow;
  edges();centerTab(strip.querySelector('[aria-current]'));
 }
 strip.addEventListener('scroll',edges,{passive:true});
 strip.addEventListener('focusin',e=>{if(e.target.matches(':focus-visible'))centerTab(e.target)});
 new ResizeObserver(fit).observe(bar);
 document.fonts.ready.then(fit);fit();
}
const report=$('.pdf-frame'),stage=$('.arm-stage');
let lastTravel=scrollY,lowered=false;
function readingSpace(y,screen){
 // Avoid the embedded viewer and hide the rail on downward reading passes.
 const crosses=el=>{
  if(!el)return false;
  const r=el.getBoundingClientRect();
  return r.top<screen-8&&r.bottom>screen-98;
 };
 const blocked=crosses(report)||crosses(stage);
 if(y<lastTravel-5||y<60||y+screen>=root.scrollHeight-25){
  lowered=false;lastTravel=y;
 }else if(y>lastTravel+8){
  lowered=!!document.elementFromPoint(innerWidth*.56,Math.max(0,screen-102))?.closest('.chapter,.gallery,.abstract,.opening');
  lastTravel=y;
 }
 root.classList.toggle('reading-copy',lowered&&!blocked);
 return blocked;
}
addEventListener('pointermove',e=>{
 if(lowered&&e.pointerType==='mouse'&&e.clientY>innerHeight-24){
  lowered=false;root.classList.remove('reading-copy');
 }
},{passive:true});
function track(){
 const y=scrollY,screen=innerHeight,next=y>(reading?22:58);
 if(next!==reading){
  reading=next;
  root.classList.toggle('reading',reading);
  toggle(menu,false);
  for(const el of fades)el.inert=reading;
 }
 const blocked=readingSpace(y,screen);
 const visible=(!homePage||reading)&&(!blocked||dock.matches(':has(:focus-visible)'));
 if(shown!==visible){
  shown=visible;
  if(!visible){toggle(browse,false);endPeek()}
  dock.inert=!visible;dock.setAttribute('aria-hidden',String(!visible));
  root.classList.toggle('docked',visible);
  if(visible&&animated())gs.fromTo(controls,{y:8},{y:0,duration:.35,stagger:.018,ease:'power3.out',overwrite:'auto',clearProps:'transform'});
 }
 $('#progress').style.transform='scaleX('+Math.min(1,Math.max(0,y/Math.max(1,root.scrollHeight-screen)))+')';
 for(const [a,b] of tabs){
  const r=b.getBoundingClientRect(),active=r.top<screen*.4&&r.bottom>screen*.4;
  if(active&&!a.hasAttribute('aria-current')){a.setAttribute('aria-current','location');centerTab(a)}
  if(!active)a.removeAttribute('aria-current');
 }
 let current=homePage?controls[0]:document.body.classList.contains('resume')?controls[4]:browse;
 for(const [section,link] of sections)if(section.getBoundingClientRect().top<screen*.38)current=link;
 if($('#contact').getBoundingClientRect().top<screen*.42||y+screen>=root.scrollHeight-6)current=controls[5];
 if(current!==activeLink){
  activeLink?.removeAttribute('aria-current');current.setAttribute('aria-current','location');activeLink=current;
 }
}
let queued=false;
function queueTravel(){if(queued)return;queued=true;requestAnimationFrame(()=>{queued=false;track()})}
addEventListener('scroll',queueTravel,{passive:true});addEventListener('resize',queueTravel);addEventListener('pageshow',track);


let copied;
$('#copy').onclick=async()=>{
 const copy=$('#copy');copy.classList.remove('done');
 try{await navigator.clipboard.writeText($('.email').href.slice(7));copy.classList.add('done');$('#notice').textContent='Email copied'}
 catch{const r=document.createRange();r.selectNodeContents($('.email'));getSelection().removeAllRanges();getSelection().addRange(r);$('#notice').textContent='Email selected'}
 clearTimeout(copied);copied=setTimeout(()=>{copy.classList.remove('done');$('#notice').textContent=''},2100)
};
const url=p=>p.caseUrl||'projects.html?project='+p.id;
const illustrations=['latch','fork','gears','arm','spoiler','bevel','sun'];
const names=['Battery door latch','Production planning','Gear contact analysis','Suspension arm','Rear car spoiler','Differential gear assembly','Planetary gear system'];
const cover=i=>projects[i].id==='bike-suspension'?projects[i].cover:'art/'+illustrations[i]+'.jpg';
const viewer=$('#viewer'),sheet=$('.sheet'),lookup=$('#lookup'),query=$('#lookup input');
function show(dialog){
 clearTip();
 if(!dialog.open)dialog.showModal();
 if(animated())gs.fromTo(dialog,{opacity:0,y:14},{opacity:1,y:0,ease:'power3.out',duration:.32,overwrite:true});
}
for(const el of [viewer,lookup]){
 el.querySelector('button').onclick=()=>el.close();
 el.onclick=e=>{if(e.target===el)el.close()};
}
const home=$('#selection')?'':'index.html';
const searchData=[...projects.map(p=>[p.title,url(p),p.tools.join(' ')+' '+p.summary+' '+p.category]),['Projects','projects.html','work'],['Experience',home+'#experience','NTPC DRDO SSPL Engineers India EIL turbine cryogenic research internship certificate'],['About me',home+'#about','DTU university'],['Capabilities',home+'#skills','tools skills'],['Recognition',home+'#achievements','achievement'],['Résumé','resume.html','resume pdf download education'],['Contact','#contact','email github linkedin']];
function resultCount(field){
 const status=document.createElement('output');
 status.className='match-count';
 status.setAttribute('aria-live','polite');
 field.after(status);
 return (active,count)=>{
  const label=active?count+(count===1?' match':' matches'):'';
  if(status.textContent!==label)status.textContent=label;
  status.hidden=!active;
 };
}
const searchCount=resultCount(query);
function search(){
 const q=query.value.toLowerCase().trim();
 const matches=searchData.filter(([name,,desc])=>(name+' '+desc).toLowerCase().includes(q));
 searchCount(!!q,matches.length);
 if(!matches.length&&$('.results p'))return;
 $('.results').innerHTML=matches.map(([name,url])=>'<a href="'+url+'">'+name+'</a>').join('')||'<p>No matches. Try a different term or discipline.</p>';
 $('.results').scrollTop=0;
}
query.oninput=search;query.onkeydown=e=>{if(['Enter','ArrowDown'].includes(e.key)){e.preventDefault();const a=$('.results a');if(e.key==='Enter')a?.click();else a?.focus()}};
lookup.addEventListener('click',e=>{if(e.target.closest('a'))lookup.close()});
function openSearch(){query.value='';search();show(lookup);query.focus()}
$('#find').onclick=$('#dock-search').onclick=openSearch;
document.addEventListener('keydown',e=>{
 if(e.key==='Escape'&&!$('dialog[open]')){
  for(const b of [menu,browse])if(b.getAttribute('aria-expanded')==='true'){toggle(b,false);b.focus()}
 }
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!viewer.open){e.preventDefault();if(lookup.open)lookup.close();else openSearch()}
});
function modal(title,body,file){
 $('#viewer .dialog-tools span').textContent=title;
 const a=$('#viewer .dialog-tools a');a.hidden=!file;if(file)a.href=file;
 sheet.innerHTML=body;show(viewer);sheet.scrollTop=0;
}
all('.certificate').forEach(b=>b.onclick=()=>modal(b.dataset.name,'<img class="paper" src="'+b.querySelector('img').src+'" alt="Internship certificate">',b.dataset.pdf));
function detail(){
 markProject();
 const p=projects.find(p=>p.id===new URLSearchParams(location.search).get('project'));
 if(!p){if(viewer.open)viewer.close();return}
 if(p.caseUrl){location.replace(p.caseUrl);return}
 modal(p.category,'<article><h2>'+p.title+'</h2><p>'+p.summary+'</p><strong>'+p.tools.join(' · ')+'</strong></article><img src="'+p.cover+'" alt="'+p.title+'"><article><ul>'+p.highlights.map(t=>'<li>'+t+'</li>').join('')+'</ul><p>'+p.scope+'</p></article>');
 if(p.id==='planetary'){
  const aside=document.createElement('div');aside.className='demo';
  aside.innerHTML='<div class="drive">'+['carrier','ring','planets','sun'].map(k=>'<img class="'+k+'" src="assets/drive/'+k+'.webp" alt="">').join('')+'</div><label>Assembly progress<input type="range" min="0" max="100" value="0"><output>0%</output></label>';
  const slider=aside.querySelector('input');
  slider.oninput=()=>{aside.style.setProperty('--gap',1-slider.value/100);aside.querySelector('output').value=slider.value+'%'};
  sheet.querySelector('article').after(aside);
 }
}
viewer.onclose=()=>{
 sheet.replaceChildren();
 if(new URLSearchParams(location.search).has('project')){
  if(history.state?.detail)history.back();else {history.replaceState(null,'',location.pathname);markProject()}
 }
};
const gallery=$('.gallery'),library=$('#library');
function openProject(e,p){
 if(!library||p.caseUrl||e.ctrlKey||e.metaKey||e.shiftKey)return;
 e.preventDefault();history.pushState({detail:true},'',url(p));detail()
}
projects.forEach((p,i)=>{
 const a=document.createElement('a');a.href=url(p);a.textContent=names[i];a.onclick=e=>openProject(e,p);picker.append(a);
});
function markProject(){
 const id=new URLSearchParams(location.search).get('project');
 for(const link of picker.querySelectorAll('a')){
  const target=new URL(link.href);
  const current=target.pathname===location.pathname&&target.searchParams.get('project')===id;
  if(current)link.setAttribute('aria-current','page');
  else link.removeAttribute('aria-current');
 }
}
markProject();
if(gallery){
 const input=$('.filterbar input'),[filter,sort]=all('.filterbar select');
 const filterCount=library&&resultCount(input);
 const nodes=projects.map((p,i)=>{
  const a=document.createElement('a');a.href=url(p);a.className='entry';
  a.innerHTML='<div class="picture"><img loading="lazy" src="'+cover(i)+'" alt=""></div><div class="caption"><small>'+p.category+' <span class=format-label>'+(p.caseUrl?'Case study':'Brief summary')+'</span></small><h3>'+(library?p.title:names[i])+'</h3>'+(library?'<p>'+p.summary+'</p>':'')+'</div>';
  const image=a.querySelector('img');
  if(!image.complete){
   const picture=image.parentElement;
   picture.classList.add('waiting');
   const ready=()=>picture.classList.remove('waiting');
   image.onload=()=>image.decode?image.decode().then(ready,ready):ready();
   image.onerror=ready;
  }
  a.onclick=e=>openProject(e,p);return a;
 });
 const view=$('#layout');
 let transition;
 function render(change=false){
  transition?.progress(1);
  const state=animated()&&gallery.childElementCount&&Flip.getState(nodes.filter(n=>n.isConnected));
  if(change){
   const label=gallery.classList.toggle('list')?'Grid view':'List view';
   view.title=label;view.setAttribute('aria-label',label);
  }
  const rows=library?projects.filter(p=>(!filter.value||p.filter===filter.value)&&[p.title,p.summary,p.category,...p.tools].join(' ').toLowerCase().includes(input.value.trim().toLowerCase())):projects.filter(p=>p.featured);
  if(sort?.value==='Title')rows.sort((a,b)=>a.title.localeCompare(b.title));
  if(sort?.value==='Newest')rows.sort((a,b)=>(b.sortOrder||0)-(a.sortOrder||0));
  const active=rows.map(p=>nodes[projects.indexOf(p)]);
  if(library)filterCount(!!(filter.value||input.value.trim()),active.length);
  if(!active.length&&gallery.querySelector('.nothing'))return;
  gallery.replaceChildren(...active);
  if(!active.length){gallery.innerHTML='<div class="nothing">No matches. Try a different term or discipline. <button>Clear filters</button></div>';$('.nothing button').onclick=()=>{input.value=filter.value='';render();input.focus()}}
  if(state&&active.length)transition=Flip.from(state,{targets:active,scale:true,duration:.52,ease:'power3.inOut',onEnter:els=>gs.fromTo(els,{opacity:0,y:14},{opacity:1,y:0,duration:.3,clearProps:'opacity,transform'}),onComplete:()=>ScrollTrigger.refresh()});
  track();
 }
 if(library){input.oninput=filter.onchange=sort.onchange=()=>render();addEventListener('popstate',detail)}
 view.onclick=()=>render(true);render();if(library)detail();
}
track();
// The tip stays exactly on the pointer. Only the wings and action badge ease.
function setupCursor(){
 const fine=matchMedia('(hover:hover) and (pointer:fine) and (forced-colors:none)');
 const cursor=document.createElement('div');
 cursor.id='air-pointer';
 cursor.setAttribute('aria-hidden','true');
 cursor.innerHTML=`
  <svg class="glider" viewBox="0 0 30 30">
   <path d="M2 2 26 13 15 15 12 26Z" fill="#132944" stroke="white" stroke-width="1.7" stroke-linejoin="round"/>
   <path d="M4 4 15 15 12 23Z" fill="#689ee0"/>
  </svg>
  <div class="badge">
   <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
    <path class="open" d="M5 19 19 5M6 5h13v13"/>
    <path class="inspect" d="M4 12h16M12 4v16"/>
    <path class="save" d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/>
    <path class="send" d="M3 5h18v14H3zM3 6l9 7 9-7"/>
   </svg>
  </div><div class="ping"></div>`;
 document.body.append(cursor);
 const glider=cursor.querySelector('.glider'),ping=cursor.querySelector('.ping');
 let x=0,y=0,t=0,visible=false,frame=0,settle;
 function hide(){
  if(!visible)return;
  visible=false;
  root.classList.remove('custom-pointer');
  cursor.classList.remove('down');
  clearTimeout(settle);
  glider.style.removeProperty('rotate');
 }
 function update(target){
  if(!target||!fine.matches||reduced.matches||$('dialog[open]')||
   target.closest('input,textarea,select,[contenteditable],iframe,object,embed,video,#arm-model'))return hide();
  const link=target.closest('a,button,summary,[role=button]');
  let mode=target.closest('.sky')?'flight':'default';
  if(link){
   if(link.matches('[download]'))mode='save';
   else if(link.matches('.entry,.download-card'))mode='open';
   else if(link.matches('.certificate'))mode='inspect';
   else if(link.matches('.email'))mode='send';
   else mode='link';
  }
  if(cursor.dataset.mode!==mode)cursor.dataset.mode=mode;
  if(!visible){root.classList.add('custom-pointer');visible=true}
 }
 function move(e){
  if(e.pointerType!=='mouse')return hide();
  const now=performance.now(),dx=e.clientX-x,dy=e.clientY-y;
  const bank=visible?Math.max(-24,Math.min(24,(dx-dy)*18/Math.max(8,now-t))):0;
  x=e.clientX;y=e.clientY;t=now;
  update(e.target);
  if(!visible)return;
  cursor.style.transform='translate3d('+x+'px,'+y+'px,0)';
  if(cursor.dataset.mode==='flight'){
   glider.style.rotate=bank+'deg';
   clearTimeout(settle);
   settle=setTimeout(()=>glider.style.removeProperty('rotate'),90);
  }
 }
 document.addEventListener('pointermove',move,{passive:true});
 document.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='mouse')return hide();
  if(!visible)return;
  cursor.classList.add('down');
  ping.animate([{transform:'scale(.25)',opacity:.85},{transform:'scale(1.25)',opacity:0}],{duration:420,easing:'ease-out'});
 });
 document.addEventListener('pointerup',()=>cursor.classList.remove('down'));
 document.addEventListener('pointerout',e=>{if(!e.relatedTarget)hide()});
 document.addEventListener('pointercancel',hide);
 document.addEventListener('visibilitychange',hide);
 addEventListener('blur',hide);
 addEventListener('pagehide',hide);
 fine.addEventListener('change',hide);
 reduced.addEventListener('change',hide);
 addEventListener('scroll',()=>{
  if(!visible||frame)return;
  frame=requestAnimationFrame(()=>{frame=0;if(visible)update(document.elementFromPoint(x,y))});
 },{passive:true});
}
setupCursor();
// Separate tracking and visibility transforms make quick direction changes interruptible.
if(gs){
 const outer=$('#preview'),face=$('#preview img');
 const quick=key=>gs.quickTo(outer,key,{duration:.4,ease:'power3.out'});
 const x=quick('x'),y=quick('y'),tilt=quick('rotation');
 let active;
 function hide(){if(!active)return;active=null;gs.to(face,{autoAlpha:0,scale:.88,duration:.21,ease:'power2.in',overwrite:true})}
 document.addEventListener('pointermove',e=>{
  const row=e.target.closest('.list .entry,.certificate');
  if(!row||!desktop.matches||reduced.matches||e.pointerType==='touch'||$('dialog[open]'))return hide();
  const w=outer.offsetWidth,h=outer.offsetHeight;
  let l=e.clientX+w+64<innerWidth?e.clientX+42:e.clientX-w-42;
  l=Math.min(innerWidth-w-24,Math.max(24,l));const t=Math.max(24,Math.min(innerHeight-h-24,e.clientY-h*.5));
  if(active!==row){
   if(!active)gs.set(outer,{x:l,y:t});active=row;face.src=row.querySelector('img').src;
   gs.fromTo(face,{autoAlpha:0,scale:.86},{autoAlpha:1,scale:1,ease:'power3.out',duration:.38,overwrite:true});
  }
  x(l);y(t);tilt(Math.max(-5,Math.min(5,e.movementX*.28)))
 });
 document.addEventListener('pointerout',e=>{if(active&&!active.contains(e.relatedTarget))hide()});
 window.addEventListener('scroll',hide,{passive:true});document.addEventListener('click',hide);
 all('.solid,.entry').forEach(el=>{
  const image=el.querySelector('.picture'),target=image||el;
  el.onpointermove=e=>{
   if(!desktop.matches||reduced.matches||el.closest('.list'))return;
   const r=el.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5,y=(e.clientY-r.top)/r.height-.5;
   gs.to(target,{...(image?{rotationY:x*5,rotationX:-y*5}:{x:x*12,y:y*9}),duration:.38,overwrite:'auto',ease:'power3.out'});
  };
  el.onpointerleave=()=>gs.to(target,{rotationX:0,rotationY:0,x:0,y:0,duration:.4,overwrite:'auto',clearProps:'transform'});
 });
}
if(!animated())return;
const split=SplitText.create($('h1'),{type:'words',tag:'span',wordsClass:'word',aria:'auto'});
if($(".sky"))$("h1").setAttribute("aria-label","Shubham Kumar"); const tl=gs.timeline({defaults:{ease:'power3.out'}});
tl.from(split.words,{yPercent:17,opacity:.2,duration:.7,stagger:.055,clearProps:'all'},0);
if($('.sky')){
 tl.from('.landscape',{clipPath:'inset(0 0 98% 0)',duration:.86,ease:'expo.inOut',clearProps:'clipPath'},0)
 .from('.opening-text > :not(h1)',{opacity:0,y:17,stagger:.055,duration:.62,clearProps:'all'},.14);
 gs.to('.landscape',{yPercent:13,ease:'none',scrollTrigger:{trigger:'.sky',start:'top top',end:'bottom top',scrub:true}});
}
if($('.cover'))tl.from('.cover',{clipPath:'inset(0 100% 0 0)',duration:.86,ease:'expo.inOut',clearProps:'clipPath'},0);
const observer=new IntersectionObserver(entries=>entries.forEach(e=>{
 if(!e.isIntersecting)return;observer.unobserve(e.target);
 if(reduced.matches||e.boundingClientRect.top<innerHeight*.48||document.getElementById(location.hash.slice(1))?.contains(e.target))return;
 gs.from(e.target,{opacity:.18,y:18,duration:.6,ease:'power3.out',clearProps:'transform,opacity'});
}));
all('.section-head,.placement,.skill-line,.heading,.experience-card,.project-card,.gallery .caption').forEach(node=>observer.observe(node));
})();

