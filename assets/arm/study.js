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
 function draw(now){
  frame=0;
  const dt=last?Math.min(60,now-last):16;
  last=now;
  const ease=reduced.matches?1:1-Math.exp(-dt/(drag?70:105));
  pitch+=(targetPitch-pitch)*ease;
  yaw+=(targetYaw-yaw)*ease;
  if(Math.abs(targetPitch-pitch)+Math.abs(targetYaw-yaw)>.0003)schedule();
  else{pitch=targetPitch;yaw=targetYaw;last=0}
  group.rotation.set(pitch,yaw,-.43,'ZYX');
  renderer.render(scene,camera);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;
  if(!w||!h)return;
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
  if(mode==='deformation'||next==='deformation')setShape(next==='deformation'?factor:0);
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
 function reset(){
  targetPitch=pitch+(1.03-pitch)%(Math.PI*2);
  targetYaw=yaw+(-.38-yaw)%(Math.PI*2);
  if(Math.abs(targetYaw-yaw)>Math.PI)targetYaw-=Math.sign(targetYaw-yaw)*Math.PI*2;
  if(Math.abs(targetPitch-pitch)>Math.PI)targetPitch-=Math.sign(targetPitch-pitch)*Math.PI*2;
  schedule();
 }
 q('#reset').onclick=reset;
 mesh.onclick=()=>{lines.visible=!lines.visible;mesh.setAttribute('aria-pressed',String(lines.visible));schedule()};
 const ray=new T.Raycaster(),pointer=new T.Vector2(),weights=new T.Vector3();
 function inspect(e){
  probe.hidden=true;
  if(mode==='model'||frame||e.pointerType!=='mouse')return;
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
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,pitch,yaw};
  targetPitch=pitch;targetYaw=yaw;
 };
 canvas.onpointermove=e=>{
  if(!drag)return inspect(e);
  if(drag.id!==e.pointerId)return;
  const sensitivity=e.pointerType==='touch'?.008:.0065;
  targetPitch=drag.pitch+(e.clientY-drag.y)*sensitivity;
  targetYaw=drag.yaw+(e.clientX-drag.x)*sensitivity;
  schedule();
 };
 canvas.onpointerleave=()=>{probe.hidden=true};
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onkeydown=e=>{
  if(e.key==='Home')return reset();
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();probe.hidden=true;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')targetYaw+=e.key==='ArrowLeft'?-.15:.15;
  else targetPitch+=e.key==='ArrowUp'?-.15:.15;
  schedule();
 };
})();
