// Rebuild the exterior of the ten-node tetrahedra, keeping their curved edges.
function armGeometry(T,source,cut=false){
 const bytes=Uint8Array.from(atob(source),c=>c.charCodeAt(0));
 const view=new DataView(bytes.buffer),n=view.getUint16(0,true),count=view.getUint16(2,true);
 const points=Array.from({length:n},(_,i)=>{
  const coord=j=>view.getInt16(4+6*i+2*j,true)/100;
  return new T.Vector3(coord(0)-6.5,coord(1)-8,coord(2)+2.5);
 });
 const indices=[],edges=[],neighbors=points.map(()=>[]),normals=[],density=[];
 const tri=(a,b,c)=>{
  const v=new T.Vector3().subVectors(points[b],points[a]).cross(new T.Vector3().subVectors(points[c],points[a])).normalize();
  indices.push(a,b,c);normals.push(v);
  for(const id of [a,b,c])neighbors[id].push(v);
 };
 for(let i=0;i<count;i++){
  const offset=4+6*n+(cut?14:12)*i;
  const [a,b,c,d,e,f]=Array.from({length:6},(_,j)=>view.getUint16(offset+2*j,true));
  if(cut)density.push(view.getUint16(offset+12,true)/65535);
  tri(a,d,f);tri(d,b,e);tri(f,e,c);tri(d,e,f);
  for(const [x,y,z] of [[a,d,b],[b,e,c],[c,f,a]])if(x<z)edges.push(x,y,y,z);
 }
 const positions=[],smooth=[];
 indices.forEach((id,i)=>{
  const v=normals[Math.floor(i/3)],sum=new T.Vector3();
  for(const other of neighbors[id])if(v.dot(other)>.78)sum.add(other);
  positions.push(...points[id].toArray());
  smooth.push(...sum.normalize().toArray());
 });
 const shell=new T.BufferGeometry();
 shell.setAttribute('position',new T.Float32BufferAttribute(positions,3));
 shell.setAttribute('normal',new T.Float32BufferAttribute(smooth,3));
 const grid=new T.BufferGeometry().setFromPoints(points);
 grid.setIndex(edges);
 return {shell,grid,indices,density};
}
