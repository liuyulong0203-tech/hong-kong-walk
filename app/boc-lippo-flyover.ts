import type {Bridge,CentralDetailData} from './central-detail';
import type {Environment} from './city-model';
import type {ActivityData} from './city-life';
import type {Point} from './bridge-layout';

const distance=(a:number[],b:number[])=>Math.hypot(b[0]-a[0],b[2]-a[2]);
const copy=(p:number[]):Point=>[p[0],p[1],p[2]];
const unit=(a:number[],b:number[])=>{const d=distance(a,b);return[(b[0]-a[0])/d,(b[2]-a[2])/d];};
function stations(p:Point[]){const s=[0];for(let i=1;i<p.length;i++)s.push(s[i-1]+distance(p[i-1],p[i]));return s;}
function sampledCurve(controls:Point[],firstDirection?:number[],lastDirection?:number[]){
 const tangent=controls.map((p,i)=>i===0?firstDirection||unit(p,controls[1]):i===controls.length-1?lastDirection||unit(controls[i-1],p):unit(controls[i-1],controls[i+1]));
 const points:Point[]=[copy(controls[0])],knots=[0];
 for(let i=1;i<controls.length;i++){
  const a=controls[i-1],b=controls[i],d=distance(a,b),u=tangent[i-1],v=tangent[i],n=Math.ceil(d/.7),handle=d/3;
  for(let j=1;j<=n;j++){const t=j/n,q=1-t;points.push([q*q*q*a[0]+3*q*q*t*(a[0]+u[0]*handle)+3*q*t*t*(b[0]-v[0]*handle)+t*t*t*b[0],a[1]+(b[1]-a[1])*t,q*q*q*a[2]+3*q*q*t*(a[2]+u[1]*handle)+3*q*t*t*(b[2]-v[1]*handle)+t*t*t*b[2]]);}
  knots.push(points.length-1);
 }
 return {points,knots,stations:stations(points)};
}
function projectedHeight(p:Point,original:Point[]){let best=Infinity,height=p[1];for(let i=1;i<original.length;i++){const a=original[i-1],b=original[i],dx=b[0]-a[0],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[2]-a[2])*dz)/(dx*dx+dz*dz))),d=Math.hypot(p[0]-a[0]-t*dx,p[2]-a[2]-t*dz);if(d<best){best=d;height=a[1]+(b[1]-a[1])*t;}}return height;}

/** One geometric route drives the road mesh, navigation and vehicle contacts.
 * Retain the surveyed endpoints and widths; lift the short Lippo join rather
 * than lowering a deck into the street underneath it. */
export function configureBocLippoFlyover(data:CentralDetailData,environment:Environment,activity:ActivityData,_layers?:unknown[]){
 const find=(a:number[],b:number[])=>data.bridges.find(r=>r.kind==='flyover'&&distance(r.p[0],a)<.1&&distance(r.p.at(-1)!,b)<.1);
 const lower=find([427.715,0,565.904],[400.64,0,597.793]),join=find([400.64,0,597.793],[391.799,0,608.239]),upper=find([391.799,0,608.239],[328.254,0,674.766]),branch=find([328.254,0,674.766],[208.87,0,621.04]),trunk=find([485.181,0,547.761],[400.64,0,597.793]),continuation=find([328.254,0,674.766],[233.05,0,757.04]);
 if(!lower||!join||!upper||!branch||!trunk||lower.source.bocLippoRefined)return;
 const originalMain=[...lower.p.map(copy),copy(upper.p[0]),...upper.p.slice(1).map(copy)];
 // Keep the two incoming roads separate until their common merge. The old
 // straight approach cut through the underside of the adjacent trunk road.
 const approach:Point[]=[copy(lower.p[0]),[427.5,0,579],[417,0,590],copy(lower.p.at(-1)!)];
 const main=sampledCurve([...approach,copy(upper.p[0]),...upper.p.slice(1).map(copy)]),profileAxis=unit(lower.p[0],lower.p.at(-1)!),profileStation=(p:Point)=>(p[0]-originalMain[0][0])*profileAxis[0]+(p[2]-originalMain[0][2])*profileAxis[1],length=profileStation(main.points.at(-1)!),y0=originalMain[0][1],y1=originalMain.at(-1)![1];
 // The old 13.7 m connector rose 4 m after datum reconciliation, with flat
 // landing wedges at both ends. Distribute that rise over the approach and
 // ease the crest over 28 m. Elevated spans retain their former underside
 // clearance; the low embankment follows the new approach alignment.
 const toeGrade=(lower.p[1][1]-y0)/distance(lower.p[0],lower.p[1]),grade=.215,ease=10,crestStart=50,crestEnd=78;
 const riseBeforeEnd=(toeGrade+grade)*ease/2+grade*(crestStart-ease)+grade*(crestEnd-crestStart)/2;
 const finalGrade=(y1-y0-riseBeforeEnd)/(length-(crestStart+crestEnd)/2);
 const height=(s:number)=>s<ease?y0+toeGrade*s+(grade-toeGrade)*s*s/(2*ease):s<crestStart?y0+(toeGrade+grade)*ease/2+grade*(s-ease):s<crestEnd?y0+(toeGrade+grade)*ease/2+grade*(crestStart-ease)+grade*(s-crestStart)+(finalGrade-grade)*(s-crestStart)**2/(2*(crestEnd-crestStart)):y1-finalGrade*(length-s);
 main.points.forEach(p=>p[1]=height(profileStation(p)));
 const set=(b:Bridge,p:Point[])=>{b.p=p;b.length=stations(p).at(-1)!;b.source={...b.source,smoothGrade:true,bocLippoRefined:true,model_adjustment:'BOC/Lippo continuous curve, shared deck sections and eased vertical transition.'};};
 set(lower,main.points.slice(0,main.knots[3]+1));set(join,main.points.slice(main.knots[3],main.knots[4]+1));set(upper,main.points.slice(main.knots[4]));
 const originalTrunk=trunk.p.map(copy),trunkCurve=sampledCurve(originalTrunk,undefined,unit(join.p[0],join.p[1]));
 trunkCurve.points.forEach(p=>p[1]=projectedHeight(p,originalTrunk));set(trunk,trunkCurve.points);
 const merge=copy(join.p[0]),axis=profileAxis,plane={x:merge[0],z:merge[2],y:merge[1],dx:axis[0],dz:axis[1],grade,radius:10,blend:32};
 const adjusted=new Set<Point>();for(const b of[lower,join,upper,trunk]){
  b.source.bocMergePlane=plane;
  for(const p of b.p){if(adjusted.has(p as Point))continue;adjusted.add(p as Point);const w=bocLippoMergeWeight(p[0],p[2],plane),target=plane.y+plane.grade*((p[0]-plane.x)*plane.dx+(p[2]-plane.z)*plane.dz);p[1]+=w*(target-p[1]);}
 }
 // Remove collinear survey subdivision points before making a C1 plan curve.
 // The new branch leaves the fork tangent to the main road, then turns gently.
 const originalBranch=branch.p.map(copy),controls=[originalBranch[0]];
 for(let i=1;i<originalBranch.length-1;i++){const a=unit(originalBranch[i-1],originalBranch[i]),b=unit(originalBranch[i],originalBranch[i+1]);if(Math.abs(a[0]*b[1]-a[1]*b[0])>.003)controls.push(originalBranch[i]);}
 controls.push(originalBranch.at(-1)!);
 const branchCurve=sampledCurve(controls,unit(upper.p.at(-2)!,upper.p.at(-1)!));branchCurve.points.forEach(p=>p[1]=projectedHeight(p,originalBranch));set(branch,branchCurve.points);
 const fork=copy(upper.p.at(-1)!),forkPlane={x:fork[0],z:fork[2],y:fork[1],dx:1,dz:0,grade:0,radius:9,blend:19};
 const continuationCurve=continuation?sampledCurve(continuation.p.map(copy)):undefined;if(continuation&&continuationCurve)set(continuation,continuationCurve.points);
 // Match the downstream deck to the surveyed street datum over its final
 // sixteen metres, so wheels do not straddle the old 17 cm lip at the toe.
 if(continuation){const end=continuation.p.at(-1)!,ground=environment.roads.flatMap(r=>r.p).find(p=>distance(p,end)<.02&&Math.abs(p[1]-end[1])<.4);if(ground){const delta=ground[1]-end[1];for(const p of continuation.p){const t=Math.max(0,1-distance(p,end)/16);p[1]+=delta*t*t*(3-2*t);}}}
 const forkAdjusted=new Set<Point>();for(const b of[upper,branch,...(continuation?[continuation]:[])]){b.source.bocForkPlane=forkPlane;for(const p of b.p){if(forkAdjusted.has(p as Point))continue;forkAdjusted.add(p as Point);const w=bocLippoMergeWeight(p[0],p[2],forkPlane);p[1]+=w*(forkPlane.y-p[1]);}}
 const routes=[{name:'BOC curved flyover',width:5.8,p:[...main.points,...branchCurve.points.slice(1)]},{name:'Lippo continuous flyover',width:5.8,p:[...trunkCurve.points,...upper.p.slice(1).map(copy),...(continuation?.p.slice(1).map(copy)||[])]}];
 // The trunk joins the main route at the LOWER end of the short connector.
 routes[1].p.splice(trunkCurve.points.length,0,...join.p.slice(1).map(copy));
 // Sampled approaches meet only at their exact shared portal. A normal street
 // snap radius would join the parallel curves early and kink the offset lane.
 const groundRoads=environment.roads.slice();
 const groundPoint=(x:number,z:number)=>groundRoads.flatMap(r=>r.p).find(p=>Math.hypot(p[0]-x,p[2]-z)<.02);
 const linearSamples=(p:Point[])=>p.flatMap((a,i)=>{if(!i)return[copy(a)];const b=p[i-1],n=Math.ceil(distance(a,b)/.7);return Array.from({length:n},(_,j)=>b.map((v,k)=>v+(a[k]-v)*(j+1)/n) as Point);});
 const groundExit=(p:Point[])=>{const end=p.at(-1)!,direction=unit(p.at(-2)!,end);let best:Point[]|undefined,score=-Infinity;
  for(const r of groundRoads)for(let i=0;i<r.p.length;i++)if(distance(r.p[i],end)<.02&&Math.abs(r.p[i][1]-end[1])<.4)for(const sign of[-1,1]){const next=r.p[i+sign];if(!next)continue;const u=unit(end,next),dot=u[0]*direction[0]+u[1]*direction[1];if(dot<score)continue;const extension:Point[]=[copy(end)];for(let j=i+sign;j>=0&&j<r.p.length&&extension.length<4;j+=sign)extension.push(copy(r.p[j]));if(extension.length>1){score=dot;best=extension;}}
  return best?linearSamples(best).slice(1):[];
 };
 // Continue across the actual existing upstream flyover, not the road six
 // metres beneath it. At ground level, join surveyed street graph vertices.
 const upstream=[find([578.011,0,606.59],[535.464,0,575.801]),find([535.464,0,575.801],[525.518,0,569.753]),find([525.518,0,569.753],[485.181,0,547.761])];
 const mainStart=groundPoint(442.47,562.2),trunkStart=groundPoint(602.16,616.02);
 // The surveyed BOC toe ended at the kerb. Reconnect its first eight metres
 // to the existing street with a real tangent deck, preserving the merge grade.
 if(mainStart){const toe=lower.p[0],at=lower.p.findIndex(p=>distance(toe,p)>8),lead=sampledCurve([copy(mainStart),copy(lower.p[at])],unit([453.33,5.3,560.07],mainStart),unit(lower.p[at],lower.p[at+1])).points.slice(0,-1);set(lower,[...lead,...lower.p.slice(at).map(copy)]);main.points.splice(0,at,...lead);routes[0].p=[...main.points,...branchCurve.points.slice(1)];}
 const trunkLead=upstream.every(Boolean)?upstream.flatMap((b,i)=>i?b!.p.slice(1).map(copy):b!.p.map(copy)):[];
 const trunkPrefix=trunkStart&&trunkLead.length?sampledCurve([copy(trunkStart),trunkLead[0]],unit(trunkStart,[592.87,4.86,609.13]),unit(trunkLead[0],trunkLead[1])).points.slice(0,-1):[];
 if(upstream[0]&&trunkPrefix.length)set(upstream[0],[...trunkPrefix.map(copy),...upstream[0].p.map(copy)]);
 const trafficRoutes=routes.map((r,i)=>({...r,p:[...(i===0?[]:[...trunkPrefix,...linearSamples(trunkLead).slice(0,-1)]),...r.p,...groundExit(r.p)]}));
 for(const route of trafficRoutes){environment.roads.push({t:'Main Road',nodeSnapTolerance:.01,oneWay:true,...route});activity.roads.push({...route,p:route.p.map(copy),loop:false,busSafe:false});}
 return {main,branch:branchCurve,trunk:trunkCurve,routes,trafficRoutes,grade,finalGrade,originalMain,originalBranch};
}

export type BocMergePlane={x:number;z:number;y:number;dx:number;dz:number;grade:number;radius:number;blend:number};
export function bocLippoMergeWeight(x:number,z:number,p:BocMergePlane){const t=Math.max(0,Math.min(1,(p.blend-Math.hypot(x-p.x,z-p.z))/(p.blend-p.radius)));return t*t*(3-2*t);}
