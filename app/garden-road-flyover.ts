import {triangleHeight,type Point} from './bridge-layout';
import type {CentralDetailData} from './central-detail';
import type {Environment} from './city-model';
import type {ActivityData} from './city-life';

type Layer={name:string;p?:Float32Array|number[]};
const TAG='Garden Road extended flyover';
const distance=(a:number[],b:number[])=>Math.hypot(b[0]-a[0],b[2]-a[2]);
const lerp=(a:number[],b:number[],t:number):Point=>a.map((v,i)=>v+(b[i]-v)*t) as Point;

/** The user-marked vehicle ramp beside the white pedestrian bridge. Preserve
 * the neighbouring BOC ramps and the ground-level street below this deck. */
export function configureGardenRoadFlyover(data:CentralDetailData,environment:Environment,activity:ActivityData,layers:Layer[]){
 const bridge=data.bridges.find(b=>b.kind==='flyover'&&(b.source.gardenRoadExtended||distance(b.p[0],[197.85,0,642.877])<.1&&distance(b.p.at(-1)!,[291.785,0,624.183])<.1));
 if(!bridge||bridge.source.gardenRoadExtended)return;
 const original=bridge.p.map(p=>[...p] as Point),approach=environment.roads.find(r=>r.name==='GARDEN ROAD'&&r.p.some(p=>distance(p,[155.72,0,679.87])<.1));
 if(!approach)return;
 const startIndex=approach.p.findIndex(p=>distance(p,[155.72,0,679.87])<.1),controls=[...approach.p.slice(0,startIndex+1).reverse().map(p=>[...p] as Point),...original];
 // At the upper turn, the white footbridge cuts diagonally inside the road
 // curve. Allow room for its full width, roof edge and both sets of rails.
 const footbridge=data.bridges.find(b=>b.kind==='footbridge'&&b.p.some(p=>distance(p,[224.373,0,611.538])<.1));
 if(footbridge)for(let i=startIndex+2;i<controls.length-1;i++){
  const p=controls[i];let nearest:Point|undefined,best=Infinity;
  for(let j=1;j<footbridge.p.length;j++){const a=footbridge.p[j-1],b=footbridge.p[j],dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz))),q=lerp(a,b,t),d=distance(p,q);if(d<best){best=d;nearest=q;}}
  if(nearest&&best<6.5){p[0]+=(p[0]-nearest[0])*(6.5-best)/best;p[2]+=(p[2]-nearest[2])*(6.5-best)/best;}
 }
 // Read the visible asphalt triangles at the toe, rather than the lower DEM.
 const asphalt:Point[][]=[];
 for(const layer of layers)if(layer.name==='asphalt'&&layer.p){const p=layer.p;for(let i=0;i+8<p.length;i+=9){if(Math.max(p[i],p[i+3],p[i+6])<151||Math.min(p[i],p[i+3],p[i+6])>163||Math.max(p[i+2],p[i+5],p[i+8])<672||Math.min(p[i+2],p[i+5],p[i+8])>685)continue;asphalt.push([[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]]);}}
 const visible=(x:number,z:number,fallback:number)=>{let h=-Infinity;for(const t of asphalt){const y=triangleHeight(x,z,t[0],t[1],t[2]);if(y!==undefined)h=Math.max(h,y);}return Number.isFinite(h)?h:fallback;};
 const toe=controls[0],ahead=lerp(toe,controls[1],3/distance(toe,controls[1])),groundY=visible(toe[0],toe[2],toe[1]),y0=groundY+.008,g0=(visible(ahead[0],ahead[2],ahead[1])-groundY)/3;
 // Quadratic tangent fillets retain the surveyed alignment, eliminating the
 // original abrupt bends. Sampling is capped at 1 m and shares the deck mesh.
 const points:Point[]=[[...toe]],append=(p:Point)=>{if(distance(points.at(-1)!,p)>.0001)points.push(p);};
 const line=(end:Point)=>{const begin=points.at(-1)!,n=Math.ceil(distance(begin,end));for(let i=1;i<=n;i++)append(lerp(begin,end,i/n));};
 for(let i=1;i<controls.length-1;i++){
  const a=controls[i-1],b=controls[i],c=controls[i+1],trim=Math.min(12,distance(a,b)*.43,distance(b,c)*.43),begin=lerp(b,a,trim/distance(a,b)),end=lerp(b,c,trim/distance(b,c));line(begin);
  const n=Math.max(2,Math.ceil(trim*2));for(let k=1;k<=n;k++){const t=k/n;append(b.map((_,j)=>(1-t)**2*begin[j]+2*t*(1-t)*b[j]+t*t*end[j]) as Point);}
 }
 line(controls.at(-1)!);
 const stations=[0];for(let i=1;i<points.length;i++)stations.push(stations[i-1]+distance(points[i-1],points[i]));
 let crest=0;for(let i=1;i<points.length;i++)if(distance(points[i],original[1])<distance(points[crest],original[1]))crest=i;
 const length=stations[crest],ease=18,y1=original[1][1],g1=(original[2][1]-y1)/distance(original[1],original[2]),grade=(y1-y0-ease*(g0+g1)/2)/(length-ease);
 function height(s:number){if(s<ease)return y0+g0*s+(grade-g0)*s*s/(2*ease);if(s<=length-ease)return y0+(g0+grade)*ease/2+grade*(s-ease);const d=length-s;return y1-g1*d-(grade-g1)*d*d/(2*ease);}
 function upperHeight(p:Point){let best=Infinity,y=y1;for(let i=2;i<original.length;i++){const a=original[i-1],b=original[i],dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz))),q=lerp(a,b,t),d=distance(p,q);if(d<best){best=d;y=q[1];}}return y;}
 points.forEach((p,i)=>{p[1]=i<=crest?height(stations[i]):upperHeight(p);});
 bridge.p=points;bridge.length=stations.at(-1)!;bridge.source={...bridge.source,smoothGrade:true,gardenRoadExtended:true,model_adjustment:'User-marked Garden Road ramp: extended toe, 18m vertical transitions and tangent bends.'};
 // The same vertices feed the driving/navigation graph and seeded traffic.
 // Continue across the existing east descent to its real ground-road node.
 const descent=data.bridges.find(b=>b.kind==='flyover'&&distance(b.p[0],original.at(-1)!)<.1&&distance(b.p.at(-1)!,[329.359,0,639.028])<.1),route=points.map(p=>[...p]);
 if(descent){
  const ground=environment.roads.find(r=>r.p.some(p=>distance(p,[339.68,0,646.97])<.1)),joinIndex=ground?.p.findIndex(p=>distance(p,[339.68,0,646.97])<.1)??-1;
  if(ground&&joinIndex>0){
   // The old two-point descent flattened its first four metres at a portal,
   // then ended with a 54-degree turn in less than two metres. Continue the
   // real deck to the next ground-road node with matching entrance/exit tangents.
   const start=points.at(-1)!,previous=points.at(-2)!,end=ground.p[joinIndex] as Point,next=ground.p[joinIndex-1],span=distance(start,end),entry=distance(previous,start),exit=distance(end,next),arm=span/3;
   const c1=lerp(start,previous,-arm/entry),c2=lerp(end,next,-arm/exit),n=Math.ceil(span/.6),down:Point[]=[],ds=[0];
   for(let i=0;i<=n;i++){const t=i/n,u=1-t,p=start.map((v,j)=>u*u*u*v+3*u*u*t*c1[j]+3*u*t*t*c2[j]+t*t*t*end[j]) as Point;down.push(p);if(i)ds.push(ds[i-1]+distance(down[i-1],p));}
   const total=ds.at(-1)!,gStart=(start[1]-previous[1])/entry,gEnd=(next[1]-end[1])/exit;
   down.forEach((p,i)=>{const t=ds[i]/total;p[1]=(2*t**3-3*t*t+1)*start[1]+(t**3-2*t*t+t)*total*gStart+(-2*t**3+3*t*t)*end[1]+(t**3-t*t)*total*gEnd;});
   descent.p=down;descent.length=total;descent.source={...descent.source,smoothGrade:true,gardenRoadExtended:true,model_adjustment:'Garden Road descent: continuous deck, tangent toe and eased vertical profile into the ground road.'};
  }
  route.push(...descent.p.slice(1).map(p=>[...p]));
 }
 environment.roads.push({t:'Main Road',name:TAG,width:bridge.width,nodeSnapTolerance:.01,oneWay:bridge.source.oneway===1,p:route});
 activity.roads.push({name:TAG,width:bridge.width,p:route.map(p=>[...p]),loop:false,busSafe:false});
 return {toe:[...points[0]],crest:[...points[crest]],rampLength:length,totalLength:bridge.length,verticalTransition:ease,maxGrade:grade,toeGrade:g0,crestGrade:g1,stations,points,route};
}
