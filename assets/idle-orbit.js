// Idle camera movement is independent of the mechanical drive speed.
window.idleOrbit=function(stage,advance,button){
 const motion=matchMedia('(prefers-reduced-motion: reduce)');
 const held=new Set();
 let active=false,enabled=!motion.matches,frame=0,last=0,wake=0,started=0;
 function stop(){
  cancelAnimationFrame(frame);clearTimeout(wake);
  frame=last=wake=started=0;
 }
 function resume(){
  if(!enabled||!active||document.hidden||held.size||frame||wake)return;
  frame=requestAnimationFrame(tick);
 }
 function tick(t){
  frame=0;
  if(!started)started=t;
  const dt=last?Math.min(50,t-last):0;
  last=t;
  if(dt)advance(dt*.000105*Math.min(1,(t-started)/450));
  resume();
 }
 function rest(){
  stop();
  if(enabled&&!held.size)wake=setTimeout(()=>{wake=0;resume()},360);
 }
 function down(e){held.add(e.pointerId);stop()}
 function up(e){if(held.delete(e.pointerId))rest()}
 stage.addEventListener('pointerdown',down,true);
 for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,up,true);
 for(const name of ['wheel','input','keydown','click'])stage.addEventListener(name,rest,{capture:true,passive:true});
 window.addEventListener('blur',()=>{held.clear();rest()});
 document.addEventListener('visibilitychange',()=>{held.clear();document.hidden?stop():resume()});
 new IntersectionObserver(([entry])=>{active=entry.isIntersecting;active?resume():stop()}).observe(stage);
 function set(on){
  enabled=on;stop();
  if(button){
   button.textContent=on?'Pause orbit':'Orbit';
   button.setAttribute('aria-pressed',String(on));
  }
  resume();
 }
 if(button)button.onclick=()=>set(!enabled);
 motion.addEventListener('change',()=>set(!motion.matches));
 set(enabled);
 return rest;
};
