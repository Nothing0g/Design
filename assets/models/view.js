(async()=>{
const T=THREE,q=s=>document.querySelector(s),stage=q('#viewer-3d'),canvas=q('#arm-model'),key=q('#field-key'),action=q('#action'),tabs=[...q('.view-tabs').children],tools=q('.arm-tools').children;
const id=stage.dataset.project,car=id==='rear-spoiler',planet=id==='planetary',V=T.Vector3;
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true}),scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,40000);
camera.up.set(0,0,1);
renderer.setPixelRatio(Math.min(car?Math.max(1.5,devicePixelRatio):devicePixelRatio,2));
scene.add(new T.HemisphereLight(0xfafcff,0x738199,.78));
for(const [x,y,z,v] of [[4,-4,8,.8],[-2,5,3,.56],[1,0,-3,.25]]){
 const light=new T.DirectionalLight(0xffffff,v);light.position.set(x,y,z);scene.add(light);
}
// CAD exports have long triangles and a planar closing face at the centre seam.
// Weight by corner angle so large triangles don't flatten adjacent fillets.
function smoothPanels(g, body) {
 const index=g.index.array, points=g.attributes.position;
 const flat=g.toNonIndexed();
 flat.computeVertexNormals();
 const normals=flat.attributes.normal, source=normals.array.slice();
 const first=new Int32Array(points.count).fill(-1),next=new Int32Array(index.length);
 const weight=new Float32Array(index.length);
 const a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3();
 for(let j=0;j<index.length;j++){
  const p=index[j],face=j-j%3;
  a.fromBufferAttribute(points,p);
  b.fromBufferAttribute(points,index[face+(j+1)%3]).sub(a);
  c.fromBufferAttribute(points,index[face+(j+2)%3]).sub(a);
  weight[j]=b.angleTo(c);
  next[j]=first[p];first[p]=j;
 }
 for(let j=0;j<index.length;j++){
  const p=index[j],seam=body&&Math.abs(points.getY(p))<.35;
  a.fromArray(source,3*j);c.set(0,0,0);
  for(let k=first[p];k!==-1;k=next[k]){
   b.fromArray(source,3*k);
   if(a.dot(b)>.69)c.addScaledVector(b,weight[k]);
  }
  if(seam&&Math.abs(a.y)<.9)c.y=0;
  c.normalize();normals.setXYZ(j,c.x,c.y,c.z);
 }
 return flat
}
function finish(g,i,wing){
 const body=i===19||i===30,tyre=[0,3,39,40].includes(i),rim=[1,2,31,36].includes(i);
 const geo=smoothPanels(g,body);
 const kind=new Float32Array(geo.attributes.position.count).fill(wing?2:body?0:tyre?3:rim?4:[11,12,29,32,15,33].includes(i)?1:0);
 if(body)for(const face of glassFaces[i])kind.fill(1,face*3,face*3+3);
 geo.setAttribute('finish',new T.BufferAttribute(kind,1));
 const material=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{opacity:{value:1},span:{value:742}},vertexShader:`
  attribute float finish;
  varying float f,height,lateral;
  varying vec3 N;
  void main(){
   lateral=position.y;f=finish;N=normalMatrix*normal;height=position.z;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
 fragmentShader:`
 varying float f,height,lateral;varying vec3 N;uniform float opacity,span;
 void main(){
  if(f>1.5&&f<2.5&&abs(lateral)>span)discard;
  vec3 n=normalize(N);if(n.z<0.)n=-n;
  float key=dot(n,normalize(vec3(-.42,.82,.5)))*.5+.5;
  float rim=pow(max(0.,1.-n.z),3.);
  float sky=smoothstep(-.9,.88,n.y);
  float soft=pow(max(0.,dot(n,normalize(vec3(.32,.6,.86)))),6.);
  float light=.59+.25*key+.13*sky+.055*soft+.06*rim;
  vec3 c=vec3(.829,.863,.91)*light;
  if(f>.5)c=mix(vec3(.265,.309,.365),vec3(.62,.68,.74),sky)+.07*soft+.035*rim;
  if(f>1.5)c=vec3(.29,.062,.018)+vec3(.65,.252,.039)*key+vec3(.08,.145,.095)*sky+.14*soft+.07*rim;
  if(f>2.5)c=vec3(.28,.31,.35)*light;
  if(f>3.5)c=vec3(.75,.79,.84)*light;
  c*=.82+.18*smoothstep(-40.,520.,height);
  gl_FragColor=vec4(c,opacity);
 }`});
 return new T.Mesh(geo,material)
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
  if(!car){
   g.computeVertexNormals();
   // Keep planar gear faces crisp at the machined edges.
   const flat=g.toNonIndexed(),smooth=flat.attributes.normal.array.slice();
   flat.computeVertexNormals();
   const ns=flat.attributes.normal.array;
   for(let t=0;t<ns.length;t+=3)if(ns[t]*smooth[t]+ns[t+1]*smooth[t+1]+ns[t+2]*smooth[t+2]>.86)
    for(let k=t;k<t+3;k++)ns[k]=smooth[k];
   g.copy(flat);
  }
  const copper=0xcf5420,steel=0x8697ab,navy=0x344960;
  const color=planet?[navy,steel,steel,steel,copper,0x55718a][i]:[navy,steel,0x607790,steel,copper,copper,0xa9bbd0,steel,0xa9bbd0][i]||steel;
  const mesh=car?finish(g,i,wing):new T.Mesh(g,new T.MeshPhongMaterial({color,specular:0x34373a,shininess:36,side:T.DoubleSide}));
  mesh.userData={i,wing};parts.push(mesh);scene.add(mesh);
 }
}
const diff=!planet&&!car;
const axle=new T.Group();
if(diff){
 axle.position.set(33.55,43.23,70.98);scene.add(axle);
 for(const p of parts){
  p.geometry.translate(-33.55,-43.23,-70.98);axle.add(p);
 }
}
let split=0,relative=0;
const steering=document.createElement('div');
if(diff){
 steering.className='steering';
 steering.innerHTML='<div>Left wheel<strong id="left-speed">24 rpm</strong></div><div><label for="steer">Straight</label><input type="range" id="steer" min="-12" max="12" step="1" value="0" aria-label="Turn left or right"><button id="straight">Centre</button></div><div>Right wheel<strong id="right-speed">24 rpm</strong></div>';
 key.before(steering);
 const steer=q('#steer');
 steer.oninput=()=>{
  split=+steer.value;
  q('#left-speed').textContent=(24+split)+' rpm';q('#right-speed').textContent=(24-split)+' rpm';
  steering.querySelector('label').textContent=split<0?'Turning left':split>0?'Turning right':'Straight';
  if(mode!==1)select(1);play(true)
 };
 q('#straight').onclick=()=>{steer.value=0;steer.oninput()}
}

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
const flow=car?makeAirflow(T,scene,canvas):null,wind=q('#wind');
let windy=car&&!reduced.matches;
function airflow(on){
 windy=on;wind.setAttribute('aria-pressed',String(on));
 stage.classList.toggle('windy',on);
 request()
}
let mode=0,yaw,pitch,az,el,zoom=1,z=1,turn=0,playing=false,focus=0,explode=0,drag,last=0,frame=0,visible=true;
function request(){if(!frame&&visible)frame=requestAnimationFrame(draw)}
function play(on){
 if(car)return;playing=on;action.textContent=on?'Pause':'Play drive';action.setAttribute('aria-pressed',String(on));request()
}
function select(k,init=false,progress=k===2?1:0){
 if(diff){
  steering.hidden=k===2;adjust.hidden=k!==2;
  separation=progress;q('#setting').value=progress*100;adjust.querySelector('output').textContent=Math.round(progress*100)+'%';
 }
 if(car)stage.dataset.shot=k;
 mode=k;zoom=1;
 az=car?[ -1.04,-.77,-Math.PI/2][k]:planet?-.98:-1.06;
 el=car?[.325,.43,.025][k]:planet?[1.06,1.57,.5][k]:[.48,.28,.4][k];
 if(init){yaw=az;pitch=el}
 else az=yaw+Math.atan2(Math.sin(az-yaw),Math.cos(az-yaw));
 tabs.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===k)));
 key.textContent=(car?['Select the rear wing','Rear spoiler · isolated','Centre section']:planet?['Sun input · 6:1 reduction','Fixed ring · three planets','Carrier · gears · ring']:['Carrier assembly · 14 parts','Side gears and spider gears','Exploded along the gear axes'])[k];
 if(car||k===2)play(false);
 request();
}
function restore(){
 if(car){
  // Return to a fully opaque, fitted car in a single render.
  focus=side=0;zoom=z=1;
  if(!reduced.matches)canvas.animate([{opacity:.65,transform:'scale(.97)'},{opacity:1,transform:'scale(1)'}],{duration:280,easing:'ease-out'})
 }
 if(diff){q('#steer').value=0;q('#steer').oninput();relative=0}
 play(false);turn=0;select(0,true)
}
const wingPart=parts.find(p=>p.userData.wing);
const slice=car?wingSection(T,wingPart,scene):null;
const pin=document.createElement('button');
if(car){
 airflow(windy);
 wind.onclick=()=>airflow(!windy);
 reduced.addEventListener('change',e=>airflow(!e.matches));
 pin.className='wing-pin';pin.setAttribute('aria-label','Inspect rear spoiler');pin.textContent='+';
 pin.onclick=()=>select(1);stage.append(pin)
}
const center=new V(),ray=new T.Raycaster();
function draw(t){
 frame=0;
 const dt=Math.min(120,t-last||16);last=t;
 const ease=(a,b,s=car?245:146)=>reduced.matches||Math.abs(a-b)<.0004?b:a+(b-a)*(1-Math.exp(-dt/s));
 if(playing){if(planet)turn+=dt*speed*Math.PI/30000;else if(diff){turn+=dt*24*Math.PI/30000;relative+=dt*split*Math.PI/30000}}
 if(diff)axle.rotation.x=turn;
 const f=+(car?mode!==0:mode===1),e=diff?separation:+(planet&&mode===2);
 focus=ease(focus,f);explode=ease(explode,e);yaw=ease(yaw,az,drag?65:145);pitch=ease(pitch,el,drag?65:145);z=ease(z,zoom,90);
 for(const p of parts){
  const {i,wing}=p.userData;
  const hide=car?!wing:planet?i===5:![4,5,6,8].includes(i);
  let alpha=hide?Math.max(0,1-focus*1.35):1;
  p.visible=alpha>0;
  const m=p.material;if(car)m.uniforms.opacity.value=alpha;m.opacity=alpha;m.transparent=alpha<1;m.depthWrite=alpha===1;
  if(planet){
   const [x,y]=pivot[i],a=turn/6;
   p.position.set(x*Math.cos(a)-y*Math.sin(a),y*Math.cos(a)+x*Math.sin(a),explode*(i===5?68:i===0?-48:i===4?28:0));
   p.rotation.z=i===0?0:i===4?turn:i===5?a:-turn/4;
  }else if(!car){
   // Carrier frame. Opposite output offsets drive the pinions in opposite directions.
   p.rotation.x=i===3||i===4?relative:i===5?-relative:0;
   p.rotation.z=i===6?relative*4/3:i===8?-relative*4/3:0;
   const u=Math.min(1,Math.max(0,(explode-(i>=7&&i!==8?0:[0,1,2,3].includes(i)?.16:.37))/.63));p.position.set(u*([63,-50,-82,-110,-23,23,0,103,0][i]??103),0,u*(i===6?45:i===8?-45:0));
  }
 }
 if(car)center.set(2275+2010*focus,0,705+356*focus+41*side);
 else if(planet)center.set(0,0,6+explode*12);
 else center.set(32*focus,43,71);
 const r=canvas.clientWidth/canvas.clientHeight;
 side=ease(side,+(car&&mode===2));const size=car?5260-3380*focus-1260*side:planet?245+58*explode:275+145*explode-42*focus;
 const h=Math.max(size/r,size*(car?.51:planet?.94:.89))/z;
 Object.assign(camera,{left:-h*r/2,right:h*r/2,top:h/2,bottom:-h/2});
 camera.position.set(Math.cos(yaw)*Math.cos(pitch),Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch)).multiplyScalar(9000).add(center);
 camera.lookAt(center);camera.updateProjectionMatrix();
 if(flow){slice(side);flow(dt,windy,focus,side)}
 renderer.render(scene,camera);
 if(car){
  const ndc=new V(4290,0,1101).project(camera);
  pin.hidden=!!mode||Math.abs(ndc.x)>.94||Math.abs(ndc.y)>.82||pitch<0;
  pin.style.left=(ndc.x+1)*50+'%';pin.style.top=canvas.offsetTop+(1-ndc.y)*canvas.clientHeight/2-37+'px'
 }
 if(windy||side!==+(car&&mode===2)||playing||focus!==f||explode!==e||yaw!==az||pitch!==el||zoom!==z)request();
}
function resize(){renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);request()}
new ResizeObserver(()=>{resize();clearDock()}).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(stage);
tabs.forEach((b,i)=>b.onclick=()=>car&&i===0?restore():select(i));
if(!car)action.onclick=()=>{if(planet&&speed===0){q("#setting").value=24;q("#setting").oninput();return}if(!car&&mode===2)select(1);play(!playing)};
q('#home-view').onclick=restore;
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
 if(!on&&mark.parentNode){
  mark.replaceWith(stage);
  tools[2].focus({preventScroll:true})
 }
 stage.toggleAttribute('data-lenis-prevent',on);
 resize()
}
tools[2].onclick=async()=>{
 if(document.fullscreenElement===stage)return document.exitFullscreen();
 if(mark.parentNode)return full(false);
 if(stage.requestFullscreen&&(!car||!matchMedia('(max-width: 820px), (pointer: coarse)').matches)){
  try{await stage.requestFullscreen();return}catch{}
 }
 stage.before(mark);document.body.append(stage);full(true);
 tools[2].focus({preventScroll:true})
};
document.addEventListener('fullscreenchange',()=>full(document.fullscreenElement===stage));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&mark.parentNode)full(false)});
canvas.onwheel=e=>{if(e.ctrlKey)return;e.preventDefault();e.stopPropagation();magnify(Math.exp(-e.deltaY*.0015))};
canvas.onkeydown=e=>{if(e.key==='+'||e.key==='=')magnify(1.25);if(e.key==='-')magnify(.8)};
function hit(e){
 const b=canvas.getBoundingClientRect();ray.setFromCamera({x:2*(e.clientX-b.left)/b.width-1,y:1-2*(e.clientY-b.top)/b.height},camera);
 if(car){
  if(ray.intersectObject(wingPart).some(h=>Math.abs(h.point.y)<=wingPart.material.uniforms.span.value))return wingPart;
  const v=new V();
  for(let y=mode===2?-144:-720;y<=(mode===2?144:720);y+=48){
   v.set(4280,y,1100).project(camera);
   if(Math.hypot((v.x+1)*b.width/2+b.left-e.clientX,(1-v.y)*b.height/2+b.top-e.clientY)<16)return wingPart
  }
  return
 }
 return ray.intersectObjects(parts.filter(p=>p.visible))[0]?.object
}
canvas.onpointerdown=e=>{
 if(!e.isPrimary)return;
 canvas.setPointerCapture(e.pointerId);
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
  const part=hit(e);if(part&&(!car||part.userData.wing))car&&mode?restore():select(mode?0:1)
 }
 drag=null
};
canvas.onlostpointercapture=()=>drag=null;
document.querySelectorAll('[data-go]').forEach(a=>a.onclick=()=>{const k=+a.dataset.go;select(k===3?1:k);if(k===3)play(true)});
let sweep=0;
const restOrbit=idleOrbit(stage,delta=>{
 if(drag)return;
 // Keep the isolated cross section within the close-up framing.
 if(car&&mode===2){
  const before=Math.sin(sweep);sweep+=delta*2;
  az+=.14*(Math.sin(sweep)-before);
 }else az+=delta;
 request();
},car?action:null);
stage.addEventListener('keydown',e=>{
 if(e.target!==canvas||e.ctrlKey||e.metaKey)return;
 if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')az+=e.key==='ArrowLeft'?-.12:.12;
 else el=Math.min(1.57,Math.max(-1.57,el+(e.key==='ArrowUp'?.12:-.12)));
 request();
});
play(false);select(diff?1:0,true);resize();
})().catch(err=>{console.error(err);document.querySelector('#field-key').textContent='3D preview unavailable in this browser.'})
