import type {RoadSurfaces} from './city-model';
import {createRenderedRoadSurface} from './road-surface';
import {hendersonLandscapeSurface} from './henderson-landscape';
import {planRegion} from './chater-site-plan';
import type {Ring} from './photo-geometry';

type Frame={x:number;z:number;base:number;yaw:number};
/** Rebuild the surveyed street strip in-place: remove old asphalt, paving,
 * kerbs and paint within the new boundary, then emit one shared road-layer mesh. */
export function rebuildHendersonStreet(frame:Frame,layers:RoadSurfaces['layers'],grass:Float32Array[],terrain:{p:Float32Array},ground:(x:number,z:number)=>number){
 const road=createRenderedRoadSurface(layers),paving=createRenderedRoadSurface(layers,25,['sidewalk']),C=Math.cos(frame.yaw),S=Math.sin(frame.yaw);
 const world=(x:number,z:number)=>({x:frame.x+x*C+z*S,z:frame.z-x*S+z*C});
 const local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z;return{x:dx*C-dz*S,z:dx*S+dz*C};};
 const site=(x:number,z:number)=>paving.height(x,z,ground(x,z))??road.height(x,z,ground(x,z))??ground(x,z);
 // A longitudinal street grade avoids copying kerb side faces and grass bumps
 // into the footpath. Taper both ends to their surveyed pavement levels.
 const grade=(x:number,z:number)=>{
  const q=local(x,z),sample=world(q.x,31),roadY=road.height(sample.x,sample.z,ground(x,z))??ground(x,z),regular=roadY+.12;
  const start=world(-33,Math.max(23.25,Math.min(24.34,q.z))),end=world(q.x,10),a=paving.height(start.x,start.z,ground(start.x,start.z))??ground(start.x,start.z),b=paving.height(end.x,end.z,ground(end.x,end.z))??ground(end.x,end.z);
  const startWeight=Math.max(0,Math.min(1,(-28-q.x)/5)),endWeight=Math.max(0,Math.min(1,(15-q.z)/5));
  return regular*(1-Math.max(startWeight,endWeight))+a*startWeight+b*endWeight;
 };
 const surface=hendersonLandscapeSurface(frame,site,grade),ring=surface.streetRing.map(p=>{const w=world(p[0],p[1]);return[w.x,w.z] as [number,number];}),region=planRegion(ring as Ring);
 // Only the ground-level site is edited; elevated decks crossing it are intact.
 const cut=(p:Float32Array)=>{const low:number[]=[],high:number[]=[];for(let i=0;i<p.length;i+=9){const dest=Math.min(p[i+1],p[i+4],p[i+7])>frame.base+2?high:low;for(let j=0;j<9;j++)dest.push(p[i+j]);}const remain=region.cut(new Float32Array(low)),out=new Float32Array(high.length+remain.length);out.set(high);out.set(remain,high.length);return out;};
 for(const l of layers)if(['asphalt','sidewalk','curb','markings'].includes(l.name))l.p=cut(l.p);
 for(let i=0;i<grass.length;i++)grass[i]=cut(grass[i]);terrain.p=cut(terrain.p);
 const append=(name:string,points:number[],color=0xa7aaa7)=>{const layer=layers.find(l=>l.name===name&&l.color===color)??layers.find(l=>l.name===name);if(layer){const p=new Float32Array(layer.p.length+points.length);p.set(layer.p);p.set(points,layer.p.length);layer.p=p;}else layers.push({name,color,file:'henderson-'+name,p:new Float32Array(points)});};
 const pavement:number[]=[],kerbs:number[]=[],paint:number[]=[];
 const at=(p:number[],y:number)=>{const w=world(p[0],p[1]);return[w.x,y,w.z];};
 const quad=(out:number[],a:number[],b:number[],c:number[],d:number[])=>out.push(...a,...c,...b,...a,...d,...c);
 for(const t of surface.streetTriangles)for(const p of [t[0],t[2],t[1]])pavement.push(...at([p[0],p[2]],p[1]));
 for(let i=1;i<surface.kerb.length;i++){
  const a=surface.kerb[i-1],b=surface.kerb[i],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz),nx=-dz/len,nz=dx/len,ha=surface.streetFloor(a[0],a[1]),hb=surface.streetFloor(b[0],b[1]);
  const pa=at(a,ha),pb=at(b,hb),A=[a[0]-nx*.18,a[1]-nz*.18],B=[b[0]-nx*.18,b[1]-nz*.18];
  quad(kerbs,pa,pb,at(B,hb),at(A,ha));quad(kerbs,at(a,ha-.14),at(b,hb-.14),pb,pa);
  for(const off of [.25,.47]){const q=[a[0]+nx*off,a[1]+nz*off],r=[b[0]+nx*off,b[1]+nz*off],Q=[q[0]+nx*.085,q[1]+nz*.085],R=[r[0]+nx*.085,r[1]+nz*.085];const wa=world(...q as [number,number]),wb=world(...r as [number,number]),ya=road.height(wa.x,wa.z,ha)??ha-.12,yb=road.height(wb.x,wb.z,hb)??hb-.12;quad(paint,at(q,ya+.018),at(r,yb+.018),at(R,yb+.018),at(Q,ya+.018));}
 }
 append('sidewalk',pavement);append('curb',kerbs);
 layers.push({name:'markings',color:0xe8c949,file:'henderson-kerb-yellow',p:new Float32Array(paint)});
 return {surface,region,stats:{pavementTriangles:pavement.length/9,kerbTriangles:kerbs.length/9,paintTriangles:paint.length/9}};
}

