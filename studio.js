(()=>{
const $=q=>document.querySelector(q),all=q=>Array.from(document.querySelectorAll(q)),html=document.documentElement
const motion=matchMedia('(prefers-reduced-motion:no-preference)')
const animate=(el,vars)=>{if(window.gsap&&motion.matches)gsap.from(el,vars)}
const menu=$('#menu'),links=$('#links'),viewer=$('#viewer'),sheet=$('.sheet')
function expand(open){menu.setAttribute('aria-expanded',open);links.classList.toggle('show',open);menu.textContent=open?'×':'☰'}
menu.onclick=()=>expand(!links.classList.contains('show'))
document.addEventListener('click',e=>{if(!menu.contains(e.target))expand(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&links.classList.contains('show')){expand(false);menu.focus()}})
const theme=$('#theme')
function update(){theme.setAttribute('aria-pressed',html.dataset.theme==='dark')}
theme.onclick=()=>{html.dataset.theme=html.dataset.theme==='dark'?'light':'dark';update();try{localStorage.setItem('portfolio-theme',html.dataset.theme)}catch{}}
update()
let scroll,raf
function wake(){if(!raf&&scroll)raf=requestAnimationFrame(tick)}
function tick(t){raf=0;if(!scroll)return;scroll.raf(t);if(scroll.isScrolling==='smooth')wake()}
function setup(){
 scroll?.destroy();scroll=null
 if(!motion.matches||!window.Lenis)return
 scroll=new Lenis({lerp:.125,autoRaf:false,syncTouch:false,prevent:n=>viewer.open||!!n.closest?.('dialog,[data-lenis-prevent],input,select,.contents,.result-wrap,.schema-wrap')})
 scroll.on('virtual-scroll',wake)
}
setup();motion.addEventListener('change',setup)
function go(top,smooth=true){
 if(scroll){scroll.scrollTo(top,{immediate:!smooth});wake()}
 else window.scrollTo({top,behavior:smooth&&motion.matches?'smooth':'instant'})
}
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(!a||!a.hash||a.origin!==location.origin||a.pathname.replace(/index\.html$/,'')!==location.pathname.replace(/index\.html$/,'')||e.metaKey||e.ctrlKey)return
 const dest=document.getElementById(a.hash.slice(1));if(!dest)return
 e.preventDefault()
 history.pushState(null,'',a.hash)
 go(dest.getBoundingClientRect().top+scrollY-$('#mn').offsetHeight-($('.contents')?.offsetHeight||0))
})
function modal(title,markup,file){
 $('.dialog-tools span').textContent=title
 const pdf=$('.dialog-tools a')
 pdf.hidden=!file
 if(file)pdf.href=file
 sheet.innerHTML=markup
 viewer.showModal();sheet.scrollTop=0
 animate(viewer,{opacity:0,y:15,scale:.985,duration:.34,ease:'power3.out',clearProps:'all'})
}
$('.dialog-tools button').onclick=()=>viewer.close()
viewer.onclick=e=>{if(e.target===viewer)viewer.close()}
viewer.onclose=()=>sheet.replaceChildren()
all('.certificate').forEach(btn=>btn.onclick=()=>modal(btn.dataset.name,'<img class="paper" src="'+btn.querySelector('img').src+'" alt="Internship certificate">',btn.dataset.pdf))
function view(p){
 modal(p.category,`<img class="detail" src="${p.cover}" alt=""><div class="description"><h2>${p.title}</h2><p>${p.summary}</p><ul>${p.highlights.map(s=>'<li>'+s+'</li>').join('')}</ul><strong>${p.tools.join(' · ')}</strong><p>${p.scope||''}</p></div>`)
}
all('.certificate').forEach(button=>{
 button.onpointermove=e=>{
  if(e.pointerType==='touch')return
  const r=button.getBoundingClientRect(),x=(e.clientX-r.left)/r.width-.5
  button.style.setProperty('--cx',x*42+'px')
  button.style.setProperty('--cy',(e.clientY-r.top-r.height/2)*.31+'px')
  button.style.setProperty('--tilt',x*8+'deg')
 }
})
const url=p=>p.caseUrl||'projects.html?project='+p.id
const featured=$('#selection')
if(featured){
 const photo=$('.screen img')
 let current=0
 const names=['Battery door latch','Production planning','Gear contact analysis','Suspension arm']
 projects.slice(0,4).forEach((p,i)=>{
  const a=document.createElement('a');a.href=url(p)
  a.innerHTML='<small>'+p.category+'</small>'+names[i]+'<span>↗</span>'
  featured.append(a)
  if(i===0)a.classList.add('chosen')
  function swap(){
   if(current===i)return
   current=i
   featured.querySelector('.chosen')?.classList.remove('chosen');a.classList.add('chosen')
   photo.src=p.cover;photo.parentElement.href=a.href
   animate(photo,{opacity:.48,scale:1.035,duration:.38,ease:'power2.out',overwrite:true})
  }
  a.onpointerenter=e=>{if(e.pointerType!=='touch')swap()};a.onfocus=swap
 })
}
if($('#library')){
 const grid=$('#library'),search=$('.filterbar input'),[cat,sort]=all('.filterbar select')
 function render(){
  const rows=projects.filter(p=>(!cat.value||p.filter===cat.value)&&[p.title,p.summary,p.category,...p.tools].join(' ').toLowerCase().includes(search.value.trim().toLowerCase()))
  if(sort.value==='Title')rows.sort((a,b)=>a.title.localeCompare(b.title))
  if(sort.value==='Newest')rows.sort((a,b)=>(b.sortOrder||0)-(a.sortOrder||0))
  grid.innerHTML=rows.map(p=>`<a class="work" href="${url(p)}" data-id="${p.id}"><div><img loading="lazy" src="${p.cover}" alt=""></div><article><small>${p.category}</small><h2>${p.title} ↗</h2><p>${p.summary}</p></article></a>`).join('')||'<p>No matches. Try a different term or discipline.</p>'
  if(rows.length)animate(grid.children,{opacity:0,y:9,stagger:.035,duration:.3,clearProps:'transform,opacity'})
  grid.querySelectorAll('a').forEach(a=>a.onclick=e=>{
   const p=projects.find(p=>p.id===a.dataset.id)
   if(p.caseUrl||e.ctrlKey||e.metaKey)return
   e.preventDefault();view(p)
  })
 }
 search.oninput=cat.onchange=sort.onchange=render
 $('#layout').onclick=e=>{e.currentTarget.textContent=grid.classList.toggle('rows')?'Grid view':'List view'}
 render()
 const selected=projects.find(p=>p.id===new URLSearchParams(location.search).get('project'))
 if(selected){if(selected.caseUrl)location.replace(selected.caseUrl);else view(selected)}
}
if(window.IntersectionObserver){
 const observer=new IntersectionObserver(entries=>entries.forEach(entry=>{
  if(!entry.isIntersecting)return
  observer.unobserve(entry.target)
  animate(entry.target,{y:16,opacity:.2,ease:'power3.out',duration:.6,clearProps:'opacity,transform'})
 }),{threshold:0})
 all('.section-label,.placement,.skill-line,.section-head,.workbench').forEach(e=>observer.observe(e))
}
animate('.intro-mech>* , .opening h1,.library h1',{opacity:0,y:14,stagger:.055,duration:.6,ease:'power3.out',clearProps:'opacity,transform'})
 const stage=document.querySelector('#hero'),slider=document.querySelector('.model input')
 if(!stage||!slider)return
 const reduced=matchMedia('(prefers-reduced-motion:reduce)')
 const button=document.querySelector('#assemble'),output=document.querySelector('.model output')
 let value=0,frame=0
 const clamp=x=>Math.min(1,Math.max(0,x))
 let assembly
 if(window.gsap){
  assembly=gsap.timeline({paused:true,defaults:{duration:1,ease:'power1.inOut'}})
  assembly.fromTo('.carrier',{yPercent:10},{yPercent:0},0)
          .fromTo('.planets',{yPercent:-16},{yPercent:0},.07)
          .fromTo('.sun',{yPercent:-32},{yPercent:0},.22)
 }
 function paint(t){
  assembly?.progress(t)
  value=t
  const p=Math.round(t*100)
  stage.querySelector('.drive').style.setProperty('--open',1-t)
  stage.style.setProperty('--annotate',clamp(1-t*3))
  slider.value=p;output.value=String(p).padStart(2,'0')+'%'
  slider.style.setProperty('--fill',p+'%')
  button.querySelector('b').textContent=t>.97?'Explode assembly':reduced.matches?'Assemble':'Scroll to assemble'
  button.firstElementChild.textContent=t>.97?'↑':'↓'
 }
 function sync(){
  frame=0
  if(reduced.matches)return
  const rect=stage.getBoundingClientRect()
  const next=clamp(-rect.top/Math.max(1,stage.offsetHeight-stage.firstElementChild.offsetHeight))
  if(value!==next)paint(next)
 }
 function queue(){if(!frame)frame=requestAnimationFrame(sync)}
 function seek(t,smooth){
  if(reduced.matches)return paint(t)
  go(stage.offsetTop+t*(stage.offsetHeight-stage.firstElementChild.offsetHeight),smooth)
 }
 button.onclick=()=>seek(value>.97?0:1,true)
 slider.oninput=()=>seek(+slider.value/100,false)
 addEventListener('scroll',queue,{passive:true})
 addEventListener('resize',queue)
 reduced.addEventListener('change',()=>{paint(0);queue()})
 paint(0);sync()
})()
