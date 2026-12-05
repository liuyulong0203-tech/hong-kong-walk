import {bodiesOverlap,type StreetBody} from './walk-collision';

export type TrafficAgent={id:number;body:()=>StreetBody;at:(distance:number)=>StreetBody;parked:()=>boolean;intent?:()=>number;predictionRevision?:()=>number;maxDisplacement?:(distance:number)=>number};
type Claim={owner:number;seen:number;committed:boolean};
const separation=.38;
const distance=(a:StreetBody,b:StreetBody)=>Math.hypot(a.x-b.x,a.z-b.z);

/** Route followers brake before contact. A persistent pairwise claim serializes
 * crossing / merging paths in arrival order; it never grants permission to enter an occupied body. */
export function createTrafficFlow(){
 const cells=new Map<number,Map<number,TrafficAgent[]>>(),claims=new Map<string,Claim>(),reachable=new Map<number,number>();
 const predictions=new Map<number,{frame:number;operation:number;body:StreetBody;revision:number|undefined;points:Map<number,StreetBody>}>();
 let frame=0,operation=0;const priority=new Map<number,number>(),members=new Map<number,number[]>(),tickets=new Map<number,{at:number;seen:number}>(),committedGroups=new Set<number>();
 function begin(agents:TrafficAgent[]){
  frame++;operation++;cells.clear();priority.clear();members.clear();committedGroups.clear();reachable.clear();
  for(const a of agents){priority.set(a.id,a.id);const p=a.body(),x=Math.floor(p.x/20),z=Math.floor(p.z/20),row=cells.get(x)??new Map<number,TrafficAgent[]>(),list=row.get(z)||[];list.push(a);row.set(z,list);cells.set(x,row);}
  for(const id of predictions.keys())if(!priority.has(id))predictions.delete(id);
  // Queued cars inherit a common approach priority. A low-ID follower must
  // never reserve a crossing against the car waiting for its own leader.
  const parent=new Map(agents.map(a=>[a.id,a.id]));
  const find=(id:number):number=>{const p=parent.get(id)!;if(p===id)return id;const root=find(p);parent.set(id,root);return root;};
  for(const a of agents){if(a.parked())continue;const p=a.body(),cx=Math.floor(p.x/20),cz=Math.floor(p.z/20);
   for(let x=cx-2;x<=cx+2;x++){const row=cells.get(x);if(!row)continue;for(let z=cz-2;z<=cz+2;z++)for(const b of row.get(z)||[]){
    if(b.id<=a.id||b.parked())continue;const q=b.body(),dx=q.x-p.x,dz=q.z-p.z;if(Math.hypot(dx,dz)>=35)continue;
    if(Math.abs(p.y-q.y)>4||Math.cos(p.yaw-q.yaw)<.92||Math.abs(dx*Math.cos(p.yaw)-dz*Math.sin(p.yaw))>(p.width+q.width)*.55)continue;
    const ar=find(a.id),br=find(b.id);parent.set(Math.max(ar,br),Math.min(ar,br));
  }}}
  for(const a of agents){const group=find(a.id);priority.set(a.id,group);const list=members.get(group)||[];list.push(a.id);members.set(group,list);}
  for(const [id,ticket]of tickets)if(frame-ticket.seen>3)tickets.delete(id);
  for(const [key,value] of claims)if(frame-value.seen>3)claims.delete(key);
  // If a turning leader is already in the conflict zone, every queued car
  // must respect that clearance priority. Otherwise an older opposing follower
  // can reserve against it while that follower's own leader is yielding to it.
  for(const claim of claims.values())if(claim.committed)committedGroups.add(priority.get(claim.owner)??claim.owner);
 }
 /** Route topology is fixed between begin calls. Reuse only identical distance
  * queries at the same pose/station; cars moving earlier in this tick invalidate
  * their old predictions before a following car examines them. No quantization. */
 function predicted(a:TrafficAgent,d:number){
  let entry=predictions.get(a.id);
  // Accessors are pure during one allowance/sweep. Validate once per operation,
  // instead of allocating another body for every sub-metre distance sample.
  if(!entry||entry.operation!==operation){const body=a.body(),revision=a.predictionRevision?.();
   if(!entry){entry={frame,operation,body:{...body},revision,points:new Map()};predictions.set(a.id,entry);}
   else{const old=entry.body;if(entry.frame!==frame||entry.revision!==revision||old.x!==body.x||old.y!==body.y||old.z!==body.z||old.yaw!==body.yaw||old.width!==body.width||old.length!==body.length||old.height!==body.height||old.round!==body.round){entry.frame=frame;entry.body={...body};entry.revision=revision;entry.points.clear();}entry.operation=operation;}
  }
  const cached=entry.points.get(d);if(cached)return cached;
  const point=a.at(d);entry.points.set(d,point);return point;
 }
 function withinTravel(a:TrafficAgent,bodies:StreetBody[],max:number){
  // Arbitrary agents need not follow arc-length paths. Only an explicit bound
  // permits pruning; it includes drift between the current body and route pose.
  const travel=a.maxDisplacement?.(max);if(travel===undefined||!Number.isFinite(travel)||travel<0)return bodies;
  const p=a.body(),reach=travel+Math.hypot(p.width,p.length)/2+separation*2;
  return bodies.filter(b=>{const radius=reach+Math.hypot(b.width,b.length)/2;return (p.x-b.x)**2+(p.z-b.z)**2<=radius*radius;});
 }
 function neighbours(a:TrafficAgent,radius:number){
  const p=a.body(),cx=Math.floor(p.x/20),cz=Math.floor(p.z/20),n=Math.ceil(radius/20),result:TrafficAgent[]=[];
  for(let x=cx-n;x<=cx+n;x++){const row=cells.get(x);if(!row)continue;for(let z=cz-n;z<=cz+n;z++)for(const b of row.get(z)||[]){if(b.id!==a.id&&distance(p,b.body())<radius)result.push(b);}}
  return result;
 }
 /** Exact body sweep, not a center-point radius: opposite lanes and overpasses
  * remain independent. An additional final sweep covers coarse offscreen ticks. */
 function clearDistance(a:TrafficAgent,bodies:StreetBody[],max:number){
  bodies=withinTravel(a,bodies,max);
  if(!bodies.length)return max;
  const clear=(d:number)=>{const p=predicted(a,d);return !bodies.some(b=>bodiesOverlap(p,b,separation));};
  if(!clear(0))return 0;
  const count=Math.max(1,Math.ceil(max/.45));let previous=0;
  for(let i=1;i<=count;i++){const d=max*i/count;if(!clear(d)){let low=previous,high=d;for(let j=0;j<8;j++){const mid=(low+high)/2;if(clear(mid))low=mid;else high=mid;}return Math.max(0,low-.025);}previous=d;}
  return max;
 }
 function allowance(a:TrafficAgent,horizon:number){
  operation++;
  const body=a.body(),near=neighbours(a,Math.max(55,horizon+22)).filter(b=>{const p=b.body();return body.y+body.height+3>p.y&&p.y+p.height+3>body.y;});
  let limit=clearDistance(a,near.map(b=>b.body()),horizon);
  // A follower cannot reserve a junction beyond its leader's bumper. This also
  // covers parked queues and turning traffic: all paths reserve only space that
  // is reachable now, then grow continuously as the leader clears that space.
  const reach=(car:TrafficAgent)=>{let value=reachable.get(car.id);if(value===undefined){
   const body=car.body(),intent=car.intent?.()??Infinity;
   value=clearDistance(car,neighbours(car,47).map(b=>b.body()),Math.min(25,intent));
   // Hold an approach before a blocked turn, but let a car already turning
   // finish its manoeuvre under the exact body sweep. Reapplying this gate in
   // the middle of a U-turn freezes its owner across both approaches.
   // Even the first few centimetres of a turn count as entry: requiring ten
   // degrees of past rotation strands a car if its exit fills just after entry.
   if(value<24.9&&value>2&&intent>value+.5&&Math.cos(predicted(car,-2).yaw-body.yaw)>1-5e-9){
    for(let d=.5;d<value;d+=.5)if(Math.cos(predicted(car,d).yaw-body.yaw)<.985){value=Math.max(0,d-1);break;}
   }
   reachable.set(car.id,value);
  }return value;};
  const probe=reach(a),step=1.6;
  // Reservations use the same admitted distance as motion. A stopped turn
  // approach cannot claim space beyond the point where it is held.
  limit=Math.min(limit,probe);
  let own:StreetBody[]|undefined;
  for(const b of near){
   if(b.parked()||(b.intent?.()??Infinity)<.25)continue;
   const other=b.body(),dot=Math.cos(body.yaw-other.yaw),dx=other.x-body.x,dz=other.z-body.z;
   const side=dx*Math.cos(body.yaw)-dz*Math.sin(body.yaw);
   // Same-lane following uses the current leader's real bumper. Reserving its
   // entire future route would unnecessarily stop a moving queue.
   if(dot>.92&&Math.abs(side)<(body.width+other.width)*.55)continue;
   if(distance(body,other)>probe*2+body.length+other.length)continue;
   own??=Array.from({length:Math.ceil(probe/step)+1},(_,i)=>predicted(a,Math.min(probe,i*step)));
   const otherProbe=reach(b);
   const remote=Array.from({length:Math.ceil(otherProbe/step)+1},(_,i)=>predicted(b,Math.min(otherProbe,i*step)));
   let firstA=Infinity,firstB=Infinity;
   for(let i=0;i<own.length;i++)for(let j=0;j<remote.length;j++){
    const p=own[i],q=remote[j];
    if(Math.abs(p.x-q.x)>(p.length+q.length)*.6||Math.abs(p.z-q.z)>(p.length+q.length)*.6)continue;
    if(bodiesOverlap(p,q,separation+.2)){firstA=Math.min(firstA,i*step);firstB=Math.min(firstB,j*step);}
   }
   if(!Number.isFinite(firstA))continue;
   const key=a.id<b.id?a.id+':'+b.id:b.id+':'+a.id;
   for(const id of[a.id,b.id]){const ticket=tickets.get(id)||{at:frame,seen:frame};ticket.seen=frame;tickets.set(id,ticket);}
   const rank=(id:number)=>{const group=priority.get(id)??id;let oldest=Infinity,first=id;for(const member of members.get(group)||[id]){const ticket=tickets.get(member);if(ticket&&(ticket.at<oldest||ticket.at===oldest&&member<first)){oldest=ticket.at;first=member;}}return[committedGroups.has(group)?0:1,oldest,first];};
   let claim=claims.get(key);
   if(!claim?.committed){
    const pa=rank(a.id),pb=rank(b.id),same=pa.every((v,i)=>v===pb[i]),before=pa[0]<pb[0]||pa[0]===pb[0]&&(pa[1]<pb[1]||pa[1]===pb[1]&&pa[2]<pb[2]);
    // A queue can hide the far side of a turn from the short reachable probe.
    // Do not send its owner into an exit occupied by the yielding car: let the
    // car whose path can pass the other's current body clear the crossing first.
    const aCanPass=clearDistance(a,[other],25)>24.9,bCanPass=clearDistance(b,[body],25)>24.9;
    const owner=aCanPass!==bCanPass?(aCanPass?a.id:b.id):firstA===0&&firstB>0?a.id:firstB===0&&firstA>0?b.id:same?Math.min(a.id,b.id):before?a.id:b.id;
    claim={owner,seen:frame,committed:(owner===a.id?firstA:firstB)===0};claims.set(key,claim);
   }
   claim.seen=frame;
   if(claim.owner!==a.id)limit=Math.min(limit,Math.max(0,firstA-step-.2));
  }
  return limit;
 }
 return {begin,allowance,sweep(a:TrafficAgent,max:number){operation++;return clearDistance(a,neighbours(a,max+22).map(b=>b.body()),max);}};
}
