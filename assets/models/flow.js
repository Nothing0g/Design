// Slice both blades from the actual triangles. Cap the two open ends of
// the retained centre span so the profile remains solid when rotated.
function wingSection(T,wing,scene){
 const span=180,position=wing.geometry.attributes.position,faces=[];
 for(const y of [-span,span]){
  const segments=[];
  for(let j=0;j<position.count;j+=3){
   const line=[];
   for(let k=0;k<3;k++){
    const a=j+k,b=j+(k+1)%3;
    const ay=position.getY(a),by=position.getY(b);
    if((ay>y)===(by>y))continue;
    const t=(y-ay)/(by-ay);
    const x=position.getX(a)*(1-t)+position.getX(b)*t;
    const z=position.getZ(a)*(1-t)+position.getZ(b)*t;
    line.push(new T.Vector2(x,z));
   }
   if(line.length===2)segments.push(line)
  }
  while(segments.length){
   const chain=segments.pop();
   const near=p=>chain[chain.length-1].distanceToSquared(p)<.00001;
   while(!near(chain[0])){
    const i=segments.findIndex(seg=>seg.some(near));
    if(i<0)break;
    const [a,b]=segments.splice(i,1)[0];chain.push(near(a)?b:a);
   }
   if(chain.length<4||!near(chain[0]))continue;
   chain.pop();
   for(const face of T.ShapeUtils.triangulateShape(chain,[]))
    for(const k of face)faces.push(chain[k].x,y,chain[k].y)
  }
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(faces,3));
 const caps=new T.Mesh(g,new T.MeshBasicMaterial({color:0xc94b13,side:T.DoubleSide}));
 scene.add(caps);
 return progress=>{
  const t=Math.min(1,progress*1.6);
  wing.material.uniforms.span.value=span+(742-span)*(1-t);
  caps.visible=t===1;
 }
}
// Illustrative paths in the Fusion model's coordinate frame, in millimetres.
// The roof, deck, wing and post clearances come from cross sections of the mesh.
// These guides describe direction only. They do not encode CFD velocity or pressure.
function makeAirflow(T,scene,canvas){
 const vertexShader=`
  attribute vec3 tangent;
  attribute vec4 trail;
  uniform vec2 viewport;
  varying vec4 flow;
  void main(){
   flow=trail;
   vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
   vec2 d=(projectionMatrix*modelViewMatrix*vec4(tangent,0.)).xy*viewport;
   vec2 normal=vec2(-d.y,d.x)/max(.00001,length(d));
   p.xy+=normal*trail.y*mix(2.35,3.55,smoothstep(300.,800.,viewport.x))/viewport;
   gl_Position=p;
  }`;
 const fragmentShader=`
  varying vec4 flow;
  uniform float clock,alpha,period;
  void main(){
   float u=flow.x;
   float phase=fract(u*period+flow.z-clock);
   float streak=smoothstep(.36,.94,phase)*(1.-smoothstep(.93,1.,phase));
   float fade=smoothstep(0.,.14,u)*(1.-smoothstep(.84,1.,u));
   float width=mix(.42,.92,streak);
   float a=(1.-smoothstep(0.,width,abs(flow.y)))*fade*flow.w*alpha;
   vec3 ink=mix(vec3(.235,.37,.50),vec3(.105,.275,.425),streak);
   gl_FragColor=vec4(ink,a*(.28+.6*streak));
  }`;
 const layers=[];
 function layer(period,speed){
  const vertices=[],tangents=[],values=[],indices=[];
  let seed=0;
  function trace(knots,weight=1){
   const path=new T.CatmullRomCurve3(knots.map(p=>new T.Vector3(...p)));
   const points=path.getSpacedPoints(160);
   const dir=new T.Vector3();
   seed=(seed+.618034)%1;
   for(let j=0;j<=160;j++){
    const k=vertices.length/3;
    dir.subVectors(points[Math.min(160,j+1)],points[Math.max(0,j-1)]).normalize();
    for(const side of [-1,1]){
     const p=points[j];vertices.push(p.x,p.y,p.z);
     tangents.push(dir.x,dir.y,dir.z);values.push(j/160,side,seed,weight);
    }
    if(j)indices.push(k-2,k-1,k,k,k-1,k+1);
   }
  }
  function build(){
   const geometry=new T.BufferGeometry();
   for(const [name,data,size] of [['position',vertices,3],['tangent',tangents,3],['trail',values,4]])
    geometry.setAttribute(name,new T.Float32BufferAttribute(data,size));
   geometry.setIndex(indices);
   const uniforms={clock:{value:0},alpha:{value:1},period:{value:period},viewport:{value:new T.Vector2()}};
   const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,depthWrite:false,side:T.DoubleSide});
   const mesh=new T.Mesh(geometry,material);
   mesh.renderOrder=4;scene.add(mesh);
   layers.push({mesh,uniforms,speed})
  }
  return {trace,build}
 }
 const road=layer(4.4,.89);
 for(const y of [-610,-225,0,225,610]){
  const drop=105*Math.pow(Math.abs(y)/650,3);
  // Split the traces before the leading edge. Keep the lower set clear of both mounts.
  for(const low of [false,true]){
   const off=low?0:120;
   road.trace([[-1480,y,645+off],[-620,y,655+off],[-165,y,747+off],
    [410,y,875+off],[1170,y,932+off],[1600,y,990+off],[2000,y,1140+off],
    [2520,y,1334+off-drop*.65],[2880,y,1350+off-drop],[3370,y,1260+off-drop*.65],
    [3850,y,1083+off-drop*.2],[4120,y,low?1013:1138],[4230,y,low?1003:1171],
    [4380,y,low?1022:1202],[4880,y,low?1150:1270],[5620,y,low?1220:1320],[6400,y,low?1230:1340]],low?.86:1)
  }
 }
 for(const sign of [-1,1]){
  for(const height of [375,695]){
   road.trace([[-1420,sign*760,height],[-460,sign*800,height],[60,sign*970,height+16],
    [850,sign*1095,height+60],[2300,sign*1130,height+68],[3550,sign*1090,height+58],
    [4500,sign*1025,height+38],[5500,sign*878,height+72],[6350,sign*820,height+100]],.74)
  }
  road.trace([[-1500,sign*850,820],[200,sign*878,878],[1770,sign*861,945],
   [2800,sign*829,1030],[3760,sign*811,1020],[4230,sign*782,1100],[4530,sign*773,1176],
   [5020,sign*690,1154],[5730,sign*698,1210],[6360,sign*672,1226]],.82)
 }
 road.build();
 // One streamline through the open 40 mm slot between the two elements.
 function slot(path,y){
  path.trace([[3100,y,1060],[3910,y,1062],[4090,y,1072],[4190,y,1090],
   [4270,y,1105],[4330,y,1105],[4380,y,1100],[4480,y,1138],[4730,y,1192],[5460,y,1240]],.94)
 }
 const blade=layer(3.7,.97),profile=layer(3.1,.86);
 function section(path,y,spread,amount){
  const above=spread>0,s=Math.abs(spread);
  const coords=above?[[3100,1055+s],[3850,1056+s],[4070,1071+s],[4160,1096+s*.72],
   [4240,1135+s*.64],[4310,1155+s*.74],[4380,1161+s*.85],[4540,1177+s],
   [4830,1216+s],[5460,1265+s]]:[[3100,1055-s],[3900,1056-s],[4100,1056-s],
   [4180,1053-s*.93],[4250,1052-s*.96],[4340,1062-s],[4385,1070-s],[4430,1088-s],
   [4590,1135-s],[4920,1191-s],[5460,1230-s]];
  path.trace(coords.map(([x,z])=>[x,y,z]),amount)
 }
 for(const y of [-626,-472,-240,0,240,472,626]){
  section(blade,y,21,1);section(blade,y,-20,.9);
  if(y%240===0)slot(blade,y)
 }
 for(const sign of [-1,1]){
  blade.trace([[3100,sign*728,1090],[3890,sign*735,1092],[4150,sign*778,1108],
   [4350,sign*781,1140],[4470,sign*755,1180],[4580,sign*704,1194],
   [4720,sign*667,1163],[4920,sign*710,1147],[5130,sign*745,1213],[5470,sign*714,1230]],.78)
 }
 blade.build();
 // Draw a single plane in side view so the paths do not stack when seen edge-on.
 for(const h of [-91,-52,-17,16,54,94]){
  section(profile,-100,h,1)
 }
 slot(profile,-100);profile.build();
 return (dt,enabled,focus,side)=>{
  const widths=[.87*(1-focus),Math.max(0,focus-side),side];
  layers.forEach(({mesh,uniforms,speed},i)=>{
   mesh.visible=enabled&&widths[i]>.002;
   if(!mesh.visible)return;
   uniforms.clock.value=(uniforms.clock.value+dt*.001*speed)%1;
   uniforms.alpha.value=widths[i];
   uniforms.viewport.value.set(canvas.clientWidth,canvas.clientHeight);
  })
 }
}
