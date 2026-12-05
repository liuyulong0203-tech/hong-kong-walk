import * as T from 'three';
import type {Ring} from './photo-geometry';

/** Tangent circular fillets, including the inward corner of the L-shaped pool. */
export function roundPoolCorners(ring:Ring,radius=1.45):Ring{
 const points:Ring=[];
 for(let i=0;i<ring.length;i++){
  const a=new T.Vector2(...ring[(i+ring.length-1)%ring.length]),b=new T.Vector2(...ring[i]),c=new T.Vector2(...ring[(i+1)%ring.length]);
  const incoming=b.clone().sub(a).normalize(),outgoing=c.clone().sub(b).normalize(),turn=Math.sign(incoming.cross(outgoing));
  const angle=Math.acos(T.MathUtils.clamp(incoming.dot(outgoing),-1,1));
  const trim=Math.min(radius*Math.tan(angle/2),a.distanceTo(b)*.3,b.distanceTo(c)*.3),r=trim/Math.tan(angle/2);
  const start=b.clone().addScaledVector(incoming,-trim),center=start.clone().add(new T.Vector2(-incoming.y,incoming.x).multiplyScalar(r*turn));
  const first=Math.atan2(start.y-center.y,start.x-center.x),steps=Math.max(8,Math.ceil(angle*r/.14));
  for(let j=0;j<=steps;j++){const t=first+turn*angle*j/steps;points.push([center.x+Math.cos(t)*r,center.y+Math.sin(t)*r]);}
 }
 return points;
}

// Offset is positive toward paving. The water-side quarter circle meets a flat
// seat; the land side is one 45-degree plane with a sharp, unsmoothed arris.
export const POOL_COPING_LAND_WIDTH=1.01;
export const POOL_COPING_PROFILE:Ring=[[-.22,5.28],[-.22,5.87],...Array.from({length:8},(_,i):[number,number]=>{const a=Math.PI-(i+1)*Math.PI/16;return [.02+.24*Math.cos(a),5.87+.24*Math.sin(a)];}),[.55,6.11],[POOL_COPING_LAND_WIDTH,5.65],[POOL_COPING_LAND_WIDTH,5.28]];
const profile=POOL_COPING_PROFILE;
export function createPoolCoping(ring:Ring){
 const positions:number[]=[],surfaceNormals:number[]=[],normals:T.Vector2[]=[];
 for(let i=0;i<ring.length;i++){
  const p=new T.Vector2(...ring[i]),before=p.clone().sub(new T.Vector2(...ring[(i+ring.length-1)%ring.length])).normalize(),after=new T.Vector2(...ring[(i+1)%ring.length]).sub(p).normalize();
  const n=new T.Vector2(before.y+after.y,-before.x-after.x).normalize().divideScalar(Math.max(.7,new T.Vector2(after.y,-after.x).dot(new T.Vector2(before.y+after.y,-before.x-after.x).normalize())));normals.push(n);
 }
 const count=profile.length;
 for(let i=0;i<ring.length;i++)for(let j=0;j<count;j++){
  const next=(i+1)%ring.length,k=(j+1)%count,A=profile[j],B=profile[k];
  const flat=new T.Vector2(A[1]-B[1],B[0]-A[0]).normalize();
  const normalAt=(p:number)=>j>=1&&j<=8?new T.Vector2(Math.cos(Math.PI-(p-1)*Math.PI/16),Math.sin(Math.PI-(p-1)*Math.PI/16)):flat;
  // Duplicate strip vertices to retain hard transitions at the flat top and chamfer.
  for(const [r,p]of [[i,j],[next,j],[i,k],[next,j],[next,k],[i,k]]){
   const [offset,y]=profile[p],n=normals[r],face=normalAt(p),direction=n.clone().normalize();
   positions.push(ring[r][0]+n.x*offset,y,ring[r][1]+n.y*offset);
   surfaceNormals.push(direction.x*face.x,face.y,direction.y*face.x);
  }
 }
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('normal',new T.Float32BufferAttribute(surfaceNormals,3));
 const seams=new T.Group();let travelled=0,nextSeam=2.5;
 const jointMaterial=new T.MeshStandardMaterial({name:'Chater_coping_fine_joints',color:0xc9ccc5,roughness:.9});
 for(let i=0;i<ring.length;i++){
  const a=new T.Vector2(...ring[i]),b=new T.Vector2(...ring[(i+1)%ring.length]),length=a.distanceTo(b);
  while(nextSeam<travelled+length){const t=(nextSeam-travelled)/length,p=a.clone().lerp(b,t),n=normals[i].clone().lerp(normals[(i+1)%ring.length],t);
   const line=profile.slice(1,-1).map(([off,y])=>new T.Vector3(p.x+n.x*off,y+.003,p.y+n.y*off));
   const path=new T.CurvePath<T.Vector3>();for(let k=1;k<line.length;k++)path.add(new T.LineCurve3(line[k-1],line[k]));
   seams.add(new T.Mesh(new T.TubeGeometry(path,36,.006,4,false),jointMaterial));nextSeam+=2.5;
  }travelled+=length;
 }
 const segments=ring.map((a,i)=>{const b=ring[(i+1)%ring.length],dx=b[0]-a[0],dz=b[1]-a[1];return{a,dx,dz,length2:dx*dx+dz*dz,minU:Math.min(a[0],b[0])-1.03,maxU:Math.max(a[0],b[0])+1.03,minV:Math.min(a[1],b[1])-1.03,maxV:Math.max(a[1],b[1])+1.03};});
 function height(u:number,v:number){
  let closest=Infinity,offset=0;
  for(const {a,dx,dz,length2,minU,maxU,minV,maxV}of segments){if(u<minU||u>maxU||v<minV||v>maxV)continue;const t=T.MathUtils.clamp(((u-a[0])*dx+(v-a[1])*dz)/length2,0,1),x=u-a[0]-dx*t,z=v-a[1]-dz*t,d=x*x+z*z;if(d<closest){closest=d;offset=(x*dz-z*dx)/Math.sqrt(length2);}}
  if(closest>1.03**2||offset<-.22||offset>POOL_COPING_LAND_WIDTH)return undefined;
  for(let j=2;j<profile.length-1;j++){const a=profile[j-1],b=profile[j];if(offset>=a[0]&&offset<=b[0])return T.MathUtils.lerp(a[1],b[1],(offset-a[0])/(b[0]-a[0]));}
  return undefined;
 }
 return{geometry,seams,height};
}
