(async()=>{
const T=THREE,q=s=>document.querySelector(s),stage=q('#viewer-3d'),canvas=q('#arm-model'),key=q('#field-key'),action=q('#action'),tabs=[...q('.view-tabs').children],tools=q('.arm-tools').children;
const id=stage.dataset.project,car=id==='rear-spoiler',planet=id==='planetary',V=T.Vector3;
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true}),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,40000);
camera.up.set(0,0,1);
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
scene.add(new T.HemisphereLight(0xfafcff,0x738199,.78));
for(const [x,y,z,v] of [[4,-4,8,.8],[-2,5,3,.56],[1,0,-3,.25]]){
 const light=new T.DirectionalLight(0xffffff,v);light.position.set(x,y,z);scene.add(light);
}
const parts=[],pivot=[[0,0],[-3.097,-47.9],[-39.934,26.632],[43.031,21.268],[0,0],[0,0]];
for(const file of car?['AMG','SPOILER']:planet?['Planetary']:['Car']){
 const chunks=Object.keys(cadData).filter(k=>k.startsWith(file)).sort().map(k=>Uint8Array.from(atob(cadData[k]),c=>c.charCodeAt(0)));
 const buf=await new Response(new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
 const wing=file==='SPOILER',d=new DataView(buf);
 for(let j=0;j<buf.byteLength;){
  const i=d.getUint32(j,true),n=d.getUint32(j+4,true),count=d.getUint32(j+8,true);j+=12;
  const xyz=Float32Array.from(new Int16Array(buf,j,n*3),v=>v/(wing?20:car?7:160));j+=6*n;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(xyz,3));g.setIndex(new T.BufferAttribute(new Uint16Array(buf,j,count),1));j+=2*count;
  if(wing){g.rotateZ(Math.PI/2);g.translate(4395,-733,1045)}
  if(planet)g.translate(-pivot[i][0],-pivot[i][1],0);
  g.computeVertexNormals();
  if(!car){
   // Keep planar gear faces crisp at the machined edges.
   const flat=g.toNonIndexed(),smooth=flat.attributes.normal.array.slice();
   flat.computeVertexNormals();
   const ns=flat.attributes.normal.array;
   for(let t=0;t<ns.length;t+=3)if(ns[t]*smooth[t]+ns[t+1]*smooth[t+1]+ns[t+2]*smooth[t+2]>.86)
    for(let k=t;k<t+3;k++)ns[k]=smooth[k];
   g.copy(flat);
  }
  const copper=0xcf5420,steel=0x8697ab,navy=0x344960;
  const color=wing?copper:car?[0,3,39,40].includes(i)?0x202734:[11,29].includes(i)?0xad2119:[19,30,14,21].includes(i)?0x435468:0x9fa9b4:
   planet?[navy,steel,steel,steel,copper,0x55718a][i]:[navy,steel,0x607790,steel,copper,copper,0xa9bbd0,steel,0xa9bbd0][i]||steel;
  const mesh=new T.Mesh(g,new T.MeshPhongMaterial({color,specular:0x34373a,shininess:36,side:T.DoubleSide}));
  mesh.userData={i,wing};parts.push(mesh);scene.add(mesh);
 }
}
const diff=!planet&&!car;
let separation=0,speed=24,side=0;
const adjust=document.createElement('div');
adjust.className='adjust';
if(!car){
 adjust.innerHTML=planet?'<label for="setting">Sun <b>24 rpm</b></label><input id="setting" aria-label="Sun speed" type="range" min="-60" max="60" step="6" value="24"><label>Carrier <b>4 rpm</b></label>':'<label for="setting">Assembly travel</label><input type="range" id="setting" value="0"><output>0%</output>';
 key.before(adjust);
 const input=q('#setting');
 input.oninput=()=>{
  if(planet){
   speed=+input.value;
   if(mode===2)select(1);
   const readings=adjust.querySelectorAll('b');
   readings[0].textContent=speed+' rpm';readings[1].textContent=speed/6+' rpm';play(!!speed)
  }else{
   const v=+input.value;select(v?2:0,false,v/100)
  }
 };
}
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
let mode=0,yaw,pitch,az,el,zoom=1,z=1,turn=0,playing=false,focus=0,explode=0,drag,last=0,frame=0,visible=true;
function request(){if(!frame&&visible)frame=requestAnimationFrame(draw)}
function play(on){
 playing=on;action.textContent=planet?(on?'Pause':'Play drive'):(on?'Pause':'Orbit');action.setAttribute('aria-pressed',String(on));request()
}
function select(k,init=false,progress=k===2?1:0){
 if(diff){
  separation=progress;q('#setting').value=progress*100;adjust.querySelector('output').textContent=Math.round(progress*100)+'%';
 }
 if(car)stage.dataset.shot=k;
 mode=k;zoom=1;
 az=car?[ -.95,-.25,-Math.PI/2][k]:planet?-.98:-1.06;
 el=car?[.38,.35,.045][k]:planet?[1.06,1.57,.5][k]:[.48,.28,.4][k];
 if(init){yaw=az;pitch=el}
 else az=yaw+Math.atan2(Math.sin(az-yaw),Math.cos(az-yaw));
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k)));
 key.textContent=(car?['Select the copper spoiler','Rear spoiler · isolated','Wing section · side view']:planet?['Sun input · 6:1 reduction','Fixed ring · three planets','Carrier · gears · ring']:['Carrier assembly · 14 parts','Side gears and spider gears','Exploded along the gear axes'])[k];
 if(!planet||k===2)play(false);
 request();
}
const wingPart=parts.find(p=>p.userData.wing);
const pin=document.createElement('button');
if(car){
 pin.className='wing-pin';pin.setAttribute('aria-label','Inspect rear spoiler');pin.textContent='+';
 pin.onclick=()=>select(1);stage.append(pin)
}
const center=new V(),ray=new T.Raycaster();
function draw(t){
 frame=0;
 const dt=Math.min(120,t-last||16);last=t;
 const ease=(a,b,s=car?245:146)=>reduced.matches||Math.abs(a-b)<.0004?b:a+(b-a)*(1-Math.exp(-dt/s));
 if(playing){if(planet)turn+=dt*speed*Math.PI/30000;else az+=dt*.00035}
 const f=+(car?mode!==0:mode===1),e=diff?separation:+(planet&&mode===2);
 focus=ease(focus,f);explode=ease(explode,e);yaw=ease(yaw,az,drag?65:145);pitch=ease(pitch,el,drag?65:145);z=ease(z,zoom,90);
 for(const p of parts){
  const {i,wing}=p.userData;
  const hide=car?!wing:planet?i===5:![4,5,6,8].includes(i);
  let alpha=hide?Math.max(0,1-focus*1.35):1;
  p.visible=alpha>0;
  const m=p.material;m.opacity=alpha;m.transparent=alpha<1;m.depthWrite=alpha===1;
  if(planet){
   const [x,y]=pivot[i],a=turn/6;
   p.position.set(x*Math.cos(a)-y*Math.sin(a),y*Math.cos(a)+x*Math.sin(a),explode*(i===5?68:i===0?-48:i===4?28:0));
   p.rotation.z=i===0?0:i===4?turn:i===5?a:-turn/4;
  }else if(!car){
   const u=Math.min(1,Math.max(0,(explode-(i>=7&&i!==8?0:[0,1,2,3].includes(i)?.16:.37))/.63));p.position.set(u*([63,-50,-82,-110,-23,23,0,103,0][i]??103),0,u*(i===6?45:i===8?-45:0));
  }
 }
 if(car)center.set(2275+2010*focus,0,635+422*focus);
 else if(planet)center.set(0,0,6+explode*12);
 else center.set(32*focus,43,71);
 const r=canvas.clientWidth/canvas.clientHeight;
 side=ease(side,+(car&&mode===2));const size=car?5120-3220*focus-1170*side:planet?245+58*explode:275+145*explode-42*focus;
 const h=Math.max(size/r,size*(car?.51:planet?.94:.89))/z;
 Object.assign(camera,{left:-h*r/2,right:h*r/2,top:h/2,bottom:-h/2});
 camera.position.set(Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)).multiplyScalar(9000).add(center);
 camera.lookAt(center);camera.updateProjectionMatrix();renderer.render(scene,camera);
 if(car){
  const ndc=new V(4290,0,1101).project(camera);
  pin.hidden=!!mode||Math.abs(ndc.x)>.94||Math.abs(ndc.y)>.82||pitch<0;
  pin.style.left=(ndc.x+1)*50+'%';pin.style.top=canvas.offsetTop+(1-ndc.y)*canvas.clientHeight/2-30+'px'
 }
 if(side!==+(car&&mode===2)||playing||focus!==f||explode!==e||yaw!==az||pitch!==el||zoom!==z)request();
}
function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);request()}
new ResizeObserver(()=>{resize();clearDock()}).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(stage);
tabs.forEach((b,i)=>b.onclick=()=>select(i));
action.onclick=()=>{if(planet&&speed===0){q("#setting").value=24;q("#setting").oninput();return}if(planet&&mode===2)select(0);play(!playing)};
q('#home-view').onclick=()=>{play(false);turn=0;select(0)};
function magnify(v){zoom=Math.max(.65,Math.min(4,zoom*v));request()}
tools[0].onclick=()=>magnify(.8);tools[1].onclick=()=>magnify(1.25);
function clearDock(){
 const b=stage.getBoundingClientRect();
 document.body.classList.toggle('using-model',b.bottom>innerHeight-88&&b.top<innerHeight-22);
}
addEventListener('scroll',clearDock,{passive:true});addEventListener('resize',clearDock);clearDock();
const mark=document.createComment('viewer');
function full(on){
 stage.classList.toggle('is-full',on);
 tools[2].setAttribute('aria-label',on?'Exit fullscreen':'Fullscreen');tools[2].textContent=on?'×':'⛶';
 if(!on&&mark.parentNode)mark.replaceWith(stage);
 resize()
}
tools[2].onclick=async()=>{
 if(document.fullscreenElement===stage)return document.exitFullscreen();
 if(mark.parentNode)return full(false);
 try{await stage.requestFullscreen()}catch{stage.before(mark);document.body.append(stage);full(true)}
};
document.addEventListener('fullscreenchange',()=>full(document.fullscreenElement===stage));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mark.parentNode)full(false)});
canvas.onwheel=e=>{if(e.ctrlKey)return;e.preventDefault();e.stopPropagation();magnify(Math.exp(-e.deltaY*.0015))};
canvas.onkeydown=e=>{if(e.key==='+'||e.key==='=')magnify(1.25);if(e.key==='-')magnify(.8)};
function hit(e){
 const b=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},camera);
 if(car){
  if(ray.intersectObject(wingPart).length)return wingPart;
  const v=new V();
  for(let y=-720;y<=720;y+=48){
   v.set(4280,y,1100).project(camera);
   if(Math.hypot((v.x+1)*b.width/2+b.left-e.clientX,(1-v.y)*b.height/2+b.top-e.clientY)<16)return wingPart
  }
  return
 }
 return ray.intersectObjects(parts.filter(p=>p.visible))[0]?.object
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary)return;
 if(!planet)play(false);canvas.setPointerCapture(e.pointerId);
 drag={x:e.clientX,y:e.clientY,az:yaw,el:pitch};
};
canvas.onpointermove=e=>{
 if(!drag){
 if(diff){
  const p=hit(e);
  key.textContent=p?['Carrier housing','Carrier cover','Joint','Splined shaft','Side gear','Side gear','Spider gear','Flange bolt','Spider gear'][p.userData.i]||'Flange bolt':'Hover over a component to identify it';
 }
 canvas.style.cursor=car&&!mode&&hit(e)?.userData.wing?'pointer':'grab';return}
 az=drag.az-(e.clientX-drag.x)*.007;el=Math.min(1.57,Math.max(-1.57,drag.el+(e.clientY-drag.y)*.007));request()
};
canvas.onpointerleave=()=>{if(diff)key.textContent='Hover over a component to identify it'};
canvas.onpointerup=e=>{
 if(drag&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6){
  const part=hit(e);if(part&&(!car||part.userData.wing))select(mode?0:1)
 }
 drag=null
};
canvas.onlostpointercapture=()=>drag=null;
document.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>{const k=+a.dataset.go;select(k===3?1:k);if(k===3)play(true)});
play(false);select(0,true);resize();
})().catch(err=>{console.error(err);document.querySelector('#field-key').textContent='3D preview unavailable in this browser.'})
