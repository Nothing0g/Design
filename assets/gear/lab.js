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
catch{$('#mesh').hidden=true;$('#fields').hidden=$('#scale').hidden=canvas.hidden=$('#drive').hidden=stage.querySelector('figcaption').hidden=true;$('#backup').hidden=false;configure=c=>{$('#backup').src=new URL(c.id+'D-stress.webp',gearAssets).href;$('#backup').alt=c.id+' equivalent stress'};return}
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new T.Scene(),camera=new T.OrthographicCamera(-130,130,90,-90,1,1200);

scene.add(new T.HemisphereLight(0xf3f8ff,0x455474,.84));
for(const [x,y,z,w] of [[-3,5,6,1.04],[4,1,3,.55],[3,-4,-2,.9]]){
 const l=new T.DirectionalLight(0xffffff,w);l.position.set(x,y,z);scene.add(l);
}
// D-series surface export. The ten-word header contains the vertex count,
// triangle and quad counts, then indices for SEQV, USUM, PRES, root S1 and centre PRES.
// Each row holds signed node ID (positive pinion), XYZ, SEQV, UX/UY/UZ, USUM, PRES, S1.
const V=T.Vector3, group=new T.Group(), ray=new T.Raycaster(), ndc=new T.Vector2();
scene.add(group);
const tabs=[...$('#fields').children],pin=$('#probe-pin'),probe=$('#gear-readout'),wire=$('#mesh');
let mode=0,model,version=0,playing=!reduce.matches,lines=false,phase=0,drag,shown=true,frame=0,last=0;
let yaw=-.32,pitch=.53,az=yaw,el=pitch,roll=.2,selected=-1,zoom=1,target=1,span=85,warp=1;
const centre=new V(),cache=new Map();

const gradient=['#143b94','#009ce4','#18c2a2','#f9d646','#ec442e'];
function request(){if(shown&&!frame)frame=requestAnimationFrame(draw)}
function read(buffer,c){
 const header=new Uint32Array(buffer,0,10),n=header[0],data=new Float32Array(buffer,40,n*11);
 let offset=40+n*44;
 const surfaces=[[],[],[],[],[]];
 for(let g=1;g<=4;g++){
  const size=g===1?3:4,idx=new Uint16Array(buffer,offset,header[g]*size);
  offset+=idx.byteLength;
  for(let i=0;i<idx.length;i+=size){
   const face=idx.subarray(i,i+size);
   if(g<=2){
    surfaces[0].push(face);
    surfaces[data[face[0]*11]>0?1:2].push(face);
   }else surfaces[g].push(face);
  }
 }
 if(offset!==buffer.byteLength)throw Error('Incomplete mesh');
 const parts=surfaces.map(faces=>{
  const tri=[],opposite=[],edges=[],seen=new Set(),nodes=new Set();
  for(const f of faces){
   tri.push(f[0],f[1],f[2]);opposite.push(f[3]??f[0]);if(f.length===4)opposite.push(f[1]);
   if(f.length===4)tri.push(f[0],f[2],f[3]);
   // Draw only the source element edges. A rendered quad has no diagonal in the mesh.
   for(let j=0;j<f.length;j++){
    const a=f[j],b=f[(j+1)%f.length],k=Math.min(a,b)*n+Math.max(a,b);
    nodes.add(a);
    if(!seen.has(k)){seen.add(k);edges.push(a,b)}
   }
  }
  return {tri,edges,nodes,opposite};
 });
 const peaks=Array.from(header.slice(5));
 [c.vm,c.u,c.peak,c.root,c.mid].forEach((v,j)=>{
  const a=data[11*peaks[j]+[4,8,9,10,9][j]]*(j===1?1000:1);
  if(Math.abs(a-v)>.0052)throw Error('Unexpected case data');
 });
 return {n,c,data,parts,peaks};
}
async function fetchRun(c){
 const response=await fetch(new URL(c.id+'D.bin',gearAssets));
 if(!response.ok)throw Error('Missing mesh');
 const buf=await response.arrayBuffer();
 const plain=new Uint8Array(buf)[0]===31?await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():buf;
 return read(plain,c);
}
const material=new T.ShaderMaterial({
 side:T.DoubleSide,
 uniforms:{ramp:{value:gradient.map(hex=>new T.Vector3(...[1,3,5].map(j=>parseInt(hex.slice(j,j+2),16)/255)))}},
 vertexShader:'attribute float value; varying float v; void main(){v=value;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform vec3 ramp[5]; varying float v;
 void main(){float f=clamp(v,0.,1.)*4.;
 vec3 c=f<1.?mix(ramp[0],ramp[1],f):f<2.?mix(ramp[1],ramp[2],f-1.):f<3.?mix(ramp[2],ramp[3],f-2.):mix(ramp[3],ramp[4],f-3.);
 gl_FragColor=vec4(c,1.);}`
});
const meshInk=new T.LineBasicMaterial({color:0x081727,transparent:true,opacity:.49,depthWrite:false});
const alloy=[0xbc8045,0x72869c].map(color=>new T.MeshPhongMaterial({color,side:T.DoubleSide,flatShading:true,shininess:20}));
for(const mat of [material,...alloy])Object.assign(mat,{polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1});
function surface(run,index,mat,cx=0){
 const geo=new T.BufferGeometry(),edge=new T.BufferGeometry(),part=run.parts[index];
 const pos=new T.BufferAttribute(new Float32Array(3*run.n),3);
 for(let i=0;i<run.n;i++)pos.setXYZ(i,run.data[11*i+1]-cx,run.data[11*i+2],run.data[11*i+3]);
 geo.userData.opposite=part.opposite;geo.setAttribute('position',pos);geo.setIndex(part.tri);
 edge.setAttribute('position',pos);edge.setIndex(part.edges);
 const obj=new T.Mesh(geo,mat),net=new T.LineSegments(edge,meshInk);
 obj.position.x=cx;obj.add(net);net.visible=lines;
 obj.frustumCulled=net.frustumCulled=false;
 return obj;
}
function dispose(obj){if(obj)obj.traverse(o=>o.geometry?.dispose())}
function resetModel(){
 group.clear();if(!model)return;
 group.add(...model.gears);centre.set(10*model.c.m,0,0);
 span=34*model.c.m;roll=.2;target=zoom=1;az=yaw=-.32;el=pitch=.53;
}
function number(v){const factor=mode===2?1000:100;return (Math.sign(v)*Math.round(Math.abs(+v.toFixed(4))*factor+1e-8)/factor).toFixed(mode===2?3:2)}
function labelNode(){
 if(!mode||!model||selected<0)return;
 const i=selected*11,d=model.data;
 $('#sample').textContent='Node '+Math.abs(d[i])+' · '+number(model.val[selected])+unit();
 $('#coords').textContent='Initial XYZ (mm)  '+[1,2,3].map(k=>d[i+k].toFixed(4)).join('  /  ');
}
function unit(){return mode===2?' µm':' MPa'}
function focusNode(n,close){
 if(!model||!mode)return;
 selected=n;labelNode();
 centre.fromBufferAttribute(model.field.geometry.attributes.position,n);
 const c=model.c;
 span=close?[0,.22*c.m,5*c.m,.22*c.m,1.15*c.m][mode]:34*c.m;
 target=zoom=1;
 yaw=az=0;roll=0;pitch=el=Math.PI;
 if(mode===2){pitch=el=.14;yaw=az=1.38}
 if(mode===3){pitch=el=Math.PI/2;roll=c.a*Math.PI/180}
 if(mode===4){pitch=el=Math.PI/2;roll=.45}
 request();
}
function fit(){
 if(!model)return;
 if(!solved){closeUp=false;viewPair();driveUI()}
 else{
  focusNode(model.peaks[mode-1],false);
  const c=model.c;
  if(mode<3){centre.set(10*c.m,0,0);pitch=el=mode===1?Math.PI:.4;az=yaw=0}
  else{const box=new T.Box3();const pt=new V();for(const i of model.parts[mode].nodes)box.expandByPoint(pt.fromBufferAttribute(model.field.geometry.attributes.position,i));
   box.getCenter(centre);span=box.getSize(pt).length()*.56}
 }
 request();
}
function result(){
 const {data:d,n,parts,peaks}=model;
 const part=mode<3?0:mode;
 const obj=surface(model,part,material),positions=obj.geometry.attributes.position;
 const values=model.val=new Float32Array(n);
 let low=0;
 for(const i of parts[part].nodes){
  const j=11*i;
  values[i]=mode===1?d[j+4]:mode===2?d[j+8]*1000:mode===3?d[j+9]:d[j+10];
  if(mode===2)positions.setXYZ(i,d[j+1]+warp*d[j+5],d[j+2]+warp*d[j+6],d[j+3]+warp*d[j+7]);
  low=Math.min(low,values[i]);
 }
 const high=values[peaks[mode-1]];
 obj.geometry.setAttribute('value',new T.BufferAttribute(values.map(v=>(v-low)/(high-low)),1));
 model.field=obj;group.add(obj);
 $('#metric').textContent=number(low);
 $('#scale strong').textContent=number(high)+unit();
 $('#quantity').textContent=['','Equivalent stress','Total displacement','Pinion flank · nodal mean','Pinion fillets · principal stress'][mode];
 focusNode(peaks[mode-1],true);
}
// Qualitative motion only. One pitch-point solution cannot supply a history.
let solved=false,closeUp=false;
const phaseBar=$('#phase'),step=Math.PI/10;
const moving=[10,-20].map(R=>new T.ShaderMaterial({
 side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,
 uniforms:{ramp:material.uniforms.ramp,R:{value:R},spin:{value:0},moduleSize:{value:3},
  action:{value:new T.Vector2()},offsets:{value:new T.Vector2()},shares:{value:new T.Vector2()},
  kind:{value:1},gain:{value:1}},
 vertexShader:`uniform float spin,moduleSize,R;
 varying vec2 p; varying vec3 eye;
 void main(){
  float c=cos(spin),s=sin(spin);
  p=mat2(c,s,-s,c)*position.xy/moduleSize-vec2(R,0.);
  eye=(modelViewMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*vec4(eye,1.);
 }`,
 fragmentShader:`uniform vec3 ramp[5];
 uniform vec2 action,offsets,shares;
 uniform float R,gain;
 uniform int kind;
 varying vec2 p; varying vec3 eye;
 float spot(vec2 delta,float width){return exp(-dot(delta,delta)/(width*width));}
 float pairField(float s,float load){
  vec2 d=p-s*action;
  // Rotate the loaded tooth's fillet about its own shaft.
  float theta=(s/action.y+.40)/R;
  vec2 root=(R-sign(R)*1.2)*vec2(cos(theta),sin(theta))-vec2(R,0.);
  float bend=spot(p-root,.52);
  if(kind==4)return R>0.?load*bend:0.;
  if(kind==3)return sqrt(load)*spot(d,.27);
  if(kind==1)return sqrt(load)*spot(d,.45)+load*(.40*bend+.18*spot(d,1.25));
  return load*spot(d,1.05);
 }
 void main(){
  float v=pairField(offsets.x,shares.x)+pairField(offsets.y,shares.y);
  if(kind==2){
   float radial=length(p+vec2(R,0.));
   v=R>0.?radial/11.*(1.-.50*v):.49*v;
  }
  float f=clamp(gain*v,0.,1.)*4.;
  vec3 c=f<1.?mix(ramp[0],ramp[1],f):f<2.?mix(ramp[1],ramp[2],f-1.):f<3.?mix(ramp[2],ramp[3],f-2.):mix(ramp[3],ramp[4],f-3.);
  vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
  gl_FragColor=vec4(c*(.66+.34*abs(n.z)),1.);
 }`
}));
function rotatePair(){
 const c=model.c,a=c.a*Math.PI/180,x=Math.sin(a),y=Math.cos(a);
 // Distances along the line of action in modules. Adjacent pairs are one base pitch apart.
 const base=Math.PI*y,s=phase%step/step*base;
 const reach=r=>Math.sqrt((r+1)**2-(r*y)**2)-r*x;
 const transfer=T.MathUtils.smoothstep(s,base-reach(20),reach(10));
 model.gears.forEach((gear,j)=>{
  gear.rotation.z=j?-phase/2:phase;
  const u=moving[j].uniforms;
  u.spin.value=gear.rotation.z;u.action.value.set(x,y);
  u.offsets.value.set(s,s-base);u.shares.value.set(1-transfer,transfer);
 });
 if(mode){
  if(playing)phaseBar.value=s/base*1000;
  const angle=(Number(phaseBar.value)*.018).toFixed(1)+'°';
  if(angle!==$('#angle').textContent)$('#angle').textContent=angle;
 }
}
function driveUI(){
 press($('#drive'),playing&&!solved);$('#drive').textContent=playing?'Pause drive':'Play drive';
 $('#drive').hidden=solved;
 $('#display').hidden=!mode;
 press($('#motion'),!solved);press($('#static-run'),solved);
 $('#scrub').hidden=solved||!mode;
 $('#contact-view').hidden=solved;
 press($('#contact-view'),closeUp);
 request();
}
function viewPair(){
 resetModel();
 if(mode){
  span=29*model.c.m;az=yaw=0;el=pitch=.17;roll=0;
  if(closeUp){centre.set(0,0,0);span=4.3*model.c.m;el=pitch=0}
 }
}
function field(i){
 const keep=model&&mode&&i&&!solved&&group.children.includes(model.gears[0]);
 if(model&&!reduce.matches)canvas.animate([{opacity:.62},{opacity:1}],{duration:180});
 mode=i;selected=-1;pin.hidden=true;
 if(!i){solved=false;closeUp=false}
 tabs.forEach((t,j)=>press(t,i===j));
 $('#centre').hidden=i!==3;$('#warp').hidden=i!==2;
 probe.hidden=!solved||!model;$('#scale i').hidden=!i||!model;
 $('#orbit').hidden=!!i;$('#fit').hidden=!i;
 $('#scale strong').textContent='';
 $('#metric').textContent=model?'20 / 40 teeth · 2:1 reduction':'Loading mesh…';
 driveUI();if(!model)return;
 group.clear();dispose(model.field);model.field=null;
 if(solved){result();if(i===2)fit();return}
 const c=model.c,key=['','vm','u','peak','root'][i];
 const gain=i?c[key]/Math.max(...cases.map(row=>row[key])):1;
 model.gears.forEach((gear,j)=>{
  gear.material=i?moving[j]:alloy[j];
  const u=moving[j].uniforms;
  u.kind.value=i;u.moduleSize.value=c.m;u.gain.value=gain;
 });
 if(i){
  $('#metric').textContent='Low';$('#scale strong').textContent='High · illustrative';
  $('#reference-value').textContent='Static '+c.id+'D peak · '+number(c[key])+unit();
  phaseBar.value=phase%step/step*1000;
 }
 if(keep)group.add(...model.gears);else viewPair();
 request();
}
$('#motion').onclick=()=>{if(solved){solved=false;field(mode)}};
$('#static-run').onclick=()=>{if(!solved){solved=true;field(mode)}};
$('#contact-view').onclick=()=>{if(model){closeUp=!closeUp;viewPair();driveUI()}};
phaseBar.oninput=()=>{
 playing=false;phase=Math.floor(phase/step)*step+step*Math.min(.999999,Number(phaseBar.value)/1000);
 driveUI();
};
configure=async c=>{
 const ticket=++version;
 if(model){dispose(model.field);model.gears.forEach(dispose)}
 group.clear();model=null;field(mode);
 try{
  if(!cache.has(c.id))cache.set(c.id,fetchRun(c));
  const run=await cache.get(c.id);
  if(ticket!==version)return;
  model={...run,gears:[surface(run,1,alloy[0],-10*c.m),surface(run,2,alloy[1],20*c.m)]};
  field(mode);
 }catch(err){
  cache.delete(c.id);
  if(ticket!==version)return;
  console.error(err);$('#metric').textContent='Mesh unavailable. See the solver plots below.';
 }
};
tabs.forEach((t,i)=>t.onclick=()=>field(i));
$('#drive').onclick=()=>{playing=!playing;driveUI()};
wire.onclick=()=>{
 lines=!lines;press(wire,lines);
 for(const obj of [...(model?.gears||[]),model?.field])if(obj)obj.children[0].visible=lines;
 request();
};
$('#peak').onclick=()=>focusNode(model.peaks[mode-1],true);
$('#centre').onclick=()=>focusNode(model.peaks[4],true);
$('#warp').onclick=()=>{const view=[yaw,pitch,roll,span,zoom,centre.clone()];warp=warp===1?100:1;$('#warp').textContent='Shape ×'+warp;press($('#warp'),warp!==1);field(mode);[az,el,roll,span,target]=view;yaw=az;pitch=el;zoom=target;centre.copy(view[5])};
$('#fit').onclick=fit;
$('#reset').onclick=()=>{phase=0;phaseBar.value=0;fit()};
function draw(now){
 frame=0;if(!shown||!model)return;
 const dt=last?Math.min(55,now-last):16;last=now;
 const mix=(v,w)=>reduce.matches||Math.abs(v-w)<.0001?w:v+(w-v)*(1-Math.exp(-dt/82));
 yaw=mix(yaw,az);pitch=mix(pitch,el);zoom=mix(zoom,target);
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 const ratio=w/h;
 if(model){
  if(!solved){
   if(playing)phase=(phase+dt*.00016)%(Math.PI*4);
   rotatePair();
  }
 }
 group.rotation.set(pitch,yaw,roll,'YXZ');
 group.position.copy(centre).applyQuaternion(group.quaternion).negate();
 const overview=model&&mode&&!solved&&!closeUp;
 const half=overview?model.c.m*Math.max(22.2,33/ratio)/zoom:span*Math.max(solved&&span!==34*model?.c.m?1:.78,1/ratio)/zoom;
 Object.assign(camera,{left:-half*ratio,right:half*ratio,top:half,bottom:-half});
 camera.position.z=500;camera.updateProjectionMatrix();
 renderer.setViewport(0,0,w,h);renderer.render(scene,camera);
 if(model&&solved){
  const point=new V().fromBufferAttribute(model.field.geometry.attributes.position,selected);
  point.applyMatrix4(model.field.matrixWorld).project(camera);
  const x=(1+point.x)*w/2,y=(1-point.y)*h/2;
  pin.hidden=x<0||x>w||y<0||y>h;
  pin.style.left=canvas.offsetLeft+x+'px';pin.style.top=canvas.offsetTop+y+'px';
 }
 if((playing&&!solved&&model)||zoom!==target||yaw!==az||pitch!==el)request();
}
function pick(e){
 if(!model||!solved)return;
 const b=canvas.getBoundingClientRect();
 ndc.set(2*(e.clientX-b.left)/b.width-1,1-2*(e.clientY-b.top)/b.height);
 ray.setFromCamera(ndc,camera);
 const hit=ray.intersectObject(model.field,false)[0];if(!hit)return;
 const p=model.field.worldToLocal(hit.point),pos=model.field.geometry.attributes.position,v=new V();
 let best=Infinity;
 for(const id of [hit.face.a,hit.face.b,hit.face.c,model.field.geometry.userData.opposite[hit.faceIndex]]){
  const d=v.fromBufferAttribute(pos,id).distanceToSquared(p);
  if(d<best){best=d;selected=id}
 }
 labelNode();request();
}
function magnify(k){target=Math.min(mode?span/.035:6,Math.max(mode?span/(model?.c.m||3)/60:.68,target*k));request()}
$('#plus').onclick=()=>magnify(1.4);$('#minus').onclick=()=>magnify(1/1.4);
canvas.onpointerup=e=>{if(drag&&e.isPrimary&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)pick(e)};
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
new IntersectionObserver(([entry])=>{shown=entry.isIntersecting;request()}).observe(stage);
idleOrbit(stage,d=>{if(!drag&&!mode){az+=d;request()}},$('#orbit'));
configure(cases[0]);
})();
