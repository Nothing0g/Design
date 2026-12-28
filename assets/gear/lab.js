(()=>{
'use strict';
const $=s=>document.querySelector(s), reduce=matchMedia('(prefers-reduced-motion:reduce)');
// Revised report tables 6.5–6.8. D-series 3D runs and original 2D slices.
// Pressure and stress in MPa, travel in micrometres.
const gearAssets=new URL('.',document.currentScript.src);
const cases=[
 [3,20,15,491.79,498.94,485.44,36.87,306.55,4.532,444.00,492.54,285.64,4.589],
 [2,20,15,737.68,697.50,732.34,83.04,462.93,6.568,674.99,739.28,430.03,6.685],
 [4,20,15,368.84,375.06,365.13,21.12,228.19,3.483,330.25,369.15,212.03,3.509],
 [3,22.5,15,468.89,480.29,464.75,33.73,296.39,4.396,423.91,470.40,274.32,4.447],
 [3,25,15,450.49,458.30,444.74,30.60,284.62,4.307,400.99,452.40,263.40,4.346],
 [3,20,10,602.32,610.30,608.74,55.93,376.71,6.749,551.03,615.01,349.14,6.786],
 [3,20,20,425.90,432.94,434.42,27.47,310.14,3.437,404.28,442.66,244.81,3.476]
].map(([m,a,b,h,p,mid,root,vm,u,end,peak,vm2,u2],i)=>({m,a,b,h,p,mid,root,vm,u,end,peak,vm2,u2,id:'G'+(i+1),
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
 const full=$('#dimension').value==='3';
 const url=new URL(c.id+(full?'D':'')+'-'+key+(full&&!plot?'.svg':'.webp'),gearAssets).href;
 const pressure=full?'Centre '+c.mid.toFixed(2)+' · Ends '+c.end.toFixed(2)+' · Highest averaged pressure '+c.peak.toFixed(2)+' MPa':c.p.toFixed(2)+' MPa peak nodal mean · Hertz '+c.h.toFixed(2)+' MPa';
 const legend=[pressure,(full?c.vm:c.vm2).toFixed(2)+' MPa peak equivalent stress',(full?c.u:c.u2).toFixed(3)+' µm maximum displacement · plot units in mm'][plot];
 $('#plotNote').textContent=plot?'Select the ANSYS image to enlarge it. The legend above uses the full nodal results. The displayed range can differ from those values.':full?'The dot marks the centre. Each point shows the highest averaged pressure at that position across the tooth face. The maximum falls between the centre and an edge.':'This slice follows the narrow contact strip across the tooth profile. The blue points show the simulation and the orange curve shows the Hertz calculation.';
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
 $('#delta').textContent=c.id+' · The 3D mid-face pressure is '+(Math.abs(1-c.mid/c.h)*100).toFixed(2)+'% '+(c.mid>c.h?'above':'below')+' Hertz. The 2D averaged peak is '+c.p.toFixed(2)+' MPa.';
 $('#plotCase').value=i;showPlot();configure(c);
}
$('#dimension').onchange=showPlot;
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
catch{$('#fields').hidden=$('#scale').hidden=canvas.hidden=$('#drive').hidden=stage.querySelector('figcaption').hidden=true;$('#backup').hidden=false;configure=c=>{$('#backup').src=new URL(c.id+'D-stress.webp',gearAssets).href;$('#backup').alt=c.id+' equivalent stress'};return}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-130,130,90,-90,1,1200);
const pair=new T.Group();scene.add(pair);
scene.add(new T.HemisphereLight(0xf3f8ff,0x455474,.84));
for(const [x,y,z,w] of [[-3,5,6,1.04],[4,1,3,.55],[3,-4,-2,.9]]){
 const l=new T.DirectionalLight(0xffffff,w);l.position.set(x,y,z);scene.add(l);
}
// Pitch radius R and all cutter dimensions are in modules.
// Roll a rack with a 0.25 m rounded tip against the pitch circle.
// The envelope meets the involute where the tip normal reaches A.
function outline(z,degrees){
 const R=z/2,A=degrees*Math.PI/180,rb=R*Math.cos(A),half=Math.PI/z;
 const xc=Math.PI/4+Math.tan(A)+.25/Math.cos(A),side=[];
 for(let k=0;k<=12;k++){
  const t=Math.PI/2+(A-Math.PI/2)*k/12;
  const x=xc-.25*Math.cos(t), y=-1-.25*Math.sin(t), q=y/Math.tan(t);
  side.push([Math.hypot(R+y,q),(x-q)/R+Math.atan2(q,R+y)]);
 }
 const start=Math.acos(Math.min(1,rb/side[12][0])),end=Math.acos(rb/(R+1));
 for(let k=1;k<=18;k++){
  const t=k<=9?start+(A-start)*k/9:A+(end-A)*(k-9)/9;
  side.push([rb/Math.cos(t),half/2+Math.tan(A)-A-Math.tan(t)+t]);
 }
 const tip=side[side.length-1][1],one=[[R-1.25,-half]];
 for(const [r,a] of side)one.push([r,-a]);
 one.push([R+1,-tip/2],[R+1,0],[R+1,tip/2],...side.reverse());
 return one;
}
// Corresponding rings keep the same vertex order throughout the angle change.
function body(z){
 const g=new T.BufferGeometry(),count=outline(z,20).length*z,indices=[];
 const xyz=new T.BufferAttribute(new Float32Array(count*8*3),3);
 g.setAttribute('position',xyz);
 const rim=new Float32Array(count*8);
 for(let n=0;n<count;n++)rim.set([1,0,1,0,1,1,1,1],n*8);
 g.setAttribute('rim',new T.BufferAttribute(rim,1));
 for(let j=0;j<count;j++){
  const a=j*8,b=((j+1)%count)*8;
  for(const [s,t] of [[0,1],[3,2],[4,5],[7,6]]){
   indices.push(a+s,a+t,b+t,a+s,b+t,b+s);
  }
 }
 g.setIndex(indices);
 function update(deg){
  const one=outline(z,deg);
  let j=0;
  for(let i=0;i<z;i++)for(const [r,a] of one){
   const p=a+2*Math.PI*i/z+Math.PI/(2*z),x=Math.cos(p),y=Math.sin(p);
   const u=z*.2;
   // Face annuli, then outer wall and bore with separate normals.
   xyz.setXYZ(j,u*x,u*y,.5);xyz.setXYZ(j+1,r*x,r*y,.5);
   xyz.setXYZ(j+2,u*x,u*y,-.5);xyz.setXYZ(j+3,r*x,r*y,-.5);
   xyz.setXYZ(j+4,r*x,r*y,.5);xyz.setXYZ(j+5,r*x,r*y,-.5);
   xyz.setXYZ(j+6,u*x,u*y,.5);xyz.setXYZ(j+7,u*x,u*y,-.5);
   j+=8;
  }
  xyz.needsUpdate=true;g.computeVertexNormals();
 }
 update(20);
 return {g,update};
}
const weights=new T.Vector3(),goal=new T.Vector3();
const geometry=[body(20),body(40)];
// Two neighbouring pairs can share the line of action. Lengths are in modules.
const contacts=[10,-20].map(radius=>({radius,points:[new T.Vector4(),new T.Vector4()],share:new T.Vector2()}));
function updateContact(phase,angle){
 const a=angle*Math.PI/180,s=Math.sin(a),c=Math.cos(a),basePitch=Math.PI*c;
 const reach=r=>Math.sqrt((r+1)**2-(r*c)**2)-r*s;
 const entry=basePitch-reach(20),exit=reach(10);
 const turn=-phase*10/Math.PI,run=(turn-Math.floor(turn))*basePitch;
 // Smooth illustrative load transfer over the double-contact interval.
 const u=Math.max(0,Math.min(1,(run-entry)/(exit-entry))),take=u*u*(3-2*u);
 for(const {radius:r,points,share} of contacts){
  share.set(1-take,take);
  for(let i=0;i<2;i++){
   const distance=run-i*basePitch;
   const x=r+s*distance,y=-c*distance;
   // Transform the common contact point into the rotating gear's local frame.
   const rotation=phase*10/r,cs=Math.cos(rotation),sn=Math.sin(rotation);
   const rootAngle=-distance/(r*c)-rotation+1.48/r;
   const rootRadius=r-Math.sign(r)*1.25;
   points[i].set(x*cs+y*sn,y*cs-x*sn,rootRadius*Math.cos(rootAngle),rootRadius*Math.sin(rootAngle));
  }
 }
}
const gears=[0xba793c,0x687e99].map((color,i)=>{
 const material=new T.MeshPhongMaterial({color,shininess:34,specular:0x3d424c});
 // Schematic contours along the line of action in module units. Peaks are read
 // from the case table. These functions do not interpolate solver nodes.
 material.extensions={derivatives:true};
 material.onBeforeCompile=shader=>{
  shader.uniforms.pairA={value:contacts[i].points[0]};
  shader.uniforms.pairB={value:contacts[i].points[1]};
  shader.uniforms.share={value:contacts[i].share};
  shader.uniforms.fields={value:weights};
  shader.uniforms.radiusSigned={value:i?-20:10};
  shader.vertexShader='attribute float rim; varying float edgeFraction; varying vec3 localPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;edgeFraction=rim;');
  shader.fragmentShader=`varying float edgeFraction; varying vec3 localPoint;
   uniform vec3 fields;
   uniform vec4 pairA,pairB;
   uniform vec2 share;
   uniform float radiusSigned;
   vec3 ramp(float v){
    vec3 cold=mix(vec3(.024,.10,.47),vec3(.01,.73,.97),smoothstep(.0,.34,v));
    vec3 warm=mix(vec3(.09,.85,.56),vec3(1.,.84,.06),smoothstep(.52,.78,v));
    return mix(mix(cold,warm,smoothstep(.32,.53,v)),vec3(.97,.10,.03),smoothstep(.75,1.,v));
   }
  `+shader.fragmentShader.replace('#include <output_fragment>',`
   vec2 p=localPoint.xy;
   vec2 distances=vec2(length(p-pairA.xy),length(p-pairB.xy));
   vec2 roots=vec2(length(p-pairA.zw),length(p-pairB.zw));
   float pin=step(0.,radiusSigned);
   float edge=1.-smoothstep(0.,max(.002,fwidth(edgeFraction)*1.4),edgeFraction);
   vec2 amplitude=sqrt(share);
   float stress=dot(amplitude,exp(-2.4*distances)+.14*exp(-.65*distances))
                +.145*dot(share,exp(-2.1*roots*roots));
   float bend=clamp((length(p)-8.)/13.,0.,1.);
   float travel=mix(.32*dot(share,exp(-.38*distances))*bend,clamp(length(p)/11.-.43*dot(share,exp(-.44*distances)),0.,1.),pin);
   float pressure=dot(amplitude,sqrt(max(vec2(0.),1.-distances*distances*3.5)));
   vec3 tint=fields.x*ramp(min(1.,stress))+fields.y*ramp(travel)+fields.z*ramp(pressure);
   float strength=dot(fields,vec3(1.));
   outgoingLight=outgoingLight*(1.-strength)+tint*(.48+.52*abs(normal.z)) + vec3(.50,.68,.86)*edge*strength*.68;
   #include <output_fragment>`);
 };
 const mesh=new T.Mesh(geometry[i].g,material);pair.add(mesh);return mesh;
});
let mode=0,focus=0,userPaused=false;
let m=3,b=15,angle=20,zoom=1,target=1,yaw=-.32,pitch=.53,az=yaw,el=pitch,phase=0,playing=false,drag,frame=0,last=0,visible=true;
function request(){if(visible&&!frame)frame=requestAnimationFrame(draw)}
const tabs=[...$('#fields').children];
function scaleInfo(){
 const c=cases[chosen];
 $('#metric').textContent=['20 / 40 teeth · 2:1 reduction','Stress · 3D','Deformation · 3D','Contact pressure · 3D'][mode];
 $('#scale i').hidden=!mode;
 $('#scale strong').textContent=['',c.vm.toFixed(2)+' MPa',c.u.toFixed(3)+' µm',c.mid.toFixed(2)+' MPa'][mode];
}
function drive(on){
 playing=on;
 press($('#drive'),on);
 $('#drive').textContent=on?'Pause drive':'Play drive';
 request();
}
function field(i){
 mode=i;tabs.forEach((t,j)=>press(t,i===j));
 if(i){
  if((i===1||i===3)&&!userPaused&&!reduce.matches)drive(true);
  az=yaw+Math.atan2(Math.sin(-.19-yaw),Math.cos(-.19-yaw));el=.24;
 }
 goal.set(+(i===1),+(i===2),+(i===3));
 target=i===3?3.6:i===1?2.15:1;scaleInfo();request();
}
tabs.forEach((t,i)=>t.onclick=()=>field(i));
configure=()=>{scaleInfo();request()};
function draw(now){
 frame=0;if(!visible)return;
 const dt=last?Math.min(55,now-last):16;last=now;
 let moving=false;
 function mix(v,w,s){
  if(reduce.matches||Math.abs(w-v)<.0001)return w;
  moving=true;return v+(w-v)*(1-Math.exp(-dt/s));
 }
 const c=cases[chosen];
 m=mix(m,c.m,160);b=mix(b,c.b,160);zoom=mix(zoom,target,140);
 const next=mix(angle,c.a,125);
 if(next!==angle){angle=next;geometry.forEach(g=>g.update(angle))}
 yaw=mix(yaw,az,80);pitch=mix(pitch,el,80);
 if(playing)phase-=dt*.00055;
 updateContact(phase,angle);
 for(const axis of ['x','y','z'])weights[axis]=mix(weights[axis],goal[axis],112);
 focus=mix(focus,mode===1||mode===3?1:0,140);
 gears[0].position.x=-20*m;gears[1].position.x=10*m;
 gears.forEach(g=>g.scale.set(m,m,b));
 gears[0].rotation.z=phase;
 gears[1].rotation.z=-phase/2;
 pair.rotation.set(pitch,yaw,.20,'XYZ');
 pair.position.set(10*m*focus,0,0).applyQuaternion(pair.quaternion);
 const ratio=canvas.clientWidth/Math.max(1,canvas.clientHeight);
 const h=Math.max(34.5/ratio,25)*Math.max(m,3.38)/zoom;
 Object.assign(camera,{left:-h*ratio,right:h*ratio,top:h,bottom:-h});
 camera.position.z=500;camera.updateProjectionMatrix();renderer.render(scene,camera);
 if(playing||moving)request();
}
function magnify(k){target=Math.min(4,Math.max(.68,target*k));request()}
$('#plus').onclick=()=>magnify(1.23);$('#minus').onclick=()=>magnify(1/1.23);
$('#reset').onclick=()=>{field(0);target=1;az=yaw+Math.atan2(Math.sin(-.32-yaw),Math.cos(-.32-yaw));el=.53;phase=0;request()};
$('#drive').onclick=()=>{userPaused=playing;drive(!playing)};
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
