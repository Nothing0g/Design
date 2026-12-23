(()=>{
'use strict';
const $=s=>document.querySelector(s), reduce=matchMedia('(prefers-reduced-motion:reduce)');
// Tables 4.1, 6.5, 6.6 and 6.7. Pressures and stresses in MPa, travel in micrometres.
const cases=[
 [3,20,15,491.79,498.94,475.05,38.07,285.64,4.589],
 [2,20,15,737.68,697.50,714.92,81.87,430.03,6.685],
 [4,20,15,368.84,375.06,356.83,22.38,212.03,3.509],
 [3,22.5,15,468.89,480.29,454.72,31.61,274.32,4.447],
 [3,25,15,450.49,458.30,438.75,27.93,263.40,4.346],
 [3,20,10,602.32,610.30,589.06,57.19,349.14,6.786],
 [3,20,20,425.90,432.94,408.99,29.10,244.81,3.476]
].map(([m,a,b,h,p,mid,root,vm,u],i)=>({m,a,b,h,p,mid,root,vm,u,id:'G'+(i+1),
 label:['Reference','2 mm module','4 mm module','22.5° angle','25° angle','10 mm width','20 mm width'][i]}));
let chosen=0,plot=0,configure=()=>{};
const buttons=[],rows=[],modes=[...$('#plotModes').children];
function press(b,on){b.setAttribute('aria-pressed',String(on))}
for(const [title,key,unit,ids] of [['Module','m',' mm',[1,0,2]],['Pressure angle','a','°',[0,3,4]],['Face width','b',' mm',[5,0,6]]]){
 const group=document.createElement('div');
 group.setAttribute('role','group');group.setAttribute('aria-label',title);
 group.innerHTML='<span>'+title+'</span>';
 for(const i of ids){
  const button=document.createElement('button');
  button.textContent=cases[i][key]+unit;
  button.onclick=()=>{if(cases[chosen][key]!==cases[i][key])select(i)};
  group.append(button);buttons.push({button,key,i});
 }
 $('#params').append(group);
}
$('#cases').innerHTML='<div class="case-row"><span>Geometry</span><span>Hertz</span><span>3D mid-face</span></div>';
cases.forEach((c,i)=>{
 const row=document.createElement('button');
 row.className='case-row';
 row.innerHTML='<span><b>'+c.id+'</b> '+c.label+'</span><span>'+c.h.toFixed(2)+'</span><span><i style="width:'+c.mid/7.5+'%"></i>'+c.mid.toFixed(2)+'</span>';
 row.onclick=()=>select(i);
 $('#cases').append(row);rows.push(row);
 $('#plotCase').add(new Option(c.id+' · '+c.label,i));
});
function showPlot(){
 const c=cases[chosen],key=['pressure','stress','travel'][plot];
 modes.forEach((b,i)=>press(b,i===plot));
 const url='assets/gear/'+c.id+'-'+key+'.webp';
 const legend=[c.p.toFixed(2)+' MPa peak nodal mean · Hertz '+c.h.toFixed(2)+' MPa',c.vm.toFixed(2)+' MPa peak equivalent stress',c.u.toFixed(3)+' µm maximum displacement · plot units in mm'][plot];
 $('#plot').alt=c.id+' '+key+' · '+legend;
 $('#original').href=$('#plot').src=url;$('#legend').textContent=c.id+' · '+legend;
}
function select(i){
 const c=cases[i];chosen=i;
 buttons.forEach(o=>press(o.button,c[o.key]===cases[o.i][o.key]));
 rows.forEach((b,j)=>press(b,j===i));
 $('#case').textContent=c.id+' · '+30*c.m+' mm centres';
 $('#pressure').textContent=c.mid.toFixed(2)+' MPa';
 $('#tension').textContent=c.root.toFixed(2)+' MPa';
 $('#delta').textContent=c.id+' · The 3D mid-face pressure is '+((1-c.mid/c.h)*100).toFixed(2)+'% below Hertz. The plane-strain peak nodal mean is '+c.p.toFixed(2)+' MPa.';
 $('#plotCase').value=i;showPlot();configure(c);
}
$('#plotCase').onchange=e=>select(+e.target.value);
modes.forEach((b,i)=>b.onclick=()=>{plot=i;showPlot()});
$('#reference').onclick=()=>select(0);
function load(j){
 [...$('#loads').children].forEach((b,i)=>{press(b,i===j);b.onclick=()=>load(i)});
 const el=$('#bending');
 el.innerHTML='<p>Nominal Lewis stress falls by <strong>'+(j?50:75)+'%</strong> from 2 to 4 mm module.</p>';
 (j?[65.25,43.50,32.63]:[97.88,43.50,24.47]).forEach((n,i)=>{
  el.insertAdjacentHTML('beforeend','<div><span>'+(i+2)+' mm</span><i style="--extent:'+n+'%"></i><span>'+n.toFixed(2)+' MPa</span></div>');
 });
}
load(0);select(0);
const canvas=$('#arm-model'),stage=$('#viewer-3d'),T=window.THREE;
let renderer;
try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})}
catch{canvas.hidden=$('#drive').hidden=stage.querySelector('figcaption').hidden=true;$('#backup').hidden=false;configure=c=>{$('#backup').src='assets/gear/'+c.id+'-stress.webp';$('#backup').alt=c.id+' equivalent stress'};return}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-130,130,90,-90,1,1200);
const pair=new T.Group();scene.add(pair);
scene.add(new T.HemisphereLight(0xf3f8ff,0x455474,.84));
for(const [x,y,z,w] of [[-3,5,6,1.04],[4,1,3,.55],[3,-4,-2,.9]]){
 const l=new T.DirectionalLight(0xffffff,w);l.position.set(x,y,z);scene.add(l);
}
// Dimensionless involute profile. Scale XY by module and Z by the specified extrusion.
function profile(z,angle){
 const A=angle*Math.PI/180,R=z/2,rb=R*Math.cos(A),root=R-1.25,outer=R+1;
 const shape=new T.Shape(),pitch=2*Math.PI/z,inv=Math.tan(A)-A;
 const flank=r=>{const t=Math.acos(Math.min(1,rb/r));return pitch/4+inv-Math.tan(t)+t};
 const low=Math.max(rb,root+.035);
 let first=true;
 function point(r,a){
  const x=r*Math.cos(a),y=r*Math.sin(a);
  if(first)shape.moveTo(x,y);else shape.lineTo(x,y);
  first=false;
 }
 for(let j=0;j<z;j++){
  const centre=j*pitch,base=flank(low);
  point(root,centre-pitch/2);point(root,centre-base-.012);
  for(let k=0;k<=9;k++){const r=low+(outer-low)*k/9;point(r,centre-flank(r))}
  point(outer,centre);
  for(let k=9;k>=0;k--){const r=low+(outer-low)*k/9;point(r,centre+flank(r))}
  point(root,centre+base+.012);
 }
 shape.closePath();
 const bore=new T.Path();bore.absarc(0,0,z*.2,0,Math.PI*2,true);shape.holes.push(bore);
 const geo=new T.ExtrudeGeometry(shape,{depth:1,curveSegments:56,bevelEnabled:true,bevelSegments:2,bevelThickness:.008,bevelSize:.009,steps:1});
 geo.translate(0,0,-.5);return geo;
}
const cache=new Map();
const gears=[0xc48649,0x71869f].map(color=>{
 const mesh=new T.Mesh(undefined,new T.MeshPhongMaterial({color,shininess:42,specular:0x65717d}));
 pair.add(mesh);return mesh;
});
let m=3,b=15,angle,zoom=1,target=1,yaw=-.32,pitch=.53,az=yaw,el=pitch,phase=0,playing=false,drag,frame=0,last=0,visible=true;
function request(){if(visible&&!frame)frame=requestAnimationFrame(draw)}
configure=c=>{
 if(angle!==c.a){
  angle=c.a;
  if(!cache.has(angle))cache.set(angle,[profile(20,angle),profile(40,angle)]);
  gears.forEach((mesh,j)=>mesh.geometry=cache.get(angle)[j]);
 }
 target=1;request();
};
function draw(now){
 frame=0;if(!visible)return;
 const dt=Math.min(55,now-last||16);last=now;
 const mix=(v,w,s)=>reduce.matches||Math.abs(w-v)<.0001?w:v+(w-v)*(1-Math.exp(-dt/s));
 const c=cases[chosen];
 m=mix(m,c.m,185);b=mix(b,c.b,185);zoom=mix(zoom,target,96);
 yaw=mix(yaw,az,80);pitch=mix(pitch,el,80);
 if(playing)phase+=dt*.00055;
 gears[0].position.x=-20*m;gears[1].position.x=10*m;
 gears.forEach(g=>g.scale.set(m,m,b));
 gears[0].rotation.z=phase-Math.PI/40;
 gears[1].rotation.z=-phase/2+Math.PI/80;
 pair.rotation.set(pitch,yaw,.23,'XYZ');
 const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
 const h=Math.max(34*Math.max(m,3)/ratio,25*Math.max(m,3))/zoom;
 Object.assign(camera,{left:-h*ratio,right:h*ratio,top:h,bottom:-h});
 camera.position.z=500;camera.updateProjectionMatrix();renderer.render(scene,camera);
 if(playing||m!==c.m||b!==c.b||zoom!==target||yaw!==az||pitch!==el)request();
}
function magnify(k){target=Math.min(4,Math.max(.68,target*k));request()}
$('#plus').onclick=()=>magnify(1.23);$('#minus').onclick=()=>magnify(1/1.23);
$('#reset').onclick=()=>{target=1;az=yaw+Math.atan2(Math.sin(-.32-yaw),Math.cos(-.32-yaw));el=.53;phase=0;request()};
$('#drive').onclick=()=>{playing=!playing;press($('#drive'),playing);$('#drive').textContent=playing?'Pause drive':'Play drive';request()};
canvas.onpointerdown=e=>{
 if(!e.isPrimary)return;
 canvas.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,yaw,pitch};az=yaw;el=pitch;
};
canvas.onpointermove=e=>{
 if(!drag||!e.isPrimary)return;
 az=drag.yaw+(e.clientX-drag.x)*.008;el=drag.pitch+(e.clientY-drag.y)*.008;request();
};
canvas.onlostpointercapture=()=>drag=null;
canvas.onwheel=e=>{if(!e.ctrlKey){e.preventDefault();e.stopPropagation();magnify(Math.exp(-e.deltaY*.0015))}};
canvas.onkeydown=e=>{
 if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','+','=','-'].includes(e.key))return;
 e.preventDefault();
 if(e.key==='Home')return $('#reset').click();
 if(e.key.length===1)return magnify(e.key==='-'?.8:1.25);
 if(e.key==='ArrowLeft'||e.key==='ArrowRight')az+=e.key==='ArrowLeft'?-.14:.14;
 else el+=e.key==='ArrowUp'?-.14:.14;
 request();
};
function fullscreen(on){
 stage.classList.toggle('is-full',on);press($('#expand'),on);
 $('#expand').setAttribute('aria-label',on?'Exit fullscreen':'Fullscreen');
}
$('#expand').onclick=async()=>{
 if(document.fullscreenElement===stage)return document.exitFullscreen();
 if(stage.classList.contains('is-full'))return fullscreen(false);
 try{await stage.requestFullscreen()}catch{fullscreen(true)}
};
document.addEventListener('fullscreenchange',()=>fullscreen(document.fullscreenElement===stage));
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!document.fullscreenElement)fullscreen(false)});
new ResizeObserver(()=>{renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);request()}).observe(canvas);
new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;request()}).observe(stage);
idleOrbit(stage,d=>{if(!drag){az+=d;request()}},$('#orbit'));
configure(cases[0]);
})();
