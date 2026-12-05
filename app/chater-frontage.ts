import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';
import {landscapeRegion} from './landscape-region';
import {parkPlan} from './chater-site-plan';

// Continuous planted bank around the Chater / Murray corner, ending at the stair.
// Retain the photographed bank while fitting it inside the revised red boundary.
// The old -45.8 m toe belonged to the superseded park outline.
export const frontageBed={left:-23.8,right:43.2,toe:-43.2,back:-41.1};
const pieces:Ring[]=[
 [[-23.8,-43.2],[43.2,-43.48],[43.2,-41.1],[-23.8,-41.1]],
 [[43.2,-43.48],[48,-43.5],[50.88,-41.7],[50.9,-36.85],[49.35,-36.85],[43.2,-41.1]],
 [[49.35,-36.85],[50.9,-36.85],[50.9,-30],[49.35,-30]],
];
const regions=pieces.map(landscapeRegion);
export function inFrontageBed(u:number,v:number){return parkPlan.contains(u,v,.002)&&regions.some(r=>r.contains(u,v,.002));}
export function cutFrontageBed(p:Float32Array){for(const region of regions)p=region.cut(p);return p;}
export function frontageHeight(u:number,v:number){const toe=frontageBed.toe-.28*T.MathUtils.clamp((u-frontageBed.left)/(frontageBed.right-frontageBed.left),0,1);return 4.65+1.38*T.MathUtils.smoothstep((v-toe)/(frontageBed.back-toe),0,1)+.37*T.MathUtils.smoothstep((u-43.2)/6.15,0,1);}
type Shrub=(u:number,v:number,w?:number,h?:number,d?:number,red?:boolean,y?:number)=>void;
type Tree=(u:number,v:number,kind:'fanPalm'|'royalPalm'|'banyan',scale?:number,tall?:number,y?:number)=>void;
export function buildChaterFrontage(g:PhotoGeometry,shrub:Shrub,tree:Tree){
 const stone=new T.MeshStandardMaterial({name:'Chater_frontage_granite',color:0xa5a295,roughness:.95}),soil=new T.MeshStandardMaterial({name:'Chater_frontage_sloping_groundcover',color:0x526b36,roughness:1}),joint=new T.MeshStandardMaterial({name:'Chater_frontage_stone_joints',color:0x71776b,roughness:1});
 // Shared vertices and a common height function keep the soil seamless at each join.
 for(const ring of pieces){const points=ring.map(p=>new T.Vector2(...p));for(const ids of T.ShapeUtils.triangulateShape(points,[])){
  const [a,b,c]=ids.map(i=>ring[i]),n=Math.ceil(Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),Math.hypot(c[0]-a[0],c[1]-a[1]),Math.hypot(c[0]-b[0],c[1]-b[1]))/1.1);
  const at=(i:number,j:number):Point=>{const u=a[0]+(b[0]-a[0])*i/n+(c[0]-a[0])*j/n,v=a[1]+(b[1]-a[1])*i/n+(c[1]-a[1])*j/n;return[u,frontageHeight(u,v),v];};
  for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){g.quad(at(i,j),at(i,j+1),at(i+1,j),at(i+1,j),soil);if(i+j<n-1)g.quad(at(i+1,j),at(i,j+1),at(i+1,j+1),at(i+1,j+1),soil);}
 }}
 const outer:Ring=[[-23.8,-43.2],[43.2,-43.48],[48,-43.5],[50.88,-41.7],[50.9,-36.85],[50.9,-30],[49.35,-30]];
 for(let k=1;k<outer.length;k++){const a=outer[k-1],b=outer[k],dx=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(dx,dv),n=Math.ceil(length/1.1),inU=-dv/length,inV=dx/length;
  for(let i=0;i<n;i++){const at=(f:number):[number,number]=>[a[0]+dx*f,a[1]+dv*f],p=at(i/n),q=at((i+1)/n),yp=frontageHeight(...p),yq=frontageHeight(...q),bottom=0;
   g.quad([p[0],bottom,p[1]],[p[0]+inU*.2,yp,p[1]+inV*.2],[q[0]+inU*.2,yq,q[1]+inV*.2],[q[0],bottom,q[1]],stone);
   g.quad([p[0]-.04*inU,yp+.05,p[1]-.04*inV],[p[0]+.33*inU,yp+.05,p[1]+.33*inV],[q[0]+.33*inU,yq+.05,q[1]+.33*inV],[q[0]-.04*inU,yq+.05,q[1]-.04*inV],stone);
   g.quad([p[0]-.007*inU,bottom,p[1]-.007*inV],[p[0]+.193*inU,yp,p[1]+.193*inV],[p[0]+.193*inU+dx/length*.016,yp,p[1]+.193*inV+dv/length*.016],[p[0]-.007*inU+dx/length*.016,bottom,p[1]-.007*inV+dv/length*.016],joint);
  }
 }
 let plants=0;
 for(let u=-23.2;u<50.7;u+=1.05)for(let v=-43.05;v<-30.2;v+=.84){const z=v+Math.sin(u*1.7)*.1;if(!inFrontageBed(u,z)||!inFrontageBed(u-.3,z)||!inFrontageBed(u+.3,z)||!inFrontageBed(u,z-.22)||!inFrontageBed(u,z+.22))continue;
  // Keep the full leaf silhouette inside the bank, preserving the 2 m path behind it.
  let fit=1;for(let k=0;k<8;k++){if(Array.from({length:16},(_,i)=>i*Math.PI/8).every(a=>inFrontageBed(u+Math.cos(a)*.74*fit*1.2,z+Math.sin(a)*.61*fit*1.2)))break;fit*=.84;}
  shrub(u,z,.74*fit,(z<-42.35?.30:.49)*(.65+.35*fit),.61*fit,false,frontageHeight(u,z)+.025);plants++;
 }
 tree(7,-41.8,'banyan',1.18,0,frontageHeight(7,-41.8));
 tree(-17,-42.2,'fanPalm',.8,2,frontageHeight(-17,-42.2));
 tree(32,-41.8,'banyan',.78,0,frontageHeight(32,-41.8));
 return {plants,trees:3,boundaries:pieces,estimatedDimensions:true};
}
