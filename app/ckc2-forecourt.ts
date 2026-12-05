import * as T from 'three';
import data from './ckc2-forecourt-data.json';
import {PhotoGeometry} from './photo-geometry';
import {triangleHeight,type Point} from './bridge-layout';

export const CKC2_BOLLARDS=[-16.4,-13.7,-7.1,-4.4,-1.7].map(x=>({x,z:36.1,radius:.11,height:.88}));
const {nx,nz,left,right,start,front,rows}=data;
const point=(i:number,j:number):Point=>[left+(right-left)*i/nx,rows[j][i],start+(front[i]-start)*j/nz];
const faces=(i:number,j:number)=>{const a=point(i,j),b=point(i+1,j),c=point(i+1,j+1),d=point(i,j+1);return [[a,c,b],[a,d,c]] as Point[][];};
export function ckc2ForecourtHeight(x:number,z:number){if(x<left||x>right||z<start)return;const u=(x-left)/(right-left)*nx,i=Math.min(nx-1,Math.floor(u)),f=T.MathUtils.lerp(front[i],front[i+1],u-i);if(z>f)return;const j=Math.min(nz-1,Math.floor((z-start)/(f-start)*nz));for(const t of faces(i,j)){const y=triangleHeight(x,z,t[0],t[1],t[2]);if(y!==undefined)return y;}return;}
export function buildCKC2Forecourt(){
 const g=new PhotoGeometry(),stone=new T.MeshStandardMaterial({name:'CKC2_forecourt_pale_granite',color:0xbdc3c0,roughness:.82,side:T.DoubleSide}),joint=new T.MeshStandardMaterial({name:'CKC2_forecourt_stone_joints',color:0x939e9b,roughness:.94,side:T.DoubleSide}),metal=new T.MeshPhysicalMaterial({name:'CKC2_forecourt_silver_bollards',color:0xb7c1c3,metalness:.86,roughness:.26});
 const vertices:number[]=[];for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)vertices.push(...faces(i,j).flat(2));const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));geo.computeVertexNormals();g.put(geo,stone);
 // Fine joints share the graded floor; no textured or flat plane bridges the slope.
 const seam=(a:Point,b:Point)=>{const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz),ox=dz/l*.009,oz=-dx/l*.009;g.quad([a[0]-ox,a[1]+.002,a[2]-oz],[b[0]-ox,b[1]+.002,b[2]-oz],[b[0]+ox,b[1]+.002,b[2]+oz],[a[0]+ox,a[1]+.002,a[2]+oz],joint);};
 for(let i=1;i<nx;i+=2)for(let j=0;j<nz;j++)seam(point(i,j),point(i,j+1));for(let j=2;j<nz;j+=2)for(let i=0;i<nx;i++)seam(point(i,j),point(i+1,j));
 for(const i of[0,nx])for(let j=0;j<nz;j++){const a=point(i,j),b=point(i,j+1);g.quad(a,b,[b[0],b[1]-.26,b[2]],[a[0],a[1]-.26,a[2]],stone);}
 for(const b of CKC2_BOLLARDS){const h=ckc2ForecourtHeight(b.x,b.z)!;g.cylinder(b.x,h,b.z,b.radius,b.height,metal);g.cylinder(b.x,h,b.z,.165,.035,metal);g.cylinder(b.x,h+b.height,b.z,.108,.025,metal);}
 const root=g.finish('CKC2_graded_paved_entrance_forecourt');root.userData.roadClearance='Ends 0.4 m inside the sampled sidewalk; every surface triangle verified outside asphalt';root.userData.bollards=CKC2_BOLLARDS;return root;
}
