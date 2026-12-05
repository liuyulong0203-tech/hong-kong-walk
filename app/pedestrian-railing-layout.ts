import type {Environment} from './city-model';
import type {JunctionAssetsData} from './junction-assets';
import type {StreetscapeData} from './streetscape';
import {createRenderedRoadSurface,type RoadHeightLayer} from './road-surface';

export type RailingPlacement={a:[number,number,number];b:[number,number,number];roadId:number;side:-1|1;run:number};
export type PedestrianRailingOptions={
 environment:Environment;
 layers:readonly RoadHeightLayer[];
 street:Pick<StreetscapeData,'crossings'|'stops'|'grates'>;
 junctions:JunctionAssetsData;
 ground?:(x:number,z:number)=>number;
 /** Coordinates are x,y,z; y is the middle of the railing, not its foot. */
 blocked?:(x:number,y:number,z:number)=>boolean;
 /** Ground-level stairs / entrances to pedestrian bridges. Elevated spans do not mask streets below. */
 approaches?:readonly {p:number[][];width?:number}[];
};

type Bounds={minX:number;minZ:number;maxX:number;maxZ:number};
class SpatialIndex<T>{
 private cells=new Map<string,T[]>();
 constructor(private size=32){}
 add(b:Bounds,value:T){
  for(let x=Math.floor(b.minX/this.size);x<=Math.floor(b.maxX/this.size);x++)for(let z=Math.floor(b.minZ/this.size);z<=Math.floor(b.maxZ/this.size);z++){
   const key=x+'_'+z;let rows=this.cells.get(key);if(!rows)this.cells.set(key,rows=[]);rows.push(value);
  }
 }
 at(x:number,z:number):readonly T[]{return this.cells.get(Math.floor(x/this.size)+'_'+Math.floor(z/this.size))??[];}
}
type Line={ax:number;ay:number;az:number;bx:number;by:number;bz:number;length:number;ux:number;uz:number;width:number;roadId:number};
type Road={id:number;width:number;length:number;starts:number[];lines:Line[]};
type RoadPoint={x:number;y:number;z:number;ux:number;uz:number};
type EdgePoint=RoadPoint&{nx:number;nz:number};
type Gate=
 |{kind:'junction'|'stop'|'tree';x:number;y:number;z:number;r:number}
 |{kind:'crossing';x:number;y:number;z:number;ux:number;uz:number;along:number;across:number}
 |{kind:'zebra';minX:number;minZ:number;maxX:number;maxZ:number;minY:number;maxY:number}
 |{kind:'approach';line:Line;radius:number};
type RailingStats={
 sourceRoads:number;sourceLengthM:number;candidatePanels:number;placements:number;lengthM:number;cells:number;
 asphaltTriangles:number;pavementTriangles:number;elapsedMs:number;
 rejected:Record<string,number>;
 samples:RailingPlacement[];
};

export const PEDESTRIAN_RAILING_LAYOUT={panelLength:2,runLength:12,gapLength:3,curbSetback:.34,walkingClearance:1.2,maxGrade:.22,centralRadius:3000} as const;
const CENTER_X=-2.31,CENTER_Z=11.22;
const bounds=(ax:number,az:number,bx:number,bz:number,pad=0):Bounds=>({minX:Math.min(ax,bx)-pad,minZ:Math.min(az,bz)-pad,maxX:Math.max(ax,bx)+pad,maxZ:Math.max(az,bz)+pad});
const inCentral=(x:number,z:number)=>Math.hypot(x-CENTER_X,z-CENTER_Z)<=PEDESTRIAN_RAILING_LAYOUT.centralRadius;
function line(a:number[],b:number[],width:number,roadId=-1):Line|undefined{
 const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.01||!a.slice(0,3).every(Number.isFinite)||!b.slice(0,3).every(Number.isFinite))return;
 return {ax:a[0],ay:a[1],az:a[2],bx:b[0],by:b[1],bz:b[2],length,ux:dx/length,uz:dz/length,width,roadId};
}
function closest(s:Line,x:number,z:number){
 const t=Math.max(0,Math.min(s.length,(x-s.ax)*s.ux+(z-s.az)*s.uz));
 return {distance:Math.hypot(x-s.ax-t*s.ux,z-s.az-t*s.uz),y:s.ay+(s.by-s.ay)*t/s.length,t};
}
function pointAt(road:Road,s:number):RoadPoint{
 let lo=0,hi=road.lines.length-1;
 while(lo<hi){const m=(lo+hi+1)>>1;if(road.starts[m]<=s)lo=m;else hi=m-1;}
 const seg=road.lines[lo],t=Math.max(0,Math.min(seg.length,s-road.starts[lo]));
 return {x:seg.ax+seg.ux*t,y:seg.ay+(seg.by-seg.ay)*t/seg.length,z:seg.az+seg.uz*t,ux:seg.ux,uz:seg.uz};
}
/** Same triangle interpolation as the terrain mesh; kept dependency-free for offline layout audits. */
function demHeight(e:Environment,x:number,z:number){
 const half=(e.n-1)*e.step/2,u=Math.max(0,Math.min(e.n-1.001,(x+half)/e.step)),v=Math.max(0,Math.min(e.n-1.001,(z+half)/e.step)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=e.n,h=e.heights;
 const h00=Math.max(2,h[j*n+i]),h01=Math.max(2,h[j*n+i+1]),h10=Math.max(2,h[(j+1)*n+i]),h11=Math.max(2,h[(j+1)*n+i+1]);
 return a+b<=1?h00*(1-a-b)+h01*a+h10*b:h11*(a+b-1)+h10*(1-a)+h01*(1-b);
}

/** Static, deterministic layout over the final rendered road layers. Road metadata supplies
 * directions only: every panel is checked against the actual carriageway and pavement mesh.
 * No geometry, textures, frame callbacks or random numbers are created here. */
export function planPedestrianRailings(options:PedestrianRailingOptions):{placements:RailingPlacement[];stats:RailingStats}{
 const started=performance.now(),{environment,layers,street,junctions,blocked}=options,ground=options.ground??((x:number,z:number)=>demHeight(environment,x,z));
 const asphalt=createRenderedRoadSurface(layers,25,['asphalt']),pavement=createRenderedRoadSurface(layers,25,['sidewalk','curb']);
 const stats:RailingStats={sourceRoads:0,sourceLengthM:0,candidatePanels:0,placements:0,lengthM:0,cells:0,asphaltTriangles:asphalt.stats().triangles,pavementTriangles:pavement.stats().triangles,elapsedMs:0,rejected:{},samples:[]};
 const reject=(reason:string)=>{stats.rejected[reason]=(stats.rejected[reason]??0)+1;};
 const roads:Road[]=[],roadsIndex=new SpatialIndex<Line>(),gates=new SpatialIndex<Gate>(),placed=new SpatialIndex<RailingPlacement>(8),placements:RailingPlacement[]=[];
 for(let id=0;id<environment.roads.length;id++){
  const source=environment.roads[id];if(!['Main Road','Secondary Road','Restricted Road'].includes(source.t)||source.p.length<2)continue;
  const width=source.width??(source.t==='Main Road'?11:6),segments:Line[]=[],starts:number[]=[];let length=0,touches=false;
  for(let i=1;i<source.p.length;i++){
   const s=line(source.p[i-1],source.p[i],width,id);if(!s)continue;
   starts.push(length);length+=s.length;segments.push(s);
   if(closest(s,CENTER_X,CENTER_Z).distance<3000+width)touches=true;
  }
  if(!touches||length<2)continue;
  roads.push({id,width,length,starts,lines:segments});stats.sourceLengthM+=length;
  for(const s of segments)roadsIndex.add(bounds(s.ax,s.az,s.bx,s.bz,width/2+3),s);
 }
 stats.sourceRoads=roads.length;
 // Long routes own duplicated fragments first; small metadata fragments cannot fill
 // a longer road's deliberate gaps with a second, differently phased fence.
 roads.sort((a,b)=>b.length-a.length||a.id-b.id);
 const priority=new Map(roads.map((r,i)=>[r.id,i]));
 for(const j of junctions.junctions){
  let radius=7;for(const a of j.arms)radius=Math.max(radius,Math.hypot(a.point[0]-j.center[0],a.point[2]-j.center[2])+3);
  gates.add(bounds(j.center[0],j.center[2],j.center[0],j.center[2],radius),{kind:'junction',x:j.center[0],y:j.center[1],z:j.center[2],r:radius});
  for(const a of j.arms){
   if(a.crossing===false)continue;const len=Math.hypot(...a.out);if(len<.001)continue;
   const ux=a.out[0]/len,uz=a.out[1]/len,along=3.8,across=a.width/2+2.5;
   gates.add(bounds(a.point[0],a.point[2],a.point[0],a.point[2],Math.hypot(along,across)),{kind:'crossing',x:a.point[0],y:a.point[1],z:a.point[2],ux,uz,along,across});
  }
 }
 for(const crossing of street.crossings){
  if(!crossing.p.length)continue;let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const p of crossing.p){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minZ=Math.min(minZ,p[2]);maxZ=Math.max(maxZ,p[2]);minY=Math.min(minY,p[1]);maxY=Math.max(maxY,p[1]);}
  // p is a triangle list (not a polygon ring). Its conservative footprint also
  // keeps the 2m landing at each end of a surveyed zebra unobstructed.
  const gate:Gate={kind:'zebra',minX:minX-2,minZ:minZ-2,maxX:maxX+2,maxZ:maxZ+2,minY,maxY};gates.add(gate,gate);
 }
 for(const [kind,points,r] of [['stop',street.stops,8],['tree',street.grates,.9]] as const)for(const p of points){
  gates.add(bounds(p[0],p[2],p[0],p[2],r),{kind,x:p[0],y:p[1],z:p[2],r});
 }
 for(const approach of options.approaches??[])for(let i=1;i<approach.p.length;i++){
  const s=line(approach.p[i-1],approach.p[i],approach.width??2.5);if(!s)continue;
  const radius=s.width/2+2.2;gates.add(bounds(s.ax,s.az,s.bx,s.bz,radius),{kind:'approach',line:s,radius});
 }
 function keepout(x:number,y:number,z:number):string|undefined{
  for(const g of gates.at(x,z)){
   if(g.kind==='zebra'){if(y>=g.minY-1.2&&y<=g.maxY+1.2&&x>=g.minX&&x<=g.maxX&&z>=g.minZ&&z<=g.maxZ)return g.kind;}
   else if(g.kind==='approach'){const q=closest(g.line,x,z);if(q.distance<g.radius&&Math.abs(q.y-y)<1.2)return g.kind;}
   else if(Math.abs(g.y-y)<2.2){
    const dx=x-g.x,dz=z-g.z;
    if(g.kind==='crossing'){if(Math.abs(dx*g.ux+dz*g.uz)<g.along&&Math.abs(dx*g.uz-dz*g.ux)<g.across)return g.kind;}
    else if(dx*dx+dz*dz<g.r*g.r)return g.kind;
   }
  }
 }
 function isAsphalt(x:number,z:number,y:number){const h=asphalt.height(x,z,y);return h!==undefined&&Math.abs(h-y)<.65;}
 function paved(x:number,z:number,y:number):number|undefined{
  const h=pavement.height(x,z,y);return h!==undefined&&Math.abs(h-ground(x,z)-.17)<.65&&!isAsphalt(x,z,h)?h:undefined;
 }
 function angularOpening(roadId:number,p:RoadPoint){
  for(const s of roadsIndex.at(p.x,p.z)){
   if(s.roadId===roadId||Math.abs(s.ux*p.ux+s.uz*p.uz)>.85)continue;
   const q=closest(s,p.x,p.z);if(q.distance<s.width/2+2.6&&Math.abs(q.y-p.y)<1.2)return true;
  }
  return false;
 }
 function duplicateRoute(roadId:number,p:RoadPoint){
  for(const s of roadsIndex.at(p.x,p.z)){
   if(s.roadId===roadId||(priority.get(s.roadId)??Infinity)>=(priority.get(roadId)??Infinity)||Math.abs(s.ux*p.ux+s.uz*p.uz)<.995)continue;
   const q=closest(s,p.x,p.z);if(q.distance<.55&&Math.abs(q.y-p.y)<.65)return true;
  }
  return false;
 }
 function overlaps(a:EdgePoint,b:EdgePoint){
  const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),ux=dx/length,uz=dz/length,mx=(a.x+b.x)/2,mz=(a.z+b.z)/2;
  for(const other of placed.at(mx,mz)){
   const ox=other.b[0]-other.a[0],oz=other.b[2]-other.a[2],ol=Math.hypot(ox,oz);if(Math.abs((ox*ux+oz*uz)/ol)<.94||Math.abs((a.y+b.y-other.a[1]-other.b[1])/2)>.5)continue;
   const q0=(other.a[0]-a.x)*ux+(other.a[2]-a.z)*uz,q1=(other.b[0]-a.x)*ux+(other.b[2]-a.z)*uz;
   const overlap=Math.min(length,Math.max(q0,q1))-Math.max(0,Math.min(q0,q1));
   if(overlap>.35&&Math.abs((other.a[0]+other.b[0]-2*mx)*uz/2-(other.a[2]+other.b[2]-2*mz)*ux/2)<.42)return true;
  }
  return false;
 }
 for(const road of roads)for(const side of [-1,1] as const){
  const cache=new Map<number,EdgePoint|undefined>();
  function edgeAt(s:number):EdgePoint|undefined{
   if(cache.has(s))return cache.get(s);
   const p=pointAt(road,s);cache.set(s,undefined);
   if(!inCentral(p.x,p.z)){reject('outsideArea');return;}
   const g=ground(p.x,p.z);if(!Number.isFinite(g)||Math.abs(p.y-g)>.95){reject('elevatedRoad');return;}
   if(!isAsphalt(p.x,p.z,g+.17)){reject('noRoad');return;}
   // Averaging along the original curve gives adjacent panels a shared endpoint
   // and avoids arbitrarily choosing one of two normals at a polyline vertex.
   const pre=pointAt(road,Math.max(0,s-.4)),post=pointAt(road,Math.min(road.length,s+.4)),tl=Math.hypot(post.x-pre.x,post.z-pre.z);
   if(tl>.001){p.ux=(post.x-pre.x)/tl;p.uz=(post.z-pre.z)/tl;}
   if(duplicateRoute(road.id,p)){reject('duplicateRoute');return;}
   const nx=-p.uz*side,nz=p.ux*side,maximum=road.width/2+6;let inside=0,outside=0;
   for(let d=.5;d<=maximum;d+=.5){
    const x=p.x+nx*d,z=p.z+nz*d;if(!isAsphalt(x,z,ground(x,z)+.17)){outside=d;break;}inside=d;
   }
   if(!outside){reject('noBoundary');return;}
   for(let i=0;i<7;i++){const d=(inside+outside)/2,x=p.x+nx*d,z=p.z+nz*d;if(isAsphalt(x,z,ground(x,z)+.17))inside=d;else outside=d;}
   const d=outside+PEDESTRIAN_RAILING_LAYOUT.curbSetback,x=p.x+nx*d,z=p.z+nz*d,y=paved(x,z,g+.17);
   if(y===undefined){reject('noPavement');return;}
   for(const clear of [.8,PEDESTRIAN_RAILING_LAYOUT.walkingClearance]){
    const bx=x+nx*clear,bz=z+nz*clear,h=paved(bx,bz,y);
    if(h===undefined||Math.abs(h-y)>.42){reject('walkingClearance');return;}
   }
   // A strip surrounded by carriageway is a narrow traffic island, not the
   // outside sidewalk that the user requested. Leave such islands unfenced.
   if(isAsphalt(x+nx*2.6,z+nz*2.6,y)){reject('trafficIsland');return;}
   const result={...p,x,y,z,nx,nz};cache.set(s,result);return result;
  }
  for(let run=0,start=0;start+2<=road.length;run++,start+=15)for(let local=0;local<12&&start+local+2<=road.length;local+=2){
   stats.candidatePanels++;
   const a=edgeAt(start+local),b=edgeAt(start+local+2);if(!a||!b)continue;
   const length=Math.hypot(b.x-a.x,b.z-a.z);
   if(length<1.45||length>2.5||Math.abs(b.y-a.y)>.4||Math.abs(b.y-a.y)/length>PEDESTRIAN_RAILING_LAYOUT.maxGrade){reject('gradeOrCorner');continue;}
   let reason:string|undefined;
   for(const t of [0,.25,.5,.75,1]){
    const x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,y=a.y+(b.y-a.y)*t,normalLength=Math.hypot(a.nx+(b.nx-a.nx)*t,a.nz+(b.nz-a.nz)*t),nx=(a.nx+(b.nx-a.nx)*t)/normalLength,nz=(a.nz+(b.nz-a.nz)*t)/normalLength;
    if(!inCentral(x,z)){reason='outsideArea';break;}
    const h=paved(x,z,y);if(h===undefined||Math.abs(h-y)>.065){reason='surfaceContinuity';break;}
    const clear=paved(x+nx*1.2,z+nz*1.2,y);if(clear===undefined||Math.abs(clear-y)>.42){reason='walkingClearance';break;}
    reason=keepout(x,y,z);if(reason)break;
    if(angularOpening(road.id,{x,y,z,ux:(b.x-a.x)/length,uz:(b.z-a.z)/length})){reason='roadAccess';break;}
    if(blocked?.(x,y+.55,z)){reason='obstacle';break;}
   }
   if(reason){reject(reason);continue;}
   if(overlaps(a,b)){reject('overlap');continue;}
   const placement:RailingPlacement={a:[a.x,a.y,a.z],b:[b.x,b.y,b.z],roadId:road.id,side,run};placements.push(placement);stats.lengthM+=length;
   placed.add(bounds(a.x,a.z,b.x,b.z,2.5),placement);
  }
 }
 stats.placements=placements.length;stats.lengthM=Math.round(stats.lengthM*10)/10;stats.sourceLengthM=Math.round(stats.sourceLengthM);stats.cells=new Set(placements.map(p=>Math.floor((p.a[0]+p.b[0])/250)+'_'+Math.floor((p.a[2]+p.b[2])/250))).size;
 stats.samples=placements.slice().sort((a,b)=>Math.hypot((a.a[0]+a.b[0])/2+425,(a.a[2]+a.b[2])/2-217)-Math.hypot((b.a[0]+b.b[0])/2+425,(b.a[2]+b.b[2])/2-217)).slice(0,12);
 stats.elapsedMs=Math.round(performance.now()-started);
 return {placements,stats};
}
