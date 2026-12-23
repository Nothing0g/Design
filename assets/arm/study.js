(()=>{
 const q=s=>document.querySelector(s);
 const plots={
  refined:{mesh:'3.5',stress:'65.735',deformation:'0.40893'},
  baseline:{mesh:'5',stress:'64.735',deformation:'0.40898'}
 };
 const buttons=document.querySelectorAll('.plot-controls button');
 let size='refined',result='stress';
 function refresh(){
  const data=plots[size],stress=result==='stress';
  for(const button of buttons)button.setAttribute('aria-pressed',String(button.dataset.size===size||button.dataset.result===result));
  const path='assets/arm/'+size+'-'+result+'.png';
  q('#plot-file').href=q('#plot-link').href=q('#plot-image').src=path;
  q('#plot-image').alt=(stress?'Peak stress beside the fixed bore':'Maximum deformation at the loaded end')+', '+data.mesh+' mm mesh';
  q('#plot-legend').textContent=data.mesh+' mm mesh · '+(stress?'Peak stress '+data.stress+' MPa · Legend in Pa':'Maximum deformation '+data.deformation+' mm · Scaled view, legend in m');
 }
 for(const b of buttons)b.onclick=()=>{
  size=b.dataset.size||size;
  result=b.dataset.result||result;
  refresh();
 };
 const canvas=q('#arm-model'),controls=q('.arm-stage figcaption'),fallback=q('.arm-stage img'),mesh=q('#mesh');
 if(!window.THREE||typeof armSurface==='undefined'||typeof armResults==='undefined'||typeof armGeometry!=='function')return;
 const T=window.THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-150,150,120,-120,1,900);
 camera.position.z=450;
 let renderer;
 try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})}catch{return}
 const tabs=q('.view-tabs'),key=q('#field-key'),scale=q('#scale'),cut=q('#cut'),probe=q('#probe');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 const group=new T.Group(),base=armGeometry(T,armSurface);
 const bytes=data=>new DataView(Uint8Array.from(atob(data),c=>c.charCodeAt(0)).buffer);
 const nodal=bytes(armResults.nodal),density=bytes(armResults.density);
 const original=base.grid.attributes.position.array.slice();
 const displacements=new Float32Array(original.length);
 const stress=[],deformation=[];
 for(let i=0;i<original.length/3;i++){
  stress.push(nodal.getUint16(i*8,true)/900);
  const xyz=[2,4,6].map(k=>nodal.getInt16(i*8+k,true)/80000);
  displacements.set(xyz,i*3);
  deformation.push(Math.hypot(...xyz));
 }
 base.density=Array.from({length:base.indices.length/12},(_,i)=>density.getUint16(2*i,true)/65535);
 const offset={polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1};
 const metal=new T.MeshPhongMaterial({...offset,color:0x93a7ba,specular:0x333b47,shininess:24});
 // Interpolate the scalar before looking up its colour. Topology is constant per element.
 const field=new T.ShaderMaterial({
  ...offset,uniforms:{topo:{value:false},low:{value:0},high:{value:1}},
  vertexShader:`
   attribute float value;
   varying float fieldValue,shade;
   void main(){
    fieldValue=value;
    vec3 n=normalize(normalMatrix*normal);
    shade=.81+.19*max(0.,dot(n,normalize(vec3(-.3,.5,.9))));
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   uniform bool topo;
   uniform float low,high;
   varying float fieldValue,shade;
   void main(){
    float v=clamp((fieldValue-low)/(high-low),0.,1.);
    vec3 color=clamp(1.5-abs(4.*v-vec3(3.,2.,1.)),0.,1.);
    if(topo)color=v<.4?vec3(1.,.32,.08):v<.6?vec3(.89,.75,.58):vec3(.37,.50,.64);
    gl_FragColor=vec4(color*shade,1.);
   }`
 });
 const body=new T.Mesh(base.shell,metal);
 const lines=new T.LineSegments(base.grid,new T.LineBasicMaterial({color:0x091d37,transparent:true,opacity:.63}));
 lines.visible=false;
 group.add(body,lines);
 scene.add(group,new T.HemisphereLight(0xf2f7ff,0x404762,.57));
 function light(x,y,z,power,color){
  const key=new T.DirectionalLight(color,power);
  key.position.set(x,y,z);scene.add(key);
 }
 light(-4,5,2,.52,0xfff7ed);light(3,2,-2,.87,0xcfeaff);light(2,-1,2,.32,0xb9d6ff);
 let mode='model',factor=25,trimmed,drag,frame=0,last=0;
 let pitch=1.03,yaw=-.38,targetPitch=pitch,targetYaw=yaw;
 const stage=canvas.closest('figure'),expand=q('#expand-arm'),hint=q('.arm-hint');
 const previous=document.createElement('canvas');
 previous.className='arm-previous';previous.hidden=true;
 previous.setAttribute('aria-hidden','true');canvas.after(previous);
 let fade,amount=0,goal=0,zoom=1,panX=0,panY=0;
 function clearFade(){
  fade?.cancel();fade=null;previous.hidden=true;
 }
 function dissolve(){
  if(reduced.matches||!canvas.clientWidth)return;
  // Capture the visible blend on rapid tab switches. The live mesh remains interactive.
  const still=document.createElement('canvas');
  still.width=canvas.width;still.height=canvas.height;
  const ctx=still.getContext('2d');
  renderer.render(scene,camera);
  ctx.drawImage(canvas,0,0);
  if(fade){
   ctx.globalAlpha=Number(getComputedStyle(previous).opacity);
   ctx.drawImage(previous,0,0);
   clearFade();
  }
  previous.width=canvas.width;previous.height=canvas.height;
  previous.getContext('2d').drawImage(still,0,0);
  previous.style.top=canvas.offsetTop+'px';previous.style.height=canvas.clientHeight+'px';
  previous.hidden=false;
  fade=previous.animate([{opacity:1},{opacity:0}],{duration:480,easing:'cubic-bezier(.35,0,.15,1)'});
  fade.onfinish=clearFade;
  key.animate([{opacity:.2},{opacity:1}],{duration:360});
 }
 function draw(now){
  frame=0;
  const dt=last?Math.min(60,now-last):16;
  last=now;
  const ease=reduced.matches?1:1-Math.exp(-dt/(drag?70:105));
  pitch+=(targetPitch-pitch)*ease;
  yaw+=(targetYaw-yaw)*ease;
  if(Math.abs(targetPitch-pitch)+Math.abs(targetYaw-yaw)>.0003)schedule();
  else{pitch=targetPitch;yaw=targetYaw;last=0}
  if(amount!==goal){
   amount+=(goal-amount)*ease;
   if(Math.abs(goal-amount)<.015)amount=goal;else schedule();
   setShape(amount);
  }
  if(camera.zoom!==zoom||camera.position.x!==panX||camera.position.y!==panY){
   const approach=(a,b)=>Math.abs(a-b)<.0005?b:a+(b-a)*ease;
   camera.zoom=approach(camera.zoom,zoom);
   camera.position.x=approach(camera.position.x,panX);
   camera.position.y=approach(camera.position.y,panY);
   camera.updateProjectionMatrix();schedule();
  }
  group.rotation.set(pitch,yaw,-.43,'ZYX');
  renderer.render(scene,camera);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;
  if(!w||!h)return;
  clearFade();
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(w,h,false);
  const width=Math.max(275,202*w/h),height=width*h/w;
  Object.assign(camera,{left:-width/2,right:width/2,top:height*.46,bottom:-height*.54});
  camera.updateProjectionMatrix();schedule();
 }
 function setShape(amount){
  const pos=base.grid.attributes.position,tri=base.shell.attributes.position;
  for(let i=0;i<original.length;i++)pos.array[i]=original[i]+amount*displacements[i];
  base.indices.forEach((id,i)=>tri.setXYZ(i,pos.getX(id),pos.getY(id),pos.getZ(id)));
  pos.needsUpdate=tri.needsUpdate=true;
  base.shell.computeBoundingSphere();base.grid.computeBoundingSphere();
 }
 const fields={
  stress:['von Mises stress','0.032','65.735','MPa'],
  deformation:['Total deformation','0','0.40893','mm']
 };
 function select(next){
  probe.hidden=true;
  if(next!==mode||next==='topology')dissolve();
  goal=next==='deformation'?factor:0;
  mode=next;
  const topo=mode==='topology';
  for(const b of tabs.children)b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
  cut.hidden=!topo;scale.hidden=mode!=='deformation';
  scale.textContent='Scale '+factor+'×';
  const useCut=topo&&cut.getAttribute('aria-pressed')==='true';
  if(useCut&&!trimmed)trimmed=armGeometry(T,armResults.cut,true);
  const geo=useCut?trimmed:base;
  body.geometry=geo.shell;lines.geometry=geo.grid;
  body.material=mode==='model'?metal:field;
  if(mode==='model'){
   key.innerHTML='<span>Surface mesh</span><strong>3.5 mm · 5,690 elements</strong>';
  }else{
   const values=mode==='stress'?stress:deformation;
   const attr=geo.shell.getAttribute('value')||new T.BufferAttribute(new Float32Array(geo.indices.length),1);
   geo.indices.forEach((id,i)=>attr.array[i]=topo?geo.density[Math.floor(i/12)]:values[id]);
   attr.needsUpdate=true;geo.shell.setAttribute('value',attr);
   field.uniforms.topo.value=topo;
   if(topo){
    field.uniforms.low.value=0;field.uniforms.high.value=1;
    key.innerHTML='<span>Density · Iteration 8</span><span class="bands"><i></i> &lt;0.4 <i></i> 0.4–0.6 <i></i> ≥0.6</span>';
   }else{
    const [label,min,max,unit]=fields[mode];
    field.uniforms.low.value=+min;field.uniforms.high.value=+max;
    key.innerHTML='<span>'+label+'</span><strong>'+min+'</strong><span class="ramp"></span><strong>'+max+' '+unit+'</strong>';
   }
  }
  schedule();
 }
 for(const b of tabs.children)b.onclick=()=>{
  select(b.dataset.mode);
  if(fields[mode]){result=mode;size='refined';refresh()}
 };
 for(const b of buttons)b.addEventListener('click',()=>{if(size==='refined')select(result)});
 document.querySelectorAll('[data-view]').forEach(a=>a.addEventListener('click',()=>select(a.dataset.view==='result'?result:'topology')));
 scale.onclick=()=>{factor=factor===25?1:25;select('deformation')};
 cut.onclick=()=>{cut.setAttribute('aria-pressed',String(cut.getAttribute('aria-pressed')!=='true'));select('topology')};
 const viewerLinks=document.querySelectorAll('[data-view="result"],[data-view-help]');
 function showStatic(){
  canvas.hidden=controls.hidden=tabs.hidden=probe.hidden=key.hidden=true;fallback.hidden=false;
  viewerLinks.forEach(a=>a.hidden=true);
 }
 canvas.addEventListener('webglcontextlost',showStatic);
 canvas.hidden=controls.hidden=tabs.hidden=key.hidden=false;fallback.hidden=true;
 try{select('model');resize()}catch{showStatic();return}
 viewerLinks.forEach(a=>a.hidden=false);
 new ResizeObserver(resize).observe(canvas);
 const plus=q('#zoom-in'),minus=q('#zoom-out');
 const clamp=v=>Math.max(-105,Math.min(105,v));
 function magnify(value,x=0,y=0){
  clearFade();probe.hidden=true;
  const next=Math.max(.65,Math.min(5,value));
  panX=clamp(panX+x*(1/zoom-1/next));panY=clamp(panY+y*(1/zoom-1/next));
  zoom=next;
  plus.disabled=zoom===5;minus.disabled=zoom===.65;
  hint.textContent=zoom===1?'Drag to rotate':Math.round(zoom*100)+'% · Shift-drag to pan';
  schedule();
 }
 plus.onclick=()=>magnify(zoom*1.25);
 minus.onclick=()=>magnify(zoom/1.25);
 canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return;
  e.preventDefault();e.stopPropagation();
  const r=canvas.getBoundingClientRect();
  magnify(zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY*(e.deltaMode?16:1)))*.002),
   ((e.clientX-r.left)/r.width-.5)*(camera.right-camera.left),
   (.5-(e.clientY-r.top)/r.height)*(camera.top-camera.bottom));
 },{passive:false});
 const parent=stage.parentElement,marker=document.createComment('arm viewer');
 function full(on){
  clearFade();probe.hidden=true;
  stage.classList.toggle('is-full',on);
  stage.toggleAttribute('data-lenis-prevent',on);
  expand.setAttribute('aria-pressed',String(on));
  expand.title=on?'Exit fullscreen':'Fullscreen';
  expand.setAttribute('aria-label',expand.title);
  expand.querySelector('path').setAttribute('d',on?'M9 3v6H3m18 0h-6V3M3 15h6v6m6 0v-6h6':'M3 9V3h6m6 0h6v6m0 6v6h-6M9 21H3v-6');
  if(!on&&marker.parentNode){marker.replaceWith(stage);expand.focus({preventScroll:true})}
  resize();
 }
 document.addEventListener('fullscreenchange',()=>full(document.fullscreenElement===stage));
 expand.onclick=async()=>{
  if(document.fullscreenElement===stage)return document.exitFullscreen();
  if(stage.classList.contains('is-full'))return full(false);
  try{await stage.requestFullscreen()}
  catch{
   parent.insertBefore(marker,stage);document.body.append(stage);
   full(true);expand.focus({preventScroll:true});
  }
 };
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&marker.parentNode)full(false);
 });
 function reset(){
  clearFade();panX=panY=0;magnify(1);
  targetPitch=pitch+(1.03-pitch)%(Math.PI*2);
  targetYaw=yaw+(-.38-yaw)%(Math.PI*2);
  if(Math.abs(targetYaw-yaw)>Math.PI)targetYaw-=Math.sign(targetYaw-yaw)*Math.PI*2;
  if(Math.abs(targetPitch-pitch)>Math.PI)targetPitch-=Math.sign(targetPitch-pitch)*Math.PI*2;
  schedule();
 }
 q('#reset').onclick=reset;
 mesh.onclick=()=>{lines.visible=!lines.visible;mesh.setAttribute('aria-pressed',String(lines.visible));schedule()};
 const ray=new T.Raycaster(),pointer=new T.Vector2(),weights=new T.Vector3();
 idleOrbit(stage,delta=>{
  if(drag||!probe.hidden)return;
  targetYaw+=delta;schedule();
 });
 function inspect(e){
  probe.hidden=true;
  if(mode==='model'||fade||e.pointerType!=='mouse')return;
  const rect=canvas.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
  pointer.set(x/rect.width*2-1,1-y/rect.height*2);
  ray.setFromCamera(pointer,camera);
  const hit=ray.intersectObject(body,false)[0];if(!hit)return;
  const {a,b,c}=hit.face,attr=body.geometry.attributes;
  const point=i=>new T.Vector3().fromBufferAttribute(attr.position,i);
  T.Triangle.getBarycoord(body.worldToLocal(hit.point),point(a),point(b),point(c),weights);
  const v=weights.x*attr.value.getX(a)+weights.y*attr.value.getX(b)+weights.z*attr.value.getX(c);
  probe.textContent=mode==='stress'?v.toFixed(2)+' MPa':mode==='deformation'?v.toFixed(4)+' mm':'ρ '+v.toFixed(3);
  probe.hidden=false;probe.style.left=Math.min(rect.width-probe.offsetWidth-8,x+14)+'px';
  probe.style.top=canvas.offsetTop+y-32+'px';
 }
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  probe.hidden=true;
  clearFade();
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,pitch,yaw,pan:e.shiftKey,panX,panY};
  targetPitch=pitch;targetYaw=yaw;
 };
 canvas.onpointermove=e=>{
  if(!drag)return inspect(e);
  if(drag.id!==e.pointerId)return;
  if(drag.pan){
   const units=(camera.right-camera.left)/canvas.clientWidth/zoom;
   panX=clamp(drag.panX-(e.clientX-drag.x)*units);
   panY=clamp(drag.panY+(e.clientY-drag.y)*units);
   schedule();return;
  }
  const sensitivity=e.pointerType==='touch'?.008:.0065;
  targetPitch=drag.pitch+(e.clientY-drag.y)*sensitivity;
  targetYaw=drag.yaw+(e.clientX-drag.x)*sensitivity;
  schedule();
 };
 canvas.onpointerleave=()=>{probe.hidden=true};
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey)return;
  if(e.key==='Home'){e.preventDefault();return reset()}
  if(e.key==='+'||e.key==='=')return plus.click();
  if(e.key==='-')return minus.click();
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();probe.hidden=true;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')targetYaw+=e.key==='ArrowLeft'?-.15:.15;
  else targetPitch+=e.key==='ArrowUp'?-.15:.15;
  schedule();
 };
})();
