// The hero works as a static photograph until the 3D scene is ready.
(()=>{
 'use strict';
 const T=window.THREE,hero=document.querySelector('#hero'),stage=hero?.querySelector('.landscape');
 const button=hero?.querySelector('.plane-mode');
 if(!T||!stage||!button)return;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)'),small=matchMedia('(max-width:760px)');
 // Skip GPU setup when returning directly to a lower section.
 const deferred=document.hidden||stage.getBoundingClientRect().bottom<=0||
   (location.hash.length>1&&!['#hero','#content'].includes(location.hash));
 let started=false;
 if(deferred){
  const watch=new IntersectionObserver(([entry])=>{
   if(!entry.isIntersecting||document.hidden)return;
   watch.disconnect();init();
  },{rootMargin:'320px 0px'});
  // Wait for native hash/scroll restoration before testing the viewport.
  window.addEventListener('pageshow',()=>{if(!started)watch.observe(stage)},{once:true});
  document.addEventListener('visibilitychange',()=>{
   if(!document.hidden&&!started){watch.unobserve(stage);watch.observe(stage)}
  });
 }
 if(!deferred)init();
 function init(){
 started=true;
 const canvas=document.createElement('canvas');
 canvas.className='sailplane';
 canvas.setAttribute('aria-hidden','true');
 let renderer;
 try{renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})}
 catch{return}
 const V=T.Vector3,scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,1,260);
 const craft=new T.Group(),interior=new T.Group(),shells=[];
 scene.add(craft);craft.add(interior);
 const landscape=stage.querySelector('img');
 const skyMap=new T.Texture(landscape);
 const reflectSky=()=>{skyMap.needsUpdate=true;request()};
 if(landscape.complete&&landscape.naturalWidth)skyMap.needsUpdate=true;
 else landscape.addEventListener('load',reflectSky,{once:true});
 const night={value:0},reveal={value:0};
 // Satin composite, tinted canopy and painted stripes share a world-space sky reflection.
 function skin(part){
  return new T.ShaderMaterial({
   side:T.DoubleSide,uniforms:{part:{value:part},night,reveal,clouds:{value:skyMap}},
   vertexShader:`
    uniform float part;varying vec3 local,N,eye;
    void main(){
     vec4 view=modelViewMatrix*vec4(position,1.);
     eye=-view.xyz;N=normalMatrix*normal;local=position;if(part==0.)local.z/=1.09;
     gl_Position=projectionMatrix*view;
    }`,
   fragmentShader:`
    varying vec3 local,N,eye;
    uniform float part,night,reveal;
    uniform sampler2D clouds;
    float band(float a,float b,float v,float softness){
     return smoothstep(a-softness,a+softness,v)*(1.-smoothstep(b-softness,b+softness,v));
    }
    void main(){
     vec3 n=normalize(N),e=normalize(eye);
     if(dot(n,e)<0.)n=-n;
     vec3 light=normalize(vec3(-.67,.53,.52));
     vec3 ref=reflect(-e,n);
     float facing=max(0.,dot(n,e));
     float fresnel=pow(1.-facing,3.);
     float sky=smoothstep(-.55,.75,ref.y);
     float diffuse=.696+.286*dot(n,light)+.095*n.y+.05*facing;
     float stripe=0.;
     if(part==2.)stripe=band(.84,1.01,local.y-.92*local.x,.019)+band(1.08,1.24,local.y-.92*local.x,.019);
     if(part==1.)stripe=band(7.44,7.52,abs(local.x),.015);
     vec3 paint=mix(vec3(.973,.986,1.),vec3(.105,.31,.57),stripe);
     vec3 c=paint*diffuse+vec3(.09,.11,.14)*sky;
     c+=vec3(.18)*fresnel+.34*pow(max(dot(ref,light),0.),52.);
     // The underside picks up the cool horizon and a warmer reflection from the hills.
     c+=vec3(.074,.068,.053)*band(-.73,-.29,ref.y,.16);
     float level=ref.y-.065*ref.x;
     c+=vec3(.105,.091,.062)*smoothstep(.28,.92,-ref.y);
     c+=.125*band(-.12,.04,level,.041)+.086*band(.08,.42,level,.08);
     c+=.37*pow(max(dot(ref,light),0.),220.);
     if(part==1.||part==3.)c+=.17*band(.35,.64,level,.11);
     if(part==1.){
      float span=abs(local.x)/8.05;
      float chord=1.32*(1.-.48*span-.33*span*span);
      float flap=local.z-(.26-.20*span-.48*span*span-.36*chord);
      c-=.15*band(-.009,.009,flap,.009)*band(.46,.915,span,.008);
      c-=.12*band(.435,.438,span,.002);
     }
     if(part==0.){
      float z=local.z;
      float canopy=local.y-.078-.117*(z-1.15)*(z-1.15)+.068*band(1.55,2.08,z,.23);
      c-=.091*band(-.16,-.143,local.y,.012)*band(-1.26,2.80,z,.12);
      c-=.10*band(-.256,-.245,z,.008);
      c-=.18*band(-.082,-.066,canopy,.012)*band(-.04,2.35,z,.08);
      float windowMask=smoothstep(-.018,.018,canopy)*band(-.08,2.56,z,.04);
      float front=smoothstep(2.887,2.894,z);
      // Reflect the actual ridge and cloud bank in the curved glazing.
      float h=ref.y-.12*ref.x-.68;
      vec2 uv=vec2(.26+.246*ref.x,.163+.36*h);
      vec3 ridge=texture2D(clouds,clamp(uv,.003,.55)).rgb;
      float cloud=smoothstep(.58,.99,ridge.r);
      vec3 glass=mix(vec3(.018,.034,.083),vec3(.125,.226,.381),sky);
      glass+=vec3(.48,.455,.43)*cloud*band(-.41,.075,h,.043);
      glass+=.11*band(.08,.14,h,.018)+.13*band(.34,.56,h,.15);
      glass*=.57+.43*smoothstep(.02,.32,canopy);
      glass+=.23*fresnel+.18*band(-.82,-.72,ref.x+.19*ref.y,.06);
      glass+=.28*band(.017,.032,canopy,.01);
      glass-=.081*band(-.016,.022,z-.2,.012);
      float sun=max(0.,dot(ref,normalize(vec3(-.44,.886,.15))));
      float gleam=band(.048,.075,canopy-.09*(z-1.37),.021);
      glass+=.22*gleam*smoothstep(1.56,2.15,z);
      glass+=.18*band(.69,.74,ref.y-.31*ref.x,.036);
      glass+=vec3(.88,.92,1.)*(1.65*pow(sun,310.)+.35*pow(sun,31.));
      c+=.24*band(-.062,-.041,canopy,.009);
      c=mix(c,vec3(.053,.09,.145),smoothstep(-.033,-.018,canopy)*band(-.11,2.58,z,.03));
      c=mix(c,glass,windowMask);
      c=mix(c,vec3(.09,.11,.13),front);
     }
     c*=mix(vec3(1.),vec3(.70,.77,.89),night);
     float scan=smoothstep(0.,1.,clamp((reveal*9.6-abs(local.x))*.67,0.,1.));
     float edge=pow(1.-facing,4.);
     vec3 blue=mix(vec3(.11,.3,.52),vec3(.64,.83,1.),night);
     c=mix(c,blue,scan*.86);
     gl_FragColor=vec4(c,1.-scan*(.91-.46*edge));
    }`
  })
 }
 // Join successive cross-sections without duplicating the seam vertices.
 function loft(count,segments,sample,part){
  const pos=new Float32Array((count+1)*segments*3);
  const idx=new Uint16Array(count*segments*6);
  let v=0,f=0;
  for(let j=0;j<=count;j++)for(let k=0;k<segments;k++){
   const p=sample(j/count,k*2*Math.PI/segments);
   pos[v++]=p.x;pos[v++]=p.y;pos[v++]=p.z;
   if(j){
    const a=(j-1)*segments+k,b=(j-1)*segments+(k+1)%segments;
    idx[f++]=a;idx[f++]=b;idx[f++]=a+segments;idx[f++]=b;idx[f++]=b+segments;idx[f++]=a+segments
   }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();
  const mesh=new T.Mesh(g,skin(part));mesh.renderOrder=2;
  craft.add(mesh);shells.push(mesh);
 }
 // +Z is the nose. Sections store axial station, half-width, crown and keel.
 const stations=[
  [-5.25,.004,.045,.037],[-5.08,.067,.11,-.03],[-4.7,.085,.124,-.06],[-3.6,.107,.139,-.094],
  [-2.2,.153,.18,-.174],[-1.36,.237,.252,-.261],[-.7,.398,.309,-.40],
  [-.1,.52,.389,-.533],[.26,.63,.557,-.62],[.92,.705,.754,-.703],
  [1.47,.66,.74,-.68],[1.92,.59,.595,-.595],[2.30,.475,.36,-.49],
  [2.65,.32,.151,-.39],[2.83,.145,-.012,-.266],[2.89,.045,-.085,-.181],[2.9,.001,-.132,-.134]
 ];
 function body(t,a){
  const u=t*(stations.length-1),i=Math.min(stations.length-2,Math.floor(u)),f=u-i;
  function at(k){
   const p=stations[Math.max(0,i-1)][k],q=stations[i][k],r=stations[i+1][k],s=stations[Math.min(i+2,stations.length-1)][k];
   return q+.5*f*(r-p+f*(2*p-5*q+4*r-s+f*(3*(q-r)+s-p)))
  }
  const top=at(2),low=at(3);
  return new V(at(1)*Math.cos(a)*.97,(top+low+(top-low)*Math.sin(a))*.485,at(0)*1.09)
 }
 loft(112,56,body,0);
 // A tapered, cambered airfoil with dihedral, swept tips and a small upturn.
 function foil(t,a,side,tail=false){
  const chord=(tail?.79:1.32)*(1-.48*t-.33*t*t)*Math.sqrt(1-Math.pow(t,36));
  const u=.5-.5*Math.cos(a),v=Math.sqrt(u);
  const y=(.2969*v-.126*u-.3516*u*u+.2843*u*u*u-.1036*u*u*u*u)*Math.sign(Math.sin(a));
  const rise=tail?1.92:.04+.29*t+.12*t*t+.21*Math.pow(t,32);
  const z=tail?-5.44-.22*t:.26-.20*t-.48*t*t;
  return new V(side*t*(tail?1.83:8.05),rise+chord*(.82*y+.07*u*(1-u)),z+chord*(.38-u))
 }
 function vertical(t,a){
  const chord=1.21-.81*t,u=.5-.5*Math.cos(a);
  return new V(.093*(1-.65*t)*Math.sin(a),.035+1.90*t,-4.86-.55*t+chord*(.5-u))
 }
 for(const side of [-1,1]){
  loft(120,32,(t,a)=>foil(t,a,side),1);
  loft(40,24,(t,a)=>foil(t,a,side,true),3)
 }
 loft(18,24,vertical,2);
 // The inner structure is built in the same local frame as the outer surfaces.
 function prepareInterior(){
 if(interior.children.length)return;
 const rods=[],longerons=[],ribs=[];
 function curve(set,sample,n){
  let p=sample(0);
  for(let j=1;j<=n;j++){
   const q=sample(j/n);set.push(p.x,p.y,p.z,q.x,q.y,q.z);p=q
  }
 }
 const tau=2*Math.PI;
 for(const side of [-1,1]){
  for(const tail of [false,true]){
   const count=tail?10:28;
   for(let i=tail?1:2;i<=count;i++)curve(ribs,a=>foil(i/(count+.45),a*tau,side,tail),22);
   for(const a of [0,1.17,2.22,Math.PI,4.06,5.11])
    curve(a===1.17||a===5.11?rods:longerons,t=>foil(t,a,side,tail),50);
   // Web between the spar caps
   const web=[];
   for(let j=0;j<48;j++){
    const points=[foil(j/48,1.17,side,tail),foil(j/48,5.11,side,tail),foil((j+1)/48,5.11,side,tail),foil((j+1)/48,1.17,side,tail)];
    for(const n of [0,1,2,0,2,3])web.push(...points[n].toArray())
   }
   const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(web,3));
   interior.add(new T.Mesh(geometry,new T.MeshBasicMaterial({color:0x4270a6,side:T.DoubleSide})))
  }
 }
 for(let j=1;j<24;j++)curve(ribs,a=>body(j/24,tau*a),32);
 for(let j=0;j<10;j++)curve(longerons,t=>body(t,tau*j/10),64);
 for(let j=0;j<10;j++)curve(ribs,a=>vertical(j/10,tau*a),18);
 for(const a of [0,1.2,Math.PI,4.4])curve(rods,t=>vertical(t,a),5);
 for(const [set,opacity] of [[ribs,.7],[longerons,.76],[rods,1]]){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(set,3));
  const m=new T.LineBasicMaterial({color:0x173d68,transparent:true,opacity,depthWrite:false});
  interior.add(new T.LineSegments(g,m))
 }
 interior.children.forEach(p=>{p.material.transparent=true;p.material.depthWrite=false;p.userData.strength=p.material.opacity});
 theme();
 }
 // Project the callouts with the aircraft, so they follow each part on a bank.
 const annotations=document.createElement('div');
 annotations.className='airframe-labels';
 annotations.setAttribute('aria-hidden','true');
 const pins=[
  [foil(.6,1.17,-1),'Main spar',-1,1],
  [foil(.55,2.15,1),'Wing ribs',1,-1],
  [body(.705,0),'Fuselage frames',1,1]
 ].map(([point,name,dx,dy])=>{
  const item=document.createElement('span');
  item.className='pin-'+(dx<0?'port':dy<0?'wing':'frame');
  item.textContent=name;
  annotations.append(item);
  return {point,item}
 });
 stage.append(annotations);
 const point=new V();
 function projectLabels(amount){
  if(amount<=.68&&annotations.style.opacity==='0')return;
  annotations.style.opacity=Math.max(0,(amount-.68)/.32);
  if(amount<=.68)return;
  for(const {point:p,item} of pins){
   point.copy(p).applyMatrix4(craft.matrixWorld).project(camera);
   item.style.transform='translate3d('+((point.x+1)*width/2)+'px,'+((1-point.y)*height/2)+'px,0)';
  }
 }
 // A short-lived trace at each tip follows the previous wing positions.
 // Samples are advected aft in the aircraft's heading when it changes bank.
 function wake(side){
  const count=34,coords=new T.BufferAttribute(new Float32Array(count*6),3);
  const uv=[],indices=[],path=[],drift=new V(),tip=foil(1,0,side);
  const g=new T.BufferGeometry();
  for(let j=0;j<count;j++){
   const a=2*j;
   uv.push(j/(count-1),0,j/(count-1),1);
   path.push(new V());
   if(j)indices.push(a-2,a-1,a,a-1,a+1,a)
  }
  g.setIndex(indices);g.setAttribute('position',coords);g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{power:{value:0}},
   vertexShader:'varying vec2 strip;void main(){strip=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:`varying vec2 strip;uniform float power;
    void main(){
     float alpha=power*(1.-smoothstep(0.,1.,strip.x))*(1.-smoothstep(0.,.5,abs(strip.y-.5)));
     gl_FragColor=vec4(.98,.994,1.,alpha);
    }`});
  const ribbon=new T.Mesh(g,mat);ribbon.frustumCulled=false;scene.add(ribbon);
  let intensity=0;
  return (dt,energy,reset)=>{
   intensity+=(energy-intensity)*(1-Math.exp(-dt/145));
   ribbon.visible=intensity>.01&&!reduce.matches;
   mat.uniforms.power.value=intensity;
   drift.set(0,-.31,-10).applyQuaternion(craft.quaternion).multiplyScalar(dt*.001);
   const step=1-Math.exp(-dt/27);
   path[0].copy(tip).applyMatrix4(craft.matrixWorld);
   if(reset)for(const v of path)v.copy(path[0]);
   for(let i=1;i<count;i++){
    const v=path[i];v.lerp(path[i-1],step).addScaledVector(drift,1-step);
   }
   if(!ribbon.visible)return;
   for(let i=0;i<count;i++){
    const p=path[i],a=path[Math.max(0,i-1)],b=path[Math.min(i+1,count-1)];
    const dx=b.x-a.x,dy=b.y-a.y,r=(.022+i*.004)/Math.max(.001,Math.hypot(dx,dy));
    coords.setXYZ(i*2,p.x-r*dy,p.y+r*dx,p.z);coords.setXYZ(i*2+1,p.x+r*dy,p.y-r*dx,p.z)
   }
   coords.needsUpdate=true
  }
 }
 const trails=[wake(-1),wake(1)];
 const leftTip=foil(1,0,-1);
 const ray=new T.Raycaster();
 let width,height,px,mobile,visible=false,frame=0,last=0,elapsed=0,inspection=false,progress=0,scroll=0,flight=0;
 let bankX=0,bankY=0,course=0;
 let inputX=0,inputY=0,x=0,y=0,gesture=null,failed=false;
 const clamp=v=>Math.max(-1,Math.min(v,1));
 let pixelRatio,heroHeight;
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;
  heroHeight=hero.offsetHeight;
  if(width===w&&height===h&&pixelRatio===devicePixelRatio&&mobile===small.matches)return;
  width=w;height=h;pixelRatio=devicePixelRatio;
  if(!width||!height)return;
  mobile=small.matches;
  scroll=Math.min(1,window.scrollY/heroHeight);
  const ratio=Math.min(devicePixelRatio||1,2,Math.sqrt(3000000/(width*height)));
  renderer.setDrawingBufferSize(width,height,ratio);
  px=mobile?Math.min(width*.088,height*.076):Math.min(width*.049,height*.082);
  camera.position.z=36;
  camera.aspect=width/height;
  camera.fov=2*Math.atan(height/(2*px*36))*180/Math.PI;
  camera.updateProjectionMatrix();
  request()
 }
 function request(){
  if(!frame&&visible&&!failed&&!document.hidden)frame=requestAnimationFrame(draw);
 }
 function draw(now){
  frame=0;
  if(!visible||failed||document.hidden)return;
  const reset=!last||now-last>250;
  const dt=reset?16:Math.min(55,now-last||16);last=now;
  const still=reduce.matches;
  elapsed+=still?0:dt/1000;
  const t=still?0:elapsed;
  // Two short damping stages ease into a change of direction without overshoot.
  const response=1-Math.exp(-dt/(gesture?60:118));
  bankX+=(inputX-bankX)*response;
  bankY+=(inputY-bankY)*response;
  const rate=1-Math.exp(-dt/(gesture?95:260));
  x=still?0:x+(bankX-x)*rate;y=still?0:y+(bankY-y)*rate;
  progress=still?+inspection:Math.max(0,Math.min(1,progress+dt*(inspection?1:-1)/1100));
  // Follow the scroll position in both directions, damping coarse wheel steps.
  const follow=1-Math.exp(-dt/62);
  course=still?0:course+(scroll-course)*follow;
  flight=still?0:flight+(course-flight)*follow;
  const ease=(a,b)=>T.MathUtils.smoothstep(flight,a,b);
  const turn=ease(0,.59),away=ease(.055,.79);
  const open=progress*progress*(3-2*progress)*(1-ease(.025,.22));
  const opacity=String(1-ease(.51,.745));
  if(canvas.style.opacity!==opacity)canvas.style.opacity=opacity;
  reveal.value=open;
  const move=(1-.8*open)*(still?0:1);
  const bank=.62+move*(.062*Math.sin(.77*t)+.03*Math.sin(1.33*t)+x*.222)-.28*open;
  const pitch=.25+move*(.036*Math.sin(.97*t)+.108*y)+(.74+.15*y)*open;
  const yaw=-.63+move*(.052*Math.sin(.52*t)+x*.115)+(.26+.17*x)*open;
  craft.rotation.set(pitch*(1-turn)-.135*turn,
   yaw*(1-turn)-3.38*turn,bank*(1-turn)+.38*Math.sin(Math.PI*turn)+.09*turn,'YXZ');
  const cx=mobile?.515:width<940?.729:.7;
  const cy=mobile?.49:.484;
  craft.position.set((cx-.5)*width/px+move*(.15*Math.sin(.63*t)+.37*x)-(mobile?.42:.19)*open,
   (.5-cy)*height/px+move*(.175*Math.sin(.91*t)-.31*y),0);
  const base=mobile?.93:width<1090?.945:1;
  // Keep the port tip clear of the introduction when tracking left.
  craft.scale.setScalar(base-open*(mobile?.285:width<1090?.275:.271));
  point.copy(leftTip).multiplyScalar(craft.scale.x).applyQuaternion(craft.quaternion);
  const safeX=mobile?.022:width<940?.495:width<1110?.471:.421;
  const gap=(safeX-.5)*width/px*(1-point.z/36)-point.x-craft.position.x;
  // Round off the transition into the wingtip clearance constraint.
  craft.position.x+=.5*(gap+Math.hypot(gap,.38));
  // Bank past the camera, then recede toward the horizon.
  // Interpolate apparent size so the initial retreat is gradual.
  const depth=36*(Math.pow(5.75,away)-1);
  const arc=Math.sin(Math.PI*turn);
  craft.position.x+=width/px*((mobile?.058:.115)*away-.031*arc);
  craft.position.y+=height/px*(-(mobile?.12:.255)*away-.047*arc);
  craft.position.multiplyScalar(1+depth/36);
  craft.position.z=-depth;
  craft.updateMatrixWorld();
  const energy=move*(1-open)*(1-away)*Math.min(.72,elapsed*.38,(Math.abs(inputX-x)+Math.abs(inputY-y))*.52+.12);
  for(const trail of trails)trail(dt,energy,reset);
  interior.visible=open>0;
  if(interior.visible)for(const p of interior.children)p.material.opacity=p.userData.strength*open;
  for(const p of shells){
   const m=p.material;
   if(m.transparent!==interior.visible){m.transparent=interior.visible;m.depthWrite=!interior.visible;m.needsUpdate=true}
  }
  if(flight<.745)renderer.render(scene,camera);
  projectLabels(open);
  if(!still && (flight<.745||scroll<.745))request()
 }
 function toggle(){
  prepareInterior();
  inspection=!inspection;
  if(inspection&&!reduce.matches&&scroll>.025)window.scrollTo({top:0,behavior:'smooth'});
  button.setAttribute('aria-pressed',String(inspection));
  button.querySelector('span').textContent=inspection?'View exterior':'View structure';
  request()
 }
 function near(e){
  const box=canvas.getBoundingClientRect();
  const nx=2*(e.clientX-box.left)/box.width-1,ny=1-2*(e.clientY-box.top)/box.height;
  if(flight>.5||Math.abs(nx)>1||Math.abs(ny)>1)return false;
  ray.setFromCamera({x:nx,y:ny},camera);
  if(ray.intersectObjects(shells,false).length)return true;
  const centre=craft.position.clone().project(camera);
  return Math.hypot((nx-centre.x)*width/2,(ny-centre.y)*height/2)<Math.max(48,1.6*px)
 }
 hero.addEventListener('pointermove',e=>{
  if(reduce.matches||e.pointerType==='touch'&&!gesture)return;
  const rect=stage.getBoundingClientRect();
  if(gesture&&gesture.id===e.pointerId){
   inputX=clamp(gesture.initialX+(e.clientX-gesture.x)/Math.min(180,width*.3));
   inputY=clamp(gesture.initialY+(e.clientY-gesture.y)/140);
   if(Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)>6)gesture.moved=true
  }else{
   inputX=clamp(2*(e.clientX-rect.left)/width-1);
   inputY=clamp(2*(e.clientY-rect.top)/height-1)
  }
 },{passive:true});
 hero.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0||e.target.closest('a,button')||failed)return;
  if(near(e)){
   gesture={initialX:x,initialY:y,id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
   hero.setPointerCapture(e.pointerId)
  }
 });
 function centre(){inputX=inputY=0}
 function release(){gesture=null;centre()}
 hero.addEventListener('pointerup',e=>{
  if(gesture?.id!==e.pointerId)return;
  if(!gesture.moved&&Math.hypot(e.clientX-gesture.x,e.clientY-gesture.y)<7)toggle();
  release()
 });
 hero.addEventListener('pointercancel',release);
 hero.addEventListener('lostpointercapture',release);
 hero.addEventListener('pointerleave',()=>{if(!gesture)centre()});
 button.onclick=toggle;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&inspection&&!document.querySelector('dialog[open]'))toggle()});
 window.addEventListener('scroll',()=>{scroll=Math.min(1,window.scrollY/heroHeight);if(scroll<.745)request()},{passive:true});
 function theme(){
  night.value=+(document.documentElement.dataset.theme==='dark');
  interior.children.forEach(p=>p.material.color.set(night.value?(p.isMesh?0x86b9ed:0xd6ebff):(p.isMesh?0x4270a6:0x173d68)));
  request()
 }
 function ready(on){
  failed=!on;stage.classList.toggle('flying',on);button.hidden=!on;
  if(on)request()
 }
 canvas.addEventListener('webglcontextlost',()=>ready(false));
 canvas.addEventListener('webglcontextrestored',()=>ready(true));
 stage.append(canvas);
 try{
  resize();theme();visible=true;course=flight=reduce.matches?0:scroll;
  draw(performance.now());
  ready(true)
 }catch{ready(false);return}
 new ResizeObserver(resize).observe(stage);
 new MutationObserver(theme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
 new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;
  if(!visible){last=0;course=flight=reduce.matches?0:scroll}
  request()}).observe(stage);
 function pause(){
  cancelAnimationFrame(frame);frame=last=0;release();
 }
 function resume(){
  if(document.hidden)return;
  scroll=Math.min(1,window.scrollY/heroHeight);
  course=flight=reduce.matches?0:scroll;
  request();
 }
 window.addEventListener('pagehide',pause);
 window.addEventListener('pageshow',e=>{if(e.persisted)resume()});
 document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
 reduce.addEventListener('change',request);
 }
})();

