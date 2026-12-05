import {junctionArmAxis,junctionPedestrianCanEnter,junctionPedestrianState,junctionSignalState,type JunctionAssetsData} from './junction-assets';
type P=[number,number,number];
type Line={p:number[][];width?:number;nodeSnapTolerance?:number;oneWay?:boolean};
type Node={id:number;p:P;edges:Edge[];snapTolerance:number};
type Edge={a:Node;b:Node;width:number;crossing?:number;length:number;forward:boolean;backward:boolean;p:P[];stations:number[]};
type Leg={edge:Edge;from:Node;to:Node};
export type Journey={p:P[];gates:{s:number;id:number;axis?:0|1;duration?:number}[];end:Leg;length:number};
type Footprint=(x:number,z:number,y:number,yaw:number,width:number,length:number)=>boolean;
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const lerp=(a:P,b:P,t:number):P=>a.map((v,i)=>v+(b[i]-v)*t) as P;
/** Connected street/sidewalk graphs. Plans are generated per actor, never shared loops. */
export function createCityRoaming(roads:Line[],walks:Line[],junctions:JunctionAssetsData,roadFootprint:Footprint,walkClear:(x:number,y:number,z:number)=>boolean){
 const counters={carPlans:0,walkPlans:0,turns:0,crossings:0,roadNodes:0,walkNodes:0};
 function graph(lines:Line[],walking:boolean){
  const nodes:Node[]=[],edges:Edge[]=[],cells=new Map<string,Node[]>(),edgeCells=new Map<string,Edge[]>(),seen=new Map<string,Edge>();
  const key=(x:number,z:number)=>Math.floor(x/4)+':'+Math.floor(z/4);
  function node(p:number[],tolerance=walking?1.1:.65){const cx=Math.floor(p[0]/4),cz=Math.floor(p[2]/4);let best:Node|undefined,d=tolerance;
   for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const n of cells.get(x+':'+z)||[]){const q=distance(n.p,p);if(q<Math.min(d,n.snapTolerance)&&Math.abs(n.p[1]-p[1])<.7){d=q;best=n;}}
   if(best){best.snapTolerance=Math.min(best.snapTolerance,tolerance);return best;}const n:Node={id:nodes.length,p:[...p] as P,edges:[],snapTolerance:tolerance};nodes.push(n);const k=key(p[0],p[2]),list=cells.get(k)||[];list.push(n);cells.set(k,list);return n;
  }
  function add(a:Node,b:Node,width:number,crossing?:number,oneWay=false){const length=distance(a.p,b.p);if(a===b||length<.2)return;const id=[a.id,b.id].sort((a,b)=>a-b).join(':');const old=seen.get(id);if(old){if(old.a===a){old.forward=true;old.backward ||= !oneWay;}else{old.backward=true;old.forward ||= !oneWay;}return;}const e:Edge={a,b,width,crossing,length,forward:true,backward:!oneWay,p:[a.p,b.p],stations:[0,length]};seen.set(id,e);edges.push(e);a.edges.push(e);b.edges.push(e);for(let x=Math.floor(Math.min(a.p[0],b.p[0])/50);x<=Math.floor(Math.max(a.p[0],b.p[0])/50);x++)for(let z=Math.floor(Math.min(a.p[2],b.p[2])/50);z<=Math.floor(Math.max(a.p[2],b.p[2])/50);z++){const k=x+':'+z,list=edgeCells.get(k)||[];list.push(e);edgeCells.set(k,list);}}
  for(const l of lines){let previous:Node|undefined;for(const p of l.p){const current=node(p,l.nodeSnapTolerance);if(previous)add(previous,current,l.width||8,undefined,!walking&&l.oneWay);previous=current;}}
  if(!walking){
   // Keep surveyed curves as curves, but expose choices only at real junctions.
   // Treating each 0.7 m mesh sample as a street corner leaves no room to merge.
   const precise=(e:Edge)=>e.a.snapTolerance<=.01&&e.b.snapTolerance<=.01;
   const toward=(e:Edge,n:Node)=>e.b===n?e.forward:e.backward;
   const through=(n:Node)=>{
    if(n.edges.length!==2||n.edges[0].width!==n.edges[1].width)return false;
    const [a,b]=n.edges,bidirectional=a.forward&&a.backward&&b.forward&&b.backward;
    if(!bidirectional&&!(toward(a,n)!==toward(b,n)&&n.edges.every(e=>e.forward!==e.backward)))return false;
    const other=(e:Edge)=>e.a===n?e.b:e.a,pa=other(a).p,pb=other(b).p;
    const cosine=((pa[0]-n.p[0])*(pb[0]-n.p[0])+(pa[2]-n.p[2])*(pb[2]-n.p[2]))/(a.length*b.length);
    // Retain long authored waypoints as potential turning areas. Collapsing
    // them can carry a clear street across a later obstruction and erase the
    // last usable way back. Dense survey samples still become one smooth edge.
    return n.edges.every(precise)||cosine<-.985&&n.edges.some(e=>e.length<Math.max(24,e.width*2));
   };
   const used=new Set<Edge>(),joined:Edge[]=[];
   function trace(start:Node,first:Edge){let from=start,edge=first,forward=true,backward=true;const p:P[]=[start.p];let end=start;
    while(!used.has(edge)){used.add(edge);const same=edge.a===from;forward&&=same?edge.forward:edge.backward;backward&&=same?edge.backward:edge.forward;end=same?edge.b:edge.a;p.push(end.p);if(!through(end))break;const next=end.edges.find(e=>e!==edge)!;from=end;edge=next;}
    const stations=[0];for(let i=1;i<p.length;i++)stations.push(stations[i-1]+distance(p[i-1],p[i]));joined.push({a:start,b:end,width:first.width,length:stations.at(-1)!,p,stations,forward,backward});
   }
   for(const n of nodes)if(!through(n))for(const e of n.edges)if(!used.has(e))trace(n,e);
   for(const e of edges)if(!used.has(e))trace(e.a,e);
   edges.splice(0,edges.length,...joined);edgeCells.clear();for(const n of nodes)n.edges=[];
   for(const e of edges){e.a.edges.push(e);e.b.edges.push(e);for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i];for(let x=Math.floor(Math.min(a[0],b[0])/50);x<=Math.floor(Math.max(a[0],b[0])/50);x++)for(let z=Math.floor(Math.min(a[2],b[2])/50);z<=Math.floor(Math.max(a[2],b[2])/50);z++){const k=x+':'+z,list=edgeCells.get(k)||[];if(!list.includes(e))list.push(e);edgeCells.set(k,list);}}}
  }
  function nearby(p:number[],radius=100){const found=new Set<Edge>(),cx=Math.floor(p[0]/50),cz=Math.floor(p[2]/50),n=Math.ceil(radius/50);for(let x=cx-n;x<=cx+n;x++)for(let z=cz-n;z<=cz+n;z++)for(const e of edgeCells.get(x+':'+z)||[])found.add(e);return [...found];}
  if(walking){
   // Add the actual modeled zebra endpoints, joining both sidewalks at equal height.
   for(const j of junctions.junctions)for(const arm of j.arms){if(arm.crossing===false)continue;const [ux,uz]=arm.out,len=Math.hypot(ux,uz)||1,ends=[-1,1].map(side=>[arm.point[0]-uz/len*side*(arm.width/2+1),arm.point[1]+.15,arm.point[2]+ux/len*side*(arm.width/2+1)] as P),attached:Node[]=[];
    for(const end of ends){let best:{e:Edge;p:P;t:number}|undefined,score=13;for(const e of nearby(end,20)){if(e.crossing!==undefined)continue;const dx=e.b.p[0]-e.a.p[0],dz=e.b.p[2]-e.a.p[2],t=Math.max(0,Math.min(1,((end[0]-e.a.p[0])*dx+(end[2]-e.a.p[2])*dz)/(dx*dx+dz*dz))),p=lerp(e.a.p,e.b.p,t),d=distance(end,p);if(d<score&&Math.abs(p[1]-end[1])<1){let clear=true;for(let q=0;q<=1;q+=.2){const v=lerp(end,p,q);if(!walkClear(v[0],v[1],v[2])){clear=false;break;}}if(clear){best={e,p,t};score=d;}}}if(!best)continue;const join=node(best.p),tip=node(end);add(best.e.a,join,2);add(join,best.e.b,2);add(join,tip,2);attached.push(tip);}
    if(attached.length===2){add(attached[0],attached[1],2,j.signal?j.id:undefined);counters.crossings++;}
   }
   counters.walkNodes=nodes.length;
  }else counters.roadNodes=nodes.length;
  return{nodes,edges,nearby};
 }
 const roadGraph=graph(roads,false),walkGraph=graph(walks,true);
 const gates=junctions.junctions.filter(j=>j.signal).flatMap(j=>j.arms.map(arm=>({id:j.id,axis:junctionArmAxis(j,arm),p:arm.point,out:arm.out,width:arm.width})));
 const gateCells=new Map<string,typeof gates>();for(const gate of gates){const key=Math.floor(gate.p[0]/80)+':'+Math.floor(gate.p[2]/80),list=gateCells.get(key)||[];list.push(gate);gateCells.set(key,list);}
 function nearbyGates(p:P){const result:typeof gates=[],cx=Math.floor(p[0]/80),cz=Math.floor(p[2]/80);for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)result.push(...gateCells.get(x+':'+z)||[]);return result;}
 const validity=new Map<string,boolean>(),exitValidity=new Map<string,boolean>();
 function lane(leg:Leg,t:number,walking:boolean):P{const e=leg.edge,same=leg.from===e.a,s=Math.max(0,Math.min(1,same?t:1-t))*e.length;let lo=0,hi=e.p.length-1;while(hi-lo>1){const mid=(lo+hi)>>1;if(e.stations[mid]<=s)lo=mid;else hi=mid;}const u=(s-e.stations[lo])/(e.stations[hi]-e.stations[lo]||1),p=lerp(e.p[lo],e.p[hi],u);
  if(!walking){const tangent=(i:number)=>{const a=e.p[Math.max(0,i-1)],b=e.p[Math.min(e.p.length-1,i+1)],d=distance(a,b)||1;return[(b[0]-a[0])/d,(b[2]-a[2])/d];},a=tangent(lo),b=tangent(hi),dx=a[0]*(1-u)+b[0]*u,dz=a[1]*(1-u)+b[1]*u,len=Math.hypot(dx,dz)||1,offset=e.forward!==e.backward?.5:Math.min(3.1,Math.max(.85,e.width*.25)),sign=same?1:-1;p[0]+=sign*dz/len*offset;p[2]-=sign*dx/len*offset;}return p;
 }
 function nearest(leg:Leg,position:number[],walking:boolean){const e=leg.edge;let best=Infinity,station=0;for(let i=1;i<e.p.length;i++){const a=e.p[i-1],b=e.p[i],dx=b[0]-a[0],dz=b[2]-a[2],u=Math.max(0,Math.min(1,((position[0]-a[0])*dx+(position[2]-a[2])*dz)/(dx*dx+dz*dz))),d=Math.hypot(position[0]-a[0]-dx*u,position[2]-a[2]-dz*u);if(d<best){best=d;station=e.stations[i-1]+(e.stations[i]-e.stations[i-1])*u;}}return Math.max(.001,Math.min(1-cut(leg,walking)/e.length-.001,leg.from===e.a?station/e.length:1-station/e.length));}
 function section(leg:Leg,from:number,to:number,walking:boolean){const steps=Math.max(1,Math.ceil((to-from)*leg.edge.length/1.2)),p:P[]=[];for(let i=0;i<=steps;i++)p.push(lane(leg,from+(to-from)*i/steps,walking));return p;}
 function valid(points:P[],walking:boolean,width:number,length:number){
  // Exact coordinates and footprint: reuse static pavement/road checks across actors.
  // Building edits invalidate this cache through the world transform callback.
  const key=[walking?1:0,width,length,...points.flat()].join(',');const cached=validity.get(key);if(cached!==undefined)return cached;
  const result=check(points,walking,width,length);if(validity.size>=16384)validity.delete(validity.keys().next().value!);validity.set(key,result);return result;
 }
 function check(points:P[],walking:boolean,width:number,length:number){
  // A set of individually clear poses is not a drivable turn when the lane
  // reverses within a sub-metre survey edge. Check the actual swept heading.
  if(!walking)for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],ux=b[0]-a[0],uz=b[2]-a[2],vx=c[0]-b[0],vz=c[2]-b[2],d0=Math.hypot(ux,uz),d1=Math.hypot(vx,vz);if(d0<.02||d1<.02)continue;const angle=Math.abs(Math.atan2(ux*vz-uz*vx,ux*vx+uz*vz));if(angle>(d0+d1)/(2*Math.max(2.8,length*.65)))return false;}
  for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],d=distance(a,b),yaw=Math.atan2(b[0]-a[0],b[2]-a[2]),steps=Math.max(1,Math.ceil(d/(walking?1.2:.45)));if(d<.02)continue;for(let n=0;n<=steps;n++){const p=lerp(a,b,n/steps);if(walking){if(!walkClear(p[0],p[1],p[2]))return false;}else if(!roadFootprint(p[0],p[2],p[1],yaw,width,length))return false;}}return true;}
 const allowed=(leg:Leg)=>leg.edge.a===leg.from?leg.edge.forward:leg.edge.backward;
 const cut=(l:Leg,walking:boolean)=>Math.min(l.edge.length*.43,walking?.8:Math.max(5,l.edge.width*.7));
 // A legal U-turn on a sufficiently wide two-way street follows a circle.
 // A quadratic through the node collapses its radius and reverses on the spot.
 function turnCurve(leg:Leg,next:Leg,start:P,target:P,walking:boolean,width:number,length:number):P[]{
  if(!walking&&leg.edge===next.edge&&leg.edge.forward&&leg.edge.backward){
   const center=lerp(start,target,.5),half=distance(start,target)/2,radius=Math.max(half,3.2,length*.65+.15),extra=radius-half;
   if(radius+width/2+.35<=leg.edge.width/2){
    const near=lane(leg,Math.max(0,1-(cut(leg,false)+1)/leg.edge.length),false),d=distance(start,near),vx=(start[0]-near[0])/d,vz=(start[2]-near[2])/d,ox=(start[0]-center[0])/half,oz=(start[2]-center[2])/half,lead=extra>.001?Math.max(4.5,Math.sqrt(6*extra*radius)*1.2):0,sign=(-oz*vx+ox*vz)>=0?1:-1,angle=Math.atan2(oz,ox),p:P[]=[start];
    const n=Math.max(12,Math.ceil(lead/.4));for(let i=1;i<=n&&lead;i++){const t=i/n,w=t*t*(3-2*t);p.push([start[0]+vx*lead*t+ox*extra*w,start[1],start[2]+vz*lead*t+oz*extra*w]);}
    const arc=Math.max(16,Math.ceil(Math.PI*radius/.4));for(let i=1;i<=arc;i++){const t=i/arc,a=angle+sign*Math.PI*t;p.push([center[0]+vx*lead+radius*Math.cos(a),start[1]+(target[1]-start[1])*t,center[2]+vz*lead+radius*Math.sin(a)]);}
    for(let i=1;i<=n&&lead;i++){const t=i/n,w=t*t*(3-2*t);p.push([target[0]+vx*lead*(1-t)-ox*extra*(1-w),target[1],target[2]+vz*lead*(1-t)-oz*extra*(1-w)]);}return p;
   }
  }
  if(walking)return[start,target];
  const middle=lerp(lane(leg,1,false),lane(next,0,false),.5),p:P[]=[start];for(let i=1;i<=10;i++){const t=i/10;p.push([(1-t)**2*start[0]+2*t*(1-t)*middle[0]+t*t*target[0],start[1]+(target[1]-start[1])*t,(1-t)**2*start[2]+2*t*(1-t)*middle[2]+t*t*target[2]]);}return p;
 }
 const roadEdgeIds=new Map(roadGraph.edges.map((edge,id)=>[edge,id]));
 // A finite lookahead cannot establish that a street keeps moving: a dead end
 // can lie just beyond it. Search validated directed transitions until finding
 // a cycle (including a legal U-turn), caching both reachable and dead branches.
 // An explicit stack also handles long survey corridors without recursion limits.
 function hasExit(leg:Leg,width:number,length:number){
  const key=(l:Leg)=>roadEdgeIds.get(l.edge)+':'+l.from.id+':'+width+':'+length;
  const cached=exitValidity.get(key(leg));if(cached!==undefined)return cached;
  const frame=(l:Leg)=>({leg:l,key:key(l),choices:l.to.edges.map(edge=>({edge,from:l.to,to:edge.a===l.to?edge.b:edge.a})).filter(allowed),index:0});
  const stack=[frame(leg)],active=new Set([key(leg)]);
  while(stack.length){const current=stack[stack.length-1];
   if(current.index===current.choices.length){exitValidity.set(current.key,false);active.delete(current.key);stack.pop();continue;}
   const c=current.choices[current.index++],nextKey=key(c);if(exitValidity.get(nextKey)===false)continue;
   const l=current.leg,end=lane(l,1-cut(l,false)/l.edge.length,false),before=lane(l,Math.max(0,1-(cut(l,false)+1.2)/l.edge.length),false),target=lane(c,cut(c,false)/c.edge.length,false);
   const curve:P[]=[before,...turnCurve(l,c,end,target,false,width,length)],run=section(c,cut(c,false)/c.edge.length,1-cut(c,false)/c.edge.length,false);
   // Cache the shared straight/curved road section independently of its entry
   // turn. Keep the first onward point in the turn check so its join angle and
   // swept footprint receive the same validation as the combined path.
   if(!valid([...curve,...run.slice(1,2)],false,width,length)||!valid(run,false,width,length))continue;
   if(active.has(nextKey)||exitValidity.get(nextKey)===true){for(const entry of stack)exitValidity.set(entry.key,true);return true;}
   active.add(nextKey);stack.push(frame(c));
  }return false;
 }
 function plan(position:number[],yaw:number,width:number,length:number,random:()=>number,walking=false,continuation?:Journey):Journey|undefined{
  const network=walking?walkGraph:roadGraph;let leg:Leg|undefined,start:P|undefined,startT=0;
  if(continuation){leg=continuation.end;start=continuation.p[continuation.p.length-1];startT=nearest(leg,start,walking);}
  else {const candidates=network.nearby(position,120).flatMap(edge=>[{edge,from:edge.a,to:edge.b},{edge,from:edge.b,to:edge.a}]).filter(allowed);let score=Infinity;
   for(const c of candidates){const t=nearest(c,position,walking),p=lane(c,t,walking),a=lane(c,Math.max(0,t-.1/c.edge.length),walking),b=lane(c,Math.min(1,t+.1/c.edge.length),walking),h=Math.abs(p[1]-position[1]),cost=distance(p,position)+h*5+(1-Math.cos(Math.atan2(b[0]-a[0],b[2]-a[2])-yaw))*3;if(cost>=score||h>4)continue;const end=lane(c,Math.min(1,t+2/c.edge.length),walking);if(!valid([p,end],walking,width,length)||!walking&&!hasExit(c,width,length))continue;score=cost;leg=c;start=p;startT=t;}
  }
  if(!leg||!start)return;const p:P[]=[start],result:Journey={p,gates:[],end:leg,length:0};let turns=0;
  const append=(v:P)=>{const d=distance(p[p.length-1],v);if(d>.03){result.length+=d;p.push(v);}};
  const ends=new Set<string>();
  for(let step=0;step<250&&result.length<(walking?85:260);step++){
   const endT=1-cut(leg,walking)/leg.edge.length,run=section(leg,startT,endT,walking),end=run.at(-1)!;if(!valid(run,walking,width,length))break;
   if(walking&&leg.edge.crossing!==undefined&&!ends.has('p'+leg.from.id+'_'+leg.to.id)){result.gates.push({s:result.length,id:leg.edge.crossing,duration:leg.edge.length/.9});ends.add('p'+leg.from.id+'_'+leg.to.id);}
   for(const v of run.slice(1))append(v);const choices=leg.to.edges.map(edge=>({edge,from:leg!.to,to:edge.a===leg!.to?edge.b:edge.a})).filter(allowed);
   // Choose among all valid outgoing roads, preferring a new street to a U-turn.
   const shuffled=choices.map(c=>({c,w:random()+(c.edge===leg!.edge?3:0)})).sort((a,b)=>a.w-b.w);let chosen:Leg|undefined;
   for(const {c}of shuffled){const target=lane(c,cut(c,walking)/c.edge.length,walking),curve=turnCurve(leg,c,end,target,walking,width,length);
    const onward=section(c,cut(c,walking)/c.edge.length,1-cut(c,walking)/c.edge.length,walking);const approach=p.length>1?[p[p.length-2],...curve,...onward.slice(1,2)]:[...curve,...onward.slice(1,2)];if(!valid(approach,walking,width,length)||!valid(onward,walking,width,length)||!walking&&!hasExit(c,width,length))continue;for(const v of curve.slice(1))append(v);chosen=c;if(choices.length>2)turns++;break;
   }if(!chosen){if(!walking)return;break;}leg=chosen;startT=cut(leg,walking)/leg.edge.length;result.end=leg;
  }
  if(result.length<(continuation?.3:walking?3:12))return;
  if(!walking){
   let station=0;
   for(let i=1;i<p.length;i++){
    const a=p[i-1],b=p[i],d=distance(a,b);
    for(const gate of nearbyGates(a)){
     if(Math.abs(a[1]-gate.p[1])>1.5)continue;
     const stop=length/2+2,da=(a[0]-gate.p[0])*gate.out[0]+(a[2]-gate.p[2])*gate.out[1]-stop,db=(b[0]-gate.p[0])*gate.out[0]+(b[2]-gate.p[2])*gate.out[1]-stop;
     if(da>=0&&db<0){const q=lerp(a,b,da/(da-db)),lateral=Math.abs((q[0]-gate.p[0])*gate.out[1]-(q[2]-gate.p[2])*gate.out[0]);if(lateral<gate.width/2+1)result.gates.push({s:station+d*da/(da-db),id:gate.id,axis:gate.axis});}
    }
    station+=d;
   }
   // A journey can revisit a junction, including through another approach.
   // Merge only coincident detections of one passage; keep the earliest line.
   const visits=new Map<string,number>();result.gates.sort((a,b)=>a.s-b.s);
   result.gates=result.gates.filter(gate=>{const key=gate.id+':'+gate.axis,last=visits.get(key);if(last!==undefined&&gate.s-last<.5)return false;visits.set(key,gate.s);return true;});
  }
  counters[walking?'walkPlans':'carPlans']++;counters.turns+=turns;return result;
 }
 return {plan,invalidate(){validity.clear();exitValidity.clear();},stats:()=>({...counters}),stopDistance(journey:Journey,s:number,time:number,walking:boolean){let result=Infinity;for(const gate of journey.gates){const d=gate.s-s;if(d<-.25)continue;const green=walking?junctionPedestrianCanEnter(time,gate.id,gate.duration||8):junctionSignalState(time,gate.id,gate.axis||0)==='green';if(!green)result=Math.min(result,Math.max(0,d));}return result;}};
}
