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
 if(!window.THREE||typeof armSurface==='undefined'||typeof armGeometry!=='function')return;
 const T=window.THREE,scene=new T.Scene(),camera=new T.OrthographicCamera(-150,150,120,-120,1,900);
 camera.position.z=450;
 let renderer;
 try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})}catch{return}
 const group=new T.Group(),{shell,grid}=armGeometry(T,armSurface);
 const metal=new T.MeshPhongMaterial({color:0x93a7ba,specular:0x333b47,shininess:24,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
 group.add(new T.Mesh(shell,metal));
 const lines=new T.LineSegments(grid,new T.LineBasicMaterial({color:0x091d37,transparent:true,opacity:.67}));
 lines.visible=false;
 group.add(lines);
 scene.add(group,new T.HemisphereLight(0xf2f7ff,0x404762,.57));
 function light(x,y,z,power,color){
  const key=new T.DirectionalLight(color,power);
  key.position.set(x,y,z);scene.add(key);
 }
 light(-4,5,2,.52,0xfff7ed);light(3,2,-2,.87,0xcfeaff);light(2,-1,2,.32,0xb9d6ff);
 let pitch=1.03,yaw=-.38,frame=0;
 function draw(){
  frame=0;
  group.rotation.set(pitch,yaw,-.43,'ZYX');
  renderer.render(scene,camera);
 }
 function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
 function resize(){
  const {clientWidth:w,clientHeight:h}=canvas;
  if(!w||!h)return;
  renderer.setPixelRatio(Math.min(devicePixelRatio,2));
  renderer.setSize(w,h,false);
  const width=Math.max(286,209*w/h),height=width*h/w;
  Object.assign(camera,{left:-width/2,right:width/2,top:height*.45,bottom:-height*.55});
  camera.updateProjectionMatrix();
  draw();
 }
 function showStatic(){canvas.hidden=controls.hidden=true;fallback.hidden=false}
 canvas.addEventListener('webglcontextlost',showStatic);
 canvas.hidden=controls.hidden=false;fallback.hidden=true;
 try{resize()}catch{showStatic();return}
 new ResizeObserver(resize).observe(canvas);
 function reset(){pitch=1.03;yaw=-.38;schedule()}
 q('#reset').onclick=reset;
 mesh.onclick=()=>{lines.visible=!lines.visible;mesh.setAttribute('aria-pressed',String(lines.visible));schedule()};
 let drag;
 canvas.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0)return;
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,pitch,yaw};
 };
 canvas.onpointermove=e=>{
  if(drag?.id!==e.pointerId)return;
  pitch=drag.pitch+(e.clientY-drag.y)*.012;
  yaw=drag.yaw+(e.clientX-drag.x)*.012;
  schedule();
 };
 canvas.onlostpointercapture=()=>{drag=null};
 canvas.onkeydown=e=>{
  if(e.key==='Home')return reset();
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  if(e.key==='ArrowLeft'||e.key==='ArrowRight')yaw+=e.key==='ArrowLeft'?-.15:.15;
  else pitch+=e.key==='ArrowUp'?-.15:.15;
  schedule();
 };
})();
