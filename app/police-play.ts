import * as T from 'three';
import {bodiesOverlap,type StreetBody} from './walk-collision';
import {createHKPoliceCarAssets} from './police-car-model';

export type PoliceRoad={p:number[][];oneWay?:boolean;width?:number};
export type PoliceTarget={position:T.Vector3;driving:boolean;speed:number};
export type PoliceOptions={roads:PoliceRoad[];walks?:{p:number[][]}[];getTarget:()=>PoliceTarget|null;wanted:()=>number;enabled:()=>boolean;ground:(x:number,z:number,referenceY?:number)=>number|null;clear:(from:T.Vector3,to:T.Vector3)=>boolean;damage:(amount:number)=>void;forceExit:()=>void;arrest:()=>void;officerKilled:()=>void};
export const POLICE_RENDER_DISTANCE=50;
type Node={id:number;p:T.Vector3;edges:{to:number;cost:number}[]};
type Officer={id:number;root:T.Group;arms:T.Group[];legs:T.Group[];gun:T.Mesh;flash:T.Mesh;flashUntil:number;health:number;deployed:boolean;deadAt?:number;shotAt?:number;nextShot:number;arrestTime:number;phase:number};
type Car={root:T.Group;red:T.MeshStandardMaterial;blue:T.MeshStandardMaterial;active:boolean;officers:Officer[];node:number;home:number;route:number[];cursor:number;replanAt:number;exitAt:number;retreat:boolean;parked:boolean};

/** A small road-bound response team, independent of the large ambient crowd. */
export function createPolicePlay(o:PoliceOptions){
 const root=new T.Group();root.name='Hong_Kong_Police_Response';
 const geometries=new Set<T.BufferGeometry>(),materials=new Set<T.Material>(),carAssets=createHKPoliceCarAssets();
 const material=(color:number)=>{const m=new T.MeshStandardMaterial({color,roughness:.65});materials.add(m);return m;};
 const navy=material(0x172d48),black=material(0x192329),skin=material(0xbf9170),badge=material(0xd4ba65),flashMaterial=material(0xffef9c);flashMaterial.emissive.set(0xffb72c);flashMaterial.emissiveIntensity=2;
 const boxGeometry=new T.BoxGeometry(1,1,1),headGeometry=new T.SphereGeometry(1,10,8);geometries.add(boxGeometry);geometries.add(headGeometry);
 function box(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number){const mesh=new T.Mesh(boxGeometry,m);mesh.position.set(x,y,z);mesh.scale.set(w,h,d);parent.add(mesh);return mesh;}
 function makeOfficer(id:number):Officer{
  const g=new T.Group();g.name='HK_Police_Officer_'+id;root.add(g);g.visible=false;
  box(g,navy,0,1.15,0,.47,.55,.28);box(g,black,0,.88,0,.42,.15,.29);box(g,badge,-.12,1.31,.15,.065,.09,.02);
  const head=new T.Mesh(headGeometry,skin);head.position.y=1.61;head.scale.set(.125,.16,.12);g.add(head);box(g,navy,0,1.77,0,.29,.09,.25);box(g,black,0,1.74,.13,.3,.03,.13);
  const arms:T.Group[]=[],legs:T.Group[]=[];
  for(const side of [-1,1]){const arm=new T.Group();arm.position.set(side*.29,1.39,0);g.add(arm);box(arm,navy,0,-.18,0,.14,.37,.15);box(arm,skin,0,-.43,0,.105,.15,.12);arms.push(arm);const leg=new T.Group();leg.position.set(side*.12,.87,0);g.add(leg);box(leg,navy,0,-.36,0,.18,.73,.19);box(leg,black,0,-.82,.06,.2,.12,.32);legs.push(leg);}
  const gun=box(arms[1],black,0,-.48,.13,.07,.12,.26),flash=box(arms[1],flashMaterial,0,-.48,.31,.12,.12,.18);gun.visible=flash.visible=false;
  return {id,root:g,arms,legs,gun,flash,flashUntil:0,health:100,deployed:false,nextShot:0,arrestTime:0,phase:0};
 }
 function makeCar(index:number):Car{
  const {root:g,red:r,blue:b}=carAssets.create(index);root.add(g);g.visible=false;
  return {root:g,red:r,blue:b,active:false,officers:[makeOfficer(-10001-index*2),makeOfficer(-10002-index*2)],node:0,home:0,route:[],cursor:0,replanAt:0,exitAt:0,retreat:false,parked:false};
 }
 const cars=[makeCar(0),makeCar(1)];
 const beats=(o.walks??[]).filter(w=>w.p.length>=3);
 const patrols=beats.length?[-11001,-11002].map(id=>({
  officer:makeOfficer(id),path:[] as number[][],index:0,step:1,nextPlacement:0,blockedTime:0,
 })):[];
 const officers=[...cars.flatMap(c=>c.officers),...patrols.map(p=>p.officer)];
 // Build once from surveyed 3-D road vertices. Height remains part of the key,
 // so a flyover cannot connect to the street underneath it.
 const nodes:Node[]=[],nodeKeys=new Map<string,number>(),cells=new Map<string,number[]>();
 function node(p:number[]){const key=Math.round(p[0]*2)+':'+Math.round(p[1]*2)+':'+Math.round(p[2]*2);let id=nodeKeys.get(key);if(id!==undefined)return id;id=nodes.length;nodes.push({id,p:new T.Vector3(p[0],p[1],p[2]),edges:[]});nodeKeys.set(key,id);const cell=Math.floor(p[0]/50)+':'+Math.floor(p[2]/50),list=cells.get(cell)||[];list.push(id);cells.set(cell,list);return id;}
 for(const road of o.roads){let previous:number|undefined,previousPoint:number[]|undefined;for(const p of road.p){if(p.length<3||!p.every(Number.isFinite)){previous=undefined;previousPoint=undefined;continue;}const steps=previousPoint?Math.max(1,Math.ceil(Math.hypot(p[0]-previousPoint[0],p[1]-previousPoint[1],p[2]-previousPoint[2])/8)):1;for(let i=1;i<=steps;i++){const q=previousPoint?p.map((value,j)=>previousPoint![j]+(value-previousPoint![j])*i/steps):p,current=node(q);if(previous!==undefined&&previous!==current){const cost=nodes[previous].p.distanceTo(nodes[current].p);if(cost>.01){nodes[previous].edges.push({to:current,cost});if(!road.oneWay)nodes[current].edges.push({to:previous,cost});}}previous=current;}previousPoint=p;}}
 function nearby(position:T.Vector3,radius:number){const result:number[]=[];for(let x=Math.floor((position.x-radius)/50);x<=Math.floor((position.x+radius)/50);x++)for(let z=Math.floor((position.z-radius)/50);z<=Math.floor((position.z+radius)/50);z++)for(const id of cells.get(x+':'+z)||[]){const p=nodes[id].p;if(Math.abs(p.y-position.y)<8&&Math.hypot(p.x-position.x,p.z-position.z)<=radius)result.push(id);}return result;}
 function nearest(position:T.Vector3){let best:number|undefined,distance=Infinity;for(const id of nearby(position,140)){const d=nodes[id].p.distanceToSquared(position);if(d<distance){best=id;distance=d;}}return best;}
 function route(start:number,end:number){
  if(start===end)return [start];const score=new Map<number,number>([[start,0]]),from=new Map<number,number>(),heap:{id:number;rank:number}[]=[];
  const push=(id:number,rank:number)=>{let i=heap.length;heap.push({id,rank});while(i){const p=(i-1)>>1;if(heap[p].rank<=rank)break;heap[i]=heap[p];i=p;}heap[i]={id,rank};};
  const pop=()=>{const first=heap[0],last=heap.pop()!;if(heap.length){let i=0;while(i*2+1<heap.length){let c=i*2+1;if(c+1<heap.length&&heap[c+1].rank<heap[c].rank)c++;if(heap[c].rank>=last.rank)break;heap[i]=heap[c];i=c;}heap[i]=last;}return first;};
  push(start,nodes[start].p.distanceTo(nodes[end].p));const visited=new Set<number>();
  while(heap.length&&visited.size<4096){const current=pop().id;if(visited.has(current))continue;if(current===end){const path=[end];while(path[0]!==start)path.unshift(from.get(path[0])!);return path;}visited.add(current);for(const edge of nodes[current].edges){const next=score.get(current)!+edge.cost;if(next>=(score.get(edge.to)??Infinity))continue;score.set(edge.to,next);from.set(edge.to,current);push(edge.to,next+nodes[edge.to].p.distanceTo(nodes[end].p));}}
  return undefined;
 }
 let time=0,nextDispatch=0,arrested=false,lastWanted=0,shots=0,kills=0,arrests=0,forcedExits=0,plans=0;
 const from=new T.Vector3(),to=new T.Vector3(),direction=new T.Vector3(),ray=new T.Ray(),sphere=new T.Sphere(),hitPoint=new T.Vector3(),local=new T.Vector3(),localDirection=new T.Vector3(),carBox=new T.Box3(new T.Vector3(-1,0,-2.3),new T.Vector3(1,1.9,2.3));
 function surface(p:T.Vector3){const y=o.ground(p.x,p.z,p.y);if(y!==null&&Number.isFinite(y)&&Math.abs(y-p.y)<3)p.y=y;return p;}
 function dispatch(car:Car,target:PoliceTarget){
  const goal=nearest(target.position);if(goal===undefined)return;
  const choices=nearby(target.position,100).filter(id=>{const d=nodes[id].p.distanceTo(target.position);return d>=50&&d<=95&&cars.every(other=>!other.active||other.root.position.distanceTo(nodes[id].p)>18);}).sort((a,b)=>Math.abs(nodes[a].p.distanceTo(target.position)-65)-Math.abs(nodes[b].p.distanceTo(target.position)-65));
  for(const start of choices.slice(0,8)){const path=route(start,goal);plans++;if(!path||path.length<2)continue;car.active=true;car.retreat=false;car.parked=false;car.node=car.home=start;car.route=path;car.cursor=1;car.replanAt=time+1;car.root.position.copy(surface(nodes[start].p.clone()));car.root.visible=true;direction.copy(nodes[path[1]].p).sub(nodes[start].p);car.root.rotation.y=Math.atan2(direction.x,direction.z);for(const officer of car.officers){officer.health=100;officer.deployed=false;officer.deadAt=undefined;officer.shotAt=undefined;officer.flashUntil=0;officer.flash.visible=false;officer.nextShot=time+1;officer.arrestTime=0;officer.root.visible=false;officer.root.rotation.set(0,0,0);}return;}
 }
 function replan(car:Car,goal:number){const start=car.route[car.cursor]??car.node,path=route(start,goal);plans++;car.replanAt=time+1.25;if(path){car.route=path;car.cursor=0;}}
 function withdraw(car:Car,target:T.Vector3){
  const pending=car.route[car.cursor]??car.node;
  // On a two-way segment, retreat through the last passed node directly.
  // Forcing both queued cars to first reach their forward waypoint deadlocked
  // the rear car against the front car that was already trying to return.
  const reverseAllowed=nodes[pending].edges.some(edge=>edge.to===car.node),start=reverseAllowed?car.node:pending,home=route(start,car.home);plans++;
  if(home&&nodes[car.home].p.distanceTo(target)>=48){car.route=home;car.cursor=0;return;}
  // Returning against a one-way street is not allowed. Continue to a reachable
  // distant junction instead, without jumping or reversing across the street.
  const path=[start],seen=new Set(path);let distance=0;
  while(path.length<512&&distance<180){const current=nodes[path.at(-1)!];const next=current.edges.filter(e=>!seen.has(e.to)).sort((a,b)=>nodes[b.to].p.distanceToSquared(target)-nodes[a.to].p.distanceToSquared(target))[0];if(!next)break;distance+=next.cost;path.push(next.to);seen.add(next.to);if(nodes[next.to].p.distanceTo(target)>70)break;}
  car.route=path;car.cursor=0;
 }
 function deploy(car:Car){
  if(car.parked)return;car.parked=true;
  car.officers.forEach((officer,i)=>{if(officer.health<=0||officer.deployed)return;to.set((i?1:-1)*1.45,0,-.45).applyAxisAngle(T.Object3D.DEFAULT_UP,car.root.rotation.y).add(car.root.position);surface(to);from.copy(car.root.position).y+=1;const destination=to.clone();destination.y+=1;if(!o.clear(from,destination))return;officer.root.position.copy(to);officer.root.visible=true;officer.deployed=true;});
 }
 function moveOfficer(officer:Officer,target:T.Vector3,dt:number,speed:number){
  direction.copy(target).sub(officer.root.position);direction.y=0;const length=direction.length();if(length<.01)return;direction.multiplyScalar(1/length);to.copy(officer.root.position).addScaledVector(direction,Math.min(length,speed*dt));surface(to);from.copy(officer.root.position).y+=.9;const destination=to.clone();destination.y+=.9;
  if(Math.abs(to.y-officer.root.position.y)<.65&&o.clear(from,destination)){officer.root.position.copy(to);officer.phase+=dt*speed*4;}officer.root.rotation.y=Math.atan2(direction.x,direction.z);officer.legs.forEach((leg,i)=>leg.rotation.x=Math.sin(officer.phase)*(i?1:-1)*.45);
 }
 function witnessesAssault(position:T.Vector3){
  if(!o.enabled())return false;
  return officers.some(({deployed,health,root:g})=>{
   if(!deployed||health<=0)return false;
   const dx=position.x-g.position.x,dz=position.z-g.position.z,distance=Math.hypot(dx,dz);
   if(distance>32||Math.abs(position.y-g.position.y)>3)return false;
   if(distance>3 && dx*Math.sin(g.rotation.y)+dz*Math.cos(g.rotation.y)<distance*.22)return false;
   from.copy(g.position).y+=1.55;to.copy(position).y+=1.1;
   return o.clear(from,to);
  });
 }
 function placePatrol(p:typeof patrols[number],position:T.Vector3){
  // Select a surveyed sidewalk in the player's neighbourhood; never relocate
  // an officer who is still within sight.
  let best=Infinity;
  for(const {p:path} of beats){
   if(patrols.some(other=>other!==p&&other.officer.deployed&&other.path===path))continue;
   for(let i=0;i<path.length-1;i+=3){
    const [x,y,z]=path[i],d=Math.hypot(x-position.x,z-position.z);
    if(d<17||d>70||Math.abs(y-position.y)>4)continue;
    const score=Math.abs(d-(p===patrols[0]?24:39));
    if(score>=best)continue;
    from.set(x,y+.8,z);to.copy(from);to.y+=.7;
    if(!o.clear(from,to))continue;
    best=score;p.path=path;p.index=i+1;p.step=1;
   }
  }
  if(!Number.isFinite(best))return;
  const f=p.officer;f.root.position.fromArray(p.path[p.index-1]);surface(f.root.position);
  f.root.rotation.set(0,Math.atan2(p.path[p.index][0]-f.root.position.x,p.path[p.index][2]-f.root.position.z),0);
  p.blockedTime=0;f.deployed=true;f.health=100;f.deadAt=undefined;f.arrestTime=0;
 }
 function tryArrest(f:Officer,target:PoliceTarget,dt:number){
  from.copy(f.root.position).y+=1.3;to.copy(target.position).y+=1.05;
  if(target.driving||f.root.position.distanceTo(target.position)>=1.55||!o.clear(from,to)){f.arrestTime=0;return;}
  f.arrestTime+=dt;
  if(f.arrestTime>=1.1&&!arrested){arrested=true;arrests++;o.arrest();}
 }
 const waypoint=new T.Vector3();
 function updatePatrols(target:PoliceTarget,wanted:number,dt:number){
  for(const p of patrols){
   if(arrested)return;
   const f=p.officer;
   if(f.deployed&&f.root.position.distanceToSquared(target.position)>120**2)f.deployed=false;
   if(!f.deployed){
    if(time<p.nextPlacement)continue;
    p.nextPlacement=time+3;placePatrol(p,target.position);
   }
   if(!f.deployed)continue;
   if(f.health<=0){f.root.rotation.x=-Math.PI/2;continue;}
   if(wanted){
    if(f.root.position.distanceToSquared(target.position)>1.25**2)moveOfficer(f,target.position,dt,4.4);
    tryArrest(f,target,dt);
   }else{
    f.arrestTime=0;waypoint.fromArray(p.path[p.index]);
    if(Math.hypot(waypoint.x-f.root.position.x,waypoint.z-f.root.position.z)<.45){
     if(p.index+p.step<0||p.index+p.step>=p.path.length)p.step=-p.step;
     p.index+=p.step;waypoint.fromArray(p.path[p.index]);
    }
    const x=f.root.position.x,z=f.root.position.z;
    moveOfficer(f,waypoint,dt,1.35);
    p.blockedTime=f.root.position.x===x&&f.root.position.z===z?p.blockedTime+dt:0;
    if(p.blockedTime>1){p.step=-p.step;p.index=Math.max(0,Math.min(p.path.length-1,p.index+p.step));p.blockedTime=0;}
   }
   f.arms.forEach((arm,i)=>arm.rotation.x=Math.sin(f.phase)*(i?1:-1)*.32);
  }
 }
 function deactivate(car:Car){car.active=false;car.root.visible=false;car.parked=false;for(const officer of car.officers){officer.deployed=false;officer.root.visible=false;officer.shotAt=undefined;}}
 // Rendering has a strict player-relative range. Response routes, collisions,
 // targetability and pursuit keep running independently of mesh visibility.
 function updateVisibility(target:PoliceTarget|null){
  const limit=POLICE_RENDER_DISTANCE*POLICE_RENDER_DISTANCE;
  for(const car of cars)car.root.visible=!!target&&car.active&&car.root.position.distanceToSquared(target.position)<=limit;
  for(const officer of officers)officer.root.visible=!!target&&officer.deployed&&(officer.health>0||officer.deadAt!==undefined&&time-officer.deadAt<=18)&&officer.root.position.distanceToSquared(target.position)<=limit;
 }
 function update(dt:number){
  const target=o.getTarget();updateVisibility(target);if(!o.enabled()){for(const officer of officers){officer.shotAt=undefined;officer.flash.visible=false;officer.arrestTime=0;officer.nextShot=Math.max(officer.nextShot,time+.5);}return;}if(!target)return;dt=Math.max(0,Math.min(dt,.1));time+=dt;const wanted=Math.max(0,o.wanted());for(const officer of officers)officer.flash.visible=officer.health>0&&wanted>=3&&time<officer.flashUntil;
  if(!wanted){arrested=false;for(const car of cars)if(car.active&&!car.retreat){car.retreat=true;car.parked=false;withdraw(car,target.position);}}
  if(wanted&&lastWanted===0)for(const car of cars)if(car.active){car.retreat=false;car.replanAt=0;}
  lastWanted=wanted;
  updatePatrols(target,wanted,dt);
  if(arrested){updateVisibility(o.getTarget());return;}
  if(wanted&&!arrested&&time>=nextDispatch){const count=cars.filter(c=>c.active).length,required=wanted>=3?2:1;if(count<required){const car=cars.find(c=>!c.active)!;dispatch(car,target);}nextDispatch=time+3;}
  for(const car of cars){if(!car.active)continue;const flash=Math.sin(time*13)>0;car.red.emissiveIntensity=flash?2.4:.08;car.blue.emissiveIntensity=flash?.08:2.4;
   const distance=car.root.position.distanceTo(target.position);
   if(car.retreat){for(const officer of car.officers){officer.shotAt=undefined;officer.gun.visible=false;officer.arrestTime=0;if(officer.health>0&&officer.deployed){moveOfficer(officer,car.root.position,dt,3.2);if(officer.root.position.distanceTo(car.root.position)<2){officer.deployed=false;officer.root.visible=false;}}}if(car.officers.some(p=>p.health>0&&p.deployed))continue;}
   else if(!target.driving&&(distance<15||car.cursor>=car.route.length&&distance<80))deploy(car);
   else if(target.driving){car.parked=false;if(distance<6&&Math.abs(target.speed)<3&&time>=car.exitAt){car.exitAt=time+3;forcedExits++;o.forceExit();}}
   if(!car.parked){
    if(!car.retreat&&time>=car.replanAt){const goal=nearest(target.position);if(goal!==undefined)replan(car,goal);}
    let travel=dt*(car.retreat?9:target.driving?Math.min(18,Math.max(10,Math.abs(target.speed)+2)):11);
    while(travel>0&&car.cursor<car.route.length){const id=car.route[car.cursor],destination=nodes[id].p;direction.copy(destination).sub(car.root.position);const length=direction.length();if(length<.08){car.node=id;car.cursor++;continue;}const amount=Math.min(travel,length);to.copy(car.root.position).addScaledVector(direction,amount/length);surface(to);if(cars.some(other=>other!==car&&other.active&&Math.abs(other.root.position.y-to.y)<3&&Math.hypot(other.root.position.x-to.x,other.root.position.z-to.z)<5.2)){if(!car.retreat&&!target.driving&&distance<25)deploy(car);break;}from.copy(car.root.position).y+=.85;const check=to.clone();check.y+=.85;if(!o.clear(from,check))break;car.root.rotation.y=Math.atan2(direction.x,direction.z);car.root.position.copy(to);travel-=amount;if(amount>=length-.0001){car.node=id;car.cursor++;}}
    if(car.retreat&&car.root.position.distanceTo(target.position)>=48)deactivate(car);
   }
   for(const officer of car.officers){
    if(officer.health<=0){officer.root.rotation.x=-Math.PI/2*Math.min(1,(time-(officer.deadAt??time))/.65);if(time-(officer.deadAt??time)>18)officer.root.visible=false;continue;}
    if(!officer.deployed||car.retreat||!o.enabled())continue;const gap=officer.root.position.distanceTo(target.position),sameLevel=Math.abs(officer.root.position.y-target.position.y)<1.8;
    officer.gun.visible=wanted>=3;officer.arms.forEach((arm,i)=>arm.rotation.x=wanted>=3?-1.4:Math.sin(officer.phase)*(i?1:-1)*.35);
    if(!sameLevel){officer.shotAt=undefined;officer.arrestTime=0;continue;}
    if(gap>(wanted>=3?13:1.25))moveOfficer(officer,target.position,dt,wanted>=3?2.7:3.1);
    else{direction.copy(target.position).sub(officer.root.position);officer.root.rotation.y=Math.atan2(direction.x,direction.z);officer.legs.forEach(leg=>leg.rotation.x=0);}
    from.copy(officer.root.position).y+=1.3;to.copy(target.position).y+=1.05;
    if(wanted>=3){officer.arrestTime=0;if(gap<=32&&time>=officer.nextShot){if(officer.shotAt===undefined){if(o.clear(from,to))officer.shotAt=time+.65;else officer.nextShot=time+.3;}else if(time>=officer.shotAt){officer.shotAt=undefined;officer.nextShot=time+1.5;if(o.enabled()&&o.wanted()>=3&&o.clear(from,to)){officer.flashUntil=time+.08;officer.flash.visible=true;shots++;o.damage(20);}}}else if(gap>32)officer.shotAt=undefined;}
    else{officer.shotAt=undefined;tryArrest(officer,target,dt);}
   }
  }
  updateVisibility(o.getTarget());
 }
 function rayHit(origin:T.Vector3,dir:T.Vector3,length:number){let distance=length+1,person:number|undefined;ray.set(origin,dir);for(const officer of officers){if(!officer.deployed||officer.health<=0)continue;for(const height of [.4,.95,1.55]){sphere.center.copy(officer.root.position).y+=height;sphere.radius=height===1.55?.25:.34;const hit=ray.intersectSphere(sphere,hitPoint);if(hit){const d=origin.distanceTo(hit);if(d<distance&&d<=length){distance=d;person=officer.id;}}}}
  for(const car of cars){if(!car.active)continue;const c=Math.cos(car.root.rotation.y),s=Math.sin(car.root.rotation.y),dx=origin.x-car.root.position.x,dz=origin.z-car.root.position.z;local.set(dx*c-dz*s,origin.y-car.root.position.y,dx*s+dz*c);localDirection.set(dir.x*c-dir.z*s,dir.y,dir.x*s+dir.z*c);ray.set(local,localDirection);if(ray.intersectBox(carBox,hitPoint)){const d=local.distanceTo(hitPoint);if(d<distance&&d<=length){distance=d;person=undefined;}}}return distance<=length?{distance,person}:undefined;
 }
 function meleeCandidates(origin:T.Vector3,dir:T.Vector3,range=2.2){const norm=Math.hypot(dir.x,dir.z);if(norm<.001)return [];return officers.filter(p=>p.deployed&&p.health>0&&Math.abs(p.root.position.y-origin.y)<1.4).map(p=>{const dx=p.root.position.x-origin.x,dz=p.root.position.z-origin.z,distance=Math.hypot(dx,dz);return{id:p.id,position:p.root.position.clone(),distance,dot:distance<.01?1:(dx*dir.x+dz*dir.z)/distance/norm};}).filter(p=>p.distance<=range&&p.dot>=.55).sort((a,b)=>a.distance-b.distance);}
 function hit(id:number,damage:number){const officer=officers.find(p=>p.id===id);if(!officer||!officer.deployed||officer.health<=0||!Number.isFinite(damage)||damage<=0)return{hit:false,killed:false};officer.health=Math.max(0,officer.health-damage);officer.shotAt=undefined;officer.flashUntil=0;officer.flash.visible=false;officer.nextShot=time+.8;if(officer.health===0){officer.deadAt=time;officer.gun.visible=false;kills++;o.officerKilled();return{hit:true,killed:true};}return{hit:true,killed:false};}
 const probe:StreetBody={x:0,y:0,z:0,yaw:0,width:2,length:4.5,height:1.85},obstacle:StreetBody={...probe};
 function canOccupy(){
  for(const car of cars){if(!car.active)continue;const p=car.root.position;Object.assign(obstacle,{x:p.x,y:p.y,z:p.z,yaw:car.root.rotation.y,width:2.14,length:4.6,height:1.85,round:false});if(bodiesOverlap(probe,obstacle,.05))return false;}
  for(const officer of officers){if(!officer.deployed||officer.health<=0)continue;const p=officer.root.position;Object.assign(obstacle,{x:p.x,y:p.y,z:p.z,yaw:0,width:.62,length:.62,height:1.82,round:true});if(bodiesOverlap(probe,obstacle,.05))return false;}
  return true;
 }
 /** Y is feet/road height, matching the existing city dynamic-clear callbacks.
  * The caller sweeps movement in substeps; this query handles at most 6 bodies. */
 function canOccupyVehicle(x:number,y:number,z:number,width:number,length:number,yaw:number){if(![x,y,z,width,length,yaw].every(Number.isFinite)||width<=0||length<=0)return false;Object.assign(probe,{x,y,z,yaw,width,length,height:1.85,round:false});return canOccupy();}
 function canOccupyPlayer(x:number,y:number,z:number){if(![x,y,z].every(Number.isFinite))return false;Object.assign(probe,{x,y,z,yaw:0,width:.68,length:.68,height:1.82,round:true});return canOccupy();}
 return{root,update,witnessesAssault,rayHit,meleeCandidates,hit,canOccupyVehicle,canOccupyPlayer,stats:()=>({renderDistance:POLICE_RENDER_DISTANCE,renderedCars:cars.filter(c=>c.root.visible).length,renderedOfficers:officers.filter(p=>p.root.visible).length,cars:cars.filter(c=>c.active).length,officers:officers.filter(p=>p.deployed&&p.health>0).length,shots,kills,arrests,forcedExits,plans,roadNodes:nodes.length,units:cars.map(c=>({active:c.active,retreat:c.retreat,parked:c.parked,position:c.root.position.toArray()})),people:officers.map(p=>({id:p.id,health:p.health,deployed:p.deployed,position:p.root.position.toArray(),aiming:p.shotAt!==undefined}))}),dispose(){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();carAssets.dispose();root.removeFromParent();}};
}
