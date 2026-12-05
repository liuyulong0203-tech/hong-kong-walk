import * as T from 'three';
import type {Environment,RoadSurfaces,TerrainSurface} from './city-model';
import type {CentralDetailData} from './central-detail';
import type {ActivityData} from './city-life';
import type {Point} from './bridge-layout';
import type {Ring} from './photo-geometry';
import {planRegion} from './chater-site-plan';
import {createRenderedRoadSurface} from './road-surface';
import type {StreetscapeData} from './streetscape';

const TAG='BOC forecourt common ground road';
export const BOC_REMOVED_TREES=[[268.742,639.814],[251.059,632.825],[233.388,625.849],[246.288,644.918],[228.614,637.941]] as const;
const dist=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const copy=(p:number[]):Point=>[p[0],p[1],p[2]];
const unit=(a:number[],b:number[])=>{const d=dist(a,b);return[(b[0]-a[0])/d,(b[2]-a[2])/d];};
const lerp=(a:Point,b:Point,t:number):Point=>a.map((v,i)=>v+(b[i]-v)*t) as Point;
function curve(a:Point,b:Point,c:Point,d:Point,step=.7){const n=Math.ceil((dist(a,b)+dist(b,c)+dist(c,d))/step);return Array.from({length:n+1},(_,i)=>{const t=i/n,u=1-t;return a.map((v,j)=>u*u*u*v+3*u*u*t*b[j]+3*u*t*t*c[j]+t*t*t*d[j]) as Point;});}
function stations(p:Point[]){const s=[0];for(let i=1;i<p.length;i++)s.push(s.at(-1)!+dist(p[i-1],p[i]));return s;}
function offsets(p:Point[],w:number){return p.map((q,i)=>{const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)],u=unit(a,b);return [q[0]-u[1]*w,q[2]+u[0]*w] as [number,number];});}
function corridor(p:Point[],w:number):Ring{return [...offsets(p,w),...offsets(p,-w).reverse()];}
function triangles(ring:Ring,height:(x:number,z:number)=>number){const p:number[]=[];for(const f of T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[])){const a=ring[f[0]],b=ring[f[1]],c=ring[f[2]],v=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0?[a,c,b]:[a,b,c];for(const q of v)p.push(q[0],height(...q),q[1]);}return new Float32Array(p);}
function ribbon(p:Point[],halfWidth:number){const out:number[]=[],a=offsets(p,halfWidth),b=offsets(p,-halfWidth);for(let i=1;i<p.length;i++){const q:Point[]=[[a[i-1][0],p[i-1][1],a[i-1][1]],[b[i-1][0],p[i-1][1],b[i-1][1]],[b[i][0],p[i][1],b[i][1]],[a[i][0],p[i][1],a[i][1]]];for(const j of[0,2,1,0,3,2])out.push(...q[j]);}return new Float32Array(out);}
function joinArrays(parts:Float32Array[]){const out=new Float32Array(parts.reduce((n,p)=>n+p.length,0));let i=0;for(const p of parts){out.set(p,i);i+=p.length;}return out;}
function area(ring:Ring){const region=planRegion(ring),ears=T.ShapeUtils.triangulateShape(ring.map(p=>new T.Vector2(...p)),[]).map(ids=>{const p=ids.map(i=>ring[i]);if(T.ShapeUtils.isClockWise(p.map(q=>new T.Vector2(...q))))p.reverse();return {p,minX:Math.min(...p.map(q=>q[0])),maxX:Math.max(...p.map(q=>q[0])),minZ:Math.min(...p.map(q=>q[1])),maxZ:Math.max(...p.map(q=>q[1]))};});
 const inside=(positions:Float32Array)=>{const out:number[]=[];for(let i=0;i<positions.length;i+=9){const input:Point[]=[[positions[i],positions[i+1],positions[i+2]],[positions[i+3],positions[i+4],positions[i+5]],[positions[i+6],positions[i+7],positions[i+8]]],minX=Math.min(...input.map(p=>p[0])),maxX=Math.max(...input.map(p=>p[0])),minZ=Math.min(...input.map(p=>p[2])),maxZ=Math.max(...input.map(p=>p[2]));
  for(const ear of ears){if(maxX<ear.minX||minX>ear.maxX||maxZ<ear.minZ||minZ>ear.maxZ)continue;let poly=input;
   for(let j=0;j<3&&poly.length;j++){const a=ear.p[j],b=ear.p[(j+1)%3],distance=(p:Point)=>(b[0]-a[0])*(p[2]-a[1])-(b[1]-a[1])*(p[0]-a[0]),next:Point[]=[];for(let k=0;k<poly.length;k++){const A=poly[k],B=poly[(k+1)%poly.length],da=distance(A),db=distance(B);if(da>=0)next.push(A);if((da>=0)!==(db>=0))next.push(lerp(A,B,da/(da-db)));}poly=next;}
   for(let j=1;j<poly.length-1;j++){const a=poly[0],b=poly[j],c=poly[j+1];if(Math.abs((b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]))>1e-8)out.push(...a,...b,...c);}
  }
 }return new Float32Array(out);};return {...region,inside};}

/** Rebuild the marked BOC ground fork in the original road layers. The old
 * bridge toe and car-only cul-de-sac are removed from the same navigation data
 * used by rendering and traffic; no separate overlay pavement is created. */
export function configureBocFrontRoad(data:CentralDetailData,environment:Environment,activity:ActivityData,layers:RoadSurfaces['layers'],grass:Float32Array[],terrain:TerrainSurface,ground:(x:number,z:number)=>number,street?:StreetscapeData){
 if(environment.roads.some(r=>r.name===TAG))return;
 const approach=environment.roads.find(r=>r.p.some(p=>dist(p,[251.94,0,640.16])<.03)&&r.p.some(p=>dist(p,[324.21,0,677.33])<.03)),main=environment.roads.find(r=>r.name==='QUEENSWAY'&&dist(r.p[0],[244.41,0,622.22])<.03),deadEnd=environment.roads.find(r=>dist(r.p[0],[271.4,0,706.01])<.03&&dist(r.p.at(-1)!,[329.94,0,696.02])<.03),branch=data.bridges.find(b=>b.kind==='flyover'&&dist(b.p[0],[328.254,0,674.766])<.03&&dist(b.p.at(-1)!,[208.87,0,621.04])<.03);
 if(!approach||!main||!deadEnd||!branch)return;
 const removedTrees:number[][]=[];
 if(street){const marked=(p:readonly [number,number,number,...unknown[]])=>BOC_REMOVED_TREES.some(q=>Math.hypot(p[0]-q[0],p[2]-q[1])<.08);removedTrees.push(...street.trees.filter(marked).map(p=>[p[0],p[1],p[2]]));street.trees=street.trees.filter(p=>!marked(p));street.grates=street.grates.filter(p=>!marked(p));street.streetTreeCount=street.trees.length;}
 const oldApproach=approach.p.map(copy),oldBranch=branch.p.map(copy),oldDeadEnd=deadEnd.p.map(copy),road=createRenderedRoadSurface(layers),paving=createRenderedRoadSurface(layers,25,['sidewalk']);
 const roadY=(x:number,z:number)=>road.height(x,z,ground(x,z))??ground(x,z)+.025;
 const join=copy(main.p[0]),endIndex=oldApproach.findIndex(p=>dist(p,[283.97,0,654.89])<.03),end=copy(oldApproach[endIndex]),u=unit(main.p[0],main.p[1]),v=unit(end,oldApproach[endIndex-1]);
 const common=curve(join,[join[0]+u[0]*19,join[1],join[2]+u[1]*19],[end[0]-v[0]*15,end[1],end[2]-v[1]*15],end,2);
 common.forEach((p,i)=>p[1]=T.MathUtils.lerp(join[1],end[1],i/(common.length-1)));
 const newApproach=[...common,...oldApproach.slice(0,endIndex).reverse()];
 approach.p=newApproach.map(copy);approach.name=TAG;approach.width=11;approach.nodeSnapTolerance=.02;
 environment.roads.splice(environment.roads.indexOf(deadEnd),1);

 // The red transverse mark is before the former long toe. Land on the common
 // road, aligned with its outgoing tangent, rather than ending above the plaza.
 const toeIndex=Math.max(3,common.findIndex(p=>dist(p,join)>=8)),toe=copy(common[toeIndex]),out=unit(common[toeIndex+1],toe),fork=copy(branch.p[0]),startDirection=unit(branch.p[0],branch.p[1]);
 const span=dist(fork,toe),branchPoints=curve(fork,[fork[0]+startDirection[0]*13,fork[1],fork[2]+startDirection[1]*13],[toe[0]-out[0]*span*.34,toe[1],toe[2]-out[1]*span*.34],toe),bs=stations(branchPoints),length=bs.at(-1)!,ease=13,flat=8,gEnd=(toe[1]-common[toeIndex+1][1])/dist(toe,common[toeIndex+1]),grade=(toe[1]-fork[1]-ease*gEnd/2)/(length-flat-ease);
 branchPoints.forEach((p,i)=>{const s=Math.max(0,bs[i]-flat),remaining=length-bs[i];p[1]=s<ease?fork[1]+grade*s*s/(2*ease):remaining<ease?toe[1]-gEnd*remaining-(grade-gEnd)*remaining*remaining/(2*ease):fork[1]+grade*(s-ease/2);});
 branch.p=branchPoints;branch.length=length;branch.source={...branch.source,bocFrontShortened:true,smoothGrade:true,model_adjustment:'User marked BOC ramp: shorten former toe, continuous eased descent into the merged ground road.'};
 // The first fork uses a flat shared landing. Its existing plane should not
 // lift the new descent back above this shortened profile.
 delete branch.source.bocForkPlane;
 const extension=common.slice(0,toeIndex).reverse().map(copy),outbound=environment.roads.find(r=>dist(r.p.at(-1)!,join)<.03&&r!==approach),exit=[...extension,...(outbound?outbound.p.slice(0,-1).reverse().slice(0,3).map(copy):[])];
 const replaceRoute=(r:{name?:string;p:number[][]})=>{if(r.name!=='BOC curved flyover')return;const index=r.p.findIndex(p=>dist(p,fork)<.03&&Math.abs(p[1]-fork[1])<.03);if(index>=0)r.p=[...r.p.slice(0,index),...branchPoints.map(copy),...exit.map(copy)];};
 environment.roads.forEach(replaceRoute);activity.roads.forEach(replaceRoute);

 const newRing=corridor(common,5.5),newRegion=area(newRing);
 const oldWest=oldApproach.slice(endIndex),oldRing=corridor(oldWest,7.4),deadRing=corridor(oldDeadEnd,5.15);
 const pedestrianHeight=(x:number,z:number)=>{const old=paving.height(x,z,ground(x,z)),base=old!==undefined&&Math.abs(old-ground(x,z))<.6?old:roadY(x,z)+.14;let best=Infinity,y=base;for(let i=1;i<common.length;i++){const a=common[i-1],b=common[i],dx=b[0]-a[0],dz=b[2]-a[2],t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[2])*dz)/(dx*dx+dz*dz),0,1),distance=Math.hypot(x-a[0]-t*dx,z-a[2]-t*dz);if(distance<best){best=distance;y=T.MathUtils.lerp(a[1],b[1],t)+.14;}}return T.MathUtils.lerp(y,base,T.MathUtils.clamp((best-5.5)/4,0,1));};
 const relocated:Record<string,number>={trees:0,grates:0,poles:0};
 if(street)for(const kind of['trees','grates','poles'] as const)for(const p of street[kind])if(newRegion.contains(p[0],p[2])&&p[1]<ground(p[0],p[2])+1){
  const old:Point=[p[0],p[1],p[2]];let index=0;for(let i=1;i<common.length;i++)if(dist(old,common[i])<dist(old,common[index]))index=i;const normal=unit(common[Math.max(0,index-1)],common[Math.min(common.length-1,index+1)]),q=common[index];p[0]=q[0]-normal[1]*8.2;p[2]=q[2]+normal[0]*8.2;p[1]=pedestrianHeight(p[0],p[2]);relocated[kind]++;
  if(kind==='poles')for(const line of street.wireSpans)for(const end of line)if(dist(end,old)<2.2){end[0]+=p[0]-old[0];end[1]+=p[1]-old[1];end[2]+=p[2]-old[2];}
 }
 // Keep every unrelated carriageway, including the main Queensway lanes.
 // Clip the proposed pedestrian area by those road footprints first.
 const protectedRoads=environment.roads.filter(r=>r!==approach&&!/flyover/i.test(r.name||'')&&r.p.some(p=>p[0]>190&&p[0]<340&&p[2]>605&&p[2]<715));
 let plaza=triangles(oldRing,pedestrianHeight),deadPaving=triangles(deadRing,pedestrianHeight);
 const protectedRegions=protectedRoads.map(r=>area(corridor(r.p.map(copy),(r.width??11)/2+.28)));
 for(const region of [...protectedRegions,newRegion]){plaza=region.cut(plaza);deadPaving=region.cut(deadPaving);}
 const islandRing:Ring=[[243.1,615.7],[248,615.68],[252.3,618],[254.6,620.5],[249.6,619.1],[245.4,617.5]],island=planRegion(islandRing);
 const oldRegions=[area(oldRing),area(deadRing)];
 const bounds=[190,340,605,715];
 const cut=(p:Float32Array)=>{const touched:number[]=[],input:number[]=[];for(let i=0;i<p.length;i+=9){if(Math.max(p[i],p[i+3],p[i+6])<bounds[0]||Math.min(p[i],p[i+3],p[i+6])>bounds[1]||Math.max(p[i+2],p[i+5],p[i+8])<bounds[2]||Math.min(p[i+2],p[i+5],p[i+8])>bounds[3])continue;const x=(p[i]+p[i+3]+p[i+6])/3,z=(p[i+2]+p[i+5]+p[i+8])/3;if(Math.min(p[i+1],p[i+4],p[i+7])>ground(x,z)+2)continue;touched.push(i);for(let j=0;j<9;j++)input.push(p[i+j]);}if(!touched.length)return p;let tail=new Float32Array(input);
  // Cut each real polygon once. Cutting once for every triangulated paving
  // face would subdivide neighbouring road meshes into millions of slivers.
  for(const region of oldRegions){let removed=region.inside(tail);const retained:Float32Array[]=[];for(const keep of protectedRegions){retained.push(keep.inside(removed));removed=keep.cut(removed);}tail=joinArrays([region.cut(tail),...retained]);}
  tail=island.cut(newRegion.cut(tail));const out=new Float32Array(p.length-input.length+tail.length);let start=0,cursor=0;for(const i of touched){out.set(p.subarray(start,i),cursor);cursor+=i-start;start=i+9;}out.set(p.subarray(start),cursor);cursor+=p.length-start;out.set(tail,cursor);return out;};
 for(const layer of layers)if(['asphalt','sidewalk','curb','markings'].includes(layer.name))layer.p=cut(layer.p);
 for(let i=0;i<grass.length;i++)grass[i]=cut(grass[i]);terrain.p=cut(terrain.p);
 const append=(name:string,positions:Float32Array)=>{const layer=layers.find(l=>l.name===name)!;const joined=new Float32Array(layer.p.length+positions.length);joined.set(layer.p);joined.set(positions,layer.p.length);layer.p=joined;};
 append('asphalt',ribbon(common,5.5));append('asphalt',triangles(islandRing,(x,z)=>roadY(x,z)));
 append('sidewalk',plaza);append('sidewalk',deadPaving);
 const paint:number[]=[],kerb:number[]=[],side=offsets(common,5.5),inner=offsets(common,5.3);
 for(let i=1;i<common.length;i++){
  const a=side[i-1],b=side[i],A=inner[i-1],B=inner[i],y=common[i-1][1],Y=common[i][1];
  const q=[[a[0],y,a[1]],[b[0],Y,b[1]],[b[0],Y+.14,b[1]],[a[0],y+.14,a[1]]];for(const j of[0,1,2,0,2,3])kerb.push(...q[j]);
  // White kerb line belongs to the asphalt layer side, without a second island.
  const dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz),nx=-dz/d*.07,nz=dx/d*.07;
  const line=[[A[0]+nx,y+.018,A[1]+nz],[B[0]+nx,Y+.018,B[1]+nz],[B[0]-nx,Y+.018,B[1]-nz],[A[0]-nx,y+.018,A[1]-nz]];for(const j of[0,1,2,0,2,3])paint.push(...line[j]);
 }
 append('curb',new Float32Array(kerb));append('markings',new Float32Array(paint));
 return {oldApproach,oldBranch,oldDeadEnd,common,newApproach,branchPoints,bridgeToe:toe,removedBridgeLength:stations(oldBranch).at(-1)!-length,maxGrade:Math.abs(grade),plaza,deadPaving,newRing,islandRing,roadTag:TAG,relocated,removedTrees};
}
