import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';
import {planFloor,planRegion} from './chater-site-plan';
import {createTropicalTree} from './tropical-landscape';

// User-marked corner west of the twelve-step Chater Road entrance. The east
// edge stays outside the stair and the west edge leaves the Court path open.
const E={east:-65.35,west:-77.95,front:-48,back:-39.65,edging:.24};
export const entryPlantingBoundary:Ring=[[E.east,E.back],[-77.2,E.back],[E.west,-40.4],[E.west,-46.4]];
for(let i=1;i<=8;i++){const a=Math.PI+i*Math.PI/16;entryPlantingBoundary.push([-76.35+1.6*Math.cos(a),-46.4+1.6*Math.sin(a)]);}
entryPlantingBoundary.push([E.east,E.front]);
const region=planRegion(entryPlantingBoundary),C=Math.cos(.278),S=Math.sin(.278);
const world=(u:number,v:number):[number,number]=>[206+u*C-v*S,535+u*S+v*C];
const worldRegion=planRegion(entryPlantingBoundary.map(([u,v])=>world(u,v)));
export const inEntryPlanting=(u:number,v:number,margin=0)=>region.contains(u,v,margin);
export const inWorldEntryPlanting=(x:number,z:number,margin=0)=>worldRegion.contains(x,z,margin);
export const cutLocalEntryPlanting=region.cut;
export const cutEntryPlanting=worldRegion.cut;

// Insetting the same convex outline makes closed, mitered granite corners.
const inner:Ring=entryPlantingBoundary.map((p,i,ring)=>{
 const a=ring[(i+ring.length-1)%ring.length],b=ring[(i+1)%ring.length],n=new T.Vector2(p[1]-a[1],a[0]-p[0]).normalize().negate(),N=new T.Vector2(b[1]-p[1],p[0]-b[0]).normalize().negate();
 const bisector=n.clone().add(N).normalize().multiplyScalar(E.edging/Math.max(.2,n.dot(n.clone().add(N).normalize())));
 return[p[0]+bisector.x,p[1]+bisector.y];
});
const soilRegion=planRegion(inner);
type Ground=(u:number,v:number)=>number;
type Shrub=(u:number,v:number,w:number,h:number,d:number,red:boolean,y:number)=>void;

// The neighbouring planted belt has a small kerb step. Query the exact baked
// triangles across that transition instead of a different analytic height.
function surfaceHeight(parts:T.BufferGeometry[]){
 type Triangle={a:number[];b:number[];c:number[];det:number};const cells=new Map<string,Triangle[]>();
 for(const geometry of parts){const p=geometry.attributes.position;for(let i=0;i<p.count;i+=3){
  const point=(i:number)=>[p.getX(i),p.getY(i),p.getZ(i)],a=point(i),b=point(i+1),c=point(i+2),det=(b[2]-c[2])*(a[0]-c[0])+(c[0]-b[0])*(a[2]-c[2]);
  if(Math.abs(det)<1e-9)continue;const tri={a,b,c,det};
  for(let x=Math.floor(Math.min(a[0],b[0],c[0]));x<=Math.floor(Math.max(a[0],b[0],c[0]));x++)for(let z=Math.floor(Math.min(a[2],b[2],c[2]));z<=Math.floor(Math.max(a[2],b[2],c[2]));z++){const key=x+','+z,list=cells.get(key)||[];list.push(tri);cells.set(key,list);}
 }}
 return(u:number,v:number)=>{let top=-Infinity;for(const{a,b,c,det}of cells.get(Math.floor(u)+','+Math.floor(v))||[]){const s=((b[2]-c[2])*(u-c[0])+(c[0]-b[0])*(v-c[2]))/det,t=((c[2]-a[2])*(u-c[0])+(a[0]-c[0])*(v-c[2]))/det;if(s>=-1e-5&&t>=-1e-5&&s+t<=1.00001)top=Math.max(top,s*a[1]+t*b[1]+(1-s-t)*c[1]);}return Number.isFinite(top)?top:undefined;};
}

/** ground uses world coordinates; plazaGround and shrub use the garden frame.
 * Pass an unfiltered shrub collector so plants outside gardenPlan reach its LOD.
 * Add the returned root before freezing the parent garden's static transforms. */
export function buildChaterEntryPlanting(g:PhotoGeometry,ground:Ground,plazaGround:Ground,shrub:Shrub){
 const stone=new T.MeshStandardMaterial({name:'Chater_entry_planter_granite',color:0xb4b6a7,roughness:.94});
 const soil=new T.MeshStandardMaterial({name:'Chater_entry_planter_groundcover',color:0x3e5734,roughness:1});
 const joint=new T.MeshStandardMaterial({name:'Chater_entry_planter_stone_joints',color:0x7b8274,roughness:1});
 const base=(u:number,v:number)=>ground(...world(u,v));
 const profile=(u:number,v:number)=>T.MathUtils.lerp(base(u,v)+.28,plazaGround(u,E.back),T.MathUtils.smoothstep(v,E.front,E.back));
 const capHeight=(u:number,v:number)=>profile(u,v)+.065;
 planFloor(g,inner,[],profile,soil,.45);
 const renderedSoil=surfaceHeight(g.bins.get(soil)!);
 const soilHeight=(u:number,v:number)=>renderedSoil(u,v)??profile(u,v);
 const at=(p:number[],y:number):Point=>[p[0],y,p[1]];
 for(let i=0;i<entryPlantingBoundary.length;i++){
  const a=entryPlantingBoundary[i],b=entryPlantingBoundary[(i+1)%entryPlantingBoundary.length],A=inner[i],B=inner[(i+1)%inner.length],count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.45);
  for(let j=0;j<count;j++){
   const interpolate=(p:number[],q:number[],t:number)=>[T.MathUtils.lerp(p[0],q[0],t),T.MathUtils.lerp(p[1],q[1],t)];
   const p=interpolate(a,b,j/count),q=interpolate(a,b,(j+1)/count),P=interpolate(A,B,j/count),Q=interpolate(A,B,(j+1)/count);
   const h=(p:number[])=>capHeight(p[0],p[1]),low=(p:number[])=>base(p[0],p[1])-.08;
   g.quad(at(p,h(p)),at(P,h(P)),at(Q,h(Q)),at(q,h(q)),stone);
   g.quad(at(p,low(p)),at(p,h(p)),at(q,h(q)),at(q,low(q)),stone);
   g.quad(at(P,soilHeight(P[0],P[1])-.2),at(Q,soilHeight(Q[0],Q[1])-.2),at(Q,h(Q)),at(P,h(P)),stone);
   // Dark, shallow joints separate the long coping into individual stone slabs.
   if(j%3===0){const next=interpolate(p,q,.027);g.quad(at(p,h(p)+.002),at(P,h(P)+.002),at(interpolate(P,Q,.027),h(P)+.002),at(next,h(p)+.002),joint);}
  }
 }

 let shrubs=0;
 for(let row=0,v=E.front+.68;v<E.back-.4;v+=.91,row++)for(let u=E.west+.65+(row%2)*.45;u<E.east-.45;u+=.91){
  const clearance=soilRegion.distance(u,v);if(clearance<.34)continue;
  // Leaf blades extend beyond a unit sphere; 1.25 includes every rotated LOD.
  const radius=Math.min(.78,clearance/1.25),edge=clearance<1.1,variation=(Math.sin(u*17.3+v*11.7)+1)/2;
  const h=edge?.25+variation*.09:.5+variation*.21;
  shrub(u,v,radius,h,radius,false,soilHeight(u,v)+.015);shrubs++;
 }

 const root=new T.Group();root.name='Chater_Court_entry_trees';
 const sharedMaterials=new Map<T.Material,T.Material>();
 const trees:{u:number;v:number;base:number;top:number;radius:number;trunkRadius:number}[]=[];
 for(const[u,v,height,radius,yaw]of [[-75.1,-43.9,4.15,1.7,.7],[-71.35,-44.5,4.4,1.78,2.3],[-67.85,-42.7,3.8,1.6,4.1]]){
  const model=createTropicalTree('banyan',1);model.rotation.y=yaw;model.updateMatrixWorld(true);
  const bounds=new T.Box3().setFromObject(model),size=bounds.getSize(new T.Vector3());
  let sourceRadius=0;model.traverse(o=>{if(!(o instanceof T.Mesh))return;const p=o.geometry.attributes.position,q=new T.Vector3();for(let i=0;i<p.count;i++){q.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);sourceRadius=Math.max(sourceRadius,Math.hypot(q.x,q.z));}});
  const horizontal=Math.min(radius,soilRegion.distance(u,v)-.2)/sourceRadius,y=soilHeight(u,v)+.015;
  model.scale.set(horizontal,height/size.y,horizontal);model.position.set(u,y-bounds.min.y*height/size.y,v);model.updateMatrixWorld(true);
  model.traverse(o=>{if(!(o instanceof T.Mesh))return;const source=o.material as T.MeshStandardMaterial;let material=sharedMaterials.get(source);if(!material){const m=source.clone();m.envMap=null;m.envMapIntensity=.08;sharedMaterials.set(source,m);material=m;}o.material=material;});
  root.add(model);trees.push({u,v,base:y,top:y+height,radius:horizontal*sourceRadius,trunkRadius:.59*horizontal});
 }
 const renderedTop=surfaceHeight([...(g.bins.get(soil)||[]),...(g.bins.get(stone)||[]),...(g.bins.get(joint)||[])]);
 const height=(u:number,v:number)=>region.contains(u,v,.001)?renderedTop(u,v)??capHeight(u,v):undefined;
 function blocked(u:number,v:number,y:number){
  if(!region.contains(u,v,.25))return false;
  // y is the person's/car's body centre. The raised planted bank blocks both,
  // but the capped tree heights leave the upper perimeter gallery walkable.
  if(y<capHeight(u,v)+2.15)return true;
  return trees.some(t=>y<t.top+.1&&Math.hypot(u-t.u,v-t.v)<t.trunkRadius+.28);
 }
 return{root,height,blocked,soilHeight,trees,stats:{boundary:entryPlantingBoundary,shrubs,trees:trees.length,treeTop:Math.max(...trees.map(t=>t.top)),stairClearance:.35,courtPathWestOf:-78.2,estimatedDimensions:true}};
}
