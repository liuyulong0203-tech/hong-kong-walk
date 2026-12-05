import {chaterLocal,chaterWorld} from './chater-garden';
import {parkPlan} from './chater-site-plan';
import {inChaterPool,inGardenBed} from './chater-water-layout';

type Point=[number,number,number];
type Clear=(x:number,y:number,z:number)=>boolean;
type Ground=(x:number,y:number,z:number)=>number;
const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[2]-b[2]);

/** Ground-level park visitors use the paved area, rather than shared route lines. */
export function inChaterWanderArea(x:number,y:number,z:number){
 const {u,v}=chaterLocal(x,z);
 return y<8&&u<42&&v> -37.8&&v<55&&parkPlan.contains(u,v,-.75);
}

export function createChaterWander(clear:Clear,ground:Ground){
 let seed=932714;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const samples:Point[]=[],starts:Point[]=[];
 // This test also protects against the pool's shallow bottom being reported as
 // a walkable height. The same body clearance is checked along every path.
 function point(x:number,z:number):Point|undefined{
  const {u,v}=chaterLocal(x,z);
  if(!inChaterWanderArea(x,5.65,z)||inChaterPool(u,v)||inGardenBed(u,v))return;
  const y=ground(x,5.65,z);if(!Number.isFinite(y)||y>6.2||y<4.5)return;
  if(!clear(x,y,z))return;
  for(const [dx,dz]of [[.53,0],[-.53,0],[0,.53],[0,-.53],[.38,.38],[-.38,.38],[.38,-.38],[-.38,-.38]]){
   const q=chaterLocal(x+dx,z+dz),h=ground(x+dx,y,z+dz);
   if(!inChaterWanderArea(x+dx,y,z+dz)||inChaterPool(q.u,q.v)||inGardenBed(q.u,q.v)||!clear(x+dx,h,z+dz)||!Number.isFinite(h)||Math.abs(h-y)>.17)return;
  }
  return[x,y,z];
 }
 // Equal-area jittered cells avoid both a regular grid and the dense rows that
 // result when sampling many pedestrians from one route centreline.
 for(let u=-76;u<42;u+=2.6)for(let v=-37;v<55;v+=2.6){
  const [x,z]=chaterWorld(u+(random()-.5)*2.3,v+(random()-.5)*2.3),p=point(x,z);if(p)samples.push(p);
 }
 function spawn(){
  let best:Point|undefined,score=-Infinity;
  for(let i=0;i<36&&samples.length;i++){
   const p=samples[Math.floor(random()*samples.length)];
   const spacing=starts.reduce((d,q)=>Math.min(d,distance(p,q)),10),value=spacing+random()*.4;
   if(value>score){best=p;score=value;}
  }
  if(best){starts.push(best);return [...best] as Point;}
 }
 function path(start:Point,end:Point,bend:number):Point[]|undefined{
  const dx=end[0]-start[0],dz=end[2]-start[2],length=Math.hypot(dx,dz),n=Math.max(2,Math.ceil(length/.42)),p:Point[]=[start];
  for(let i=1;i<=n;i++){
   const t=i/n,offset=Math.sin(Math.PI*t)*bend,q=point(start[0]+dx*t-dz/length*offset,start[2]+dz*t+dx/length*offset);
   if(!q||Math.abs(q[1]-p[p.length-1][1])>.17)return;p.push(q);
  }
  return p;
 }
 function plan(position:number[],yaw:number,occupied:Point[]=[]){
  const start=point(position[0],position[2]);if(!start)return;
  const candidates:{p:Point;score:number}[]=[];
  for(let i=0;i<80&&samples.length;i++){
   const p=samples[Math.floor(random()*samples.length)],d=distance(start,p);if(d<6||d>34)continue;
   const crowd=occupied.reduce((n,q)=>n+(distance(p,q)<5?1:0),0),angle=Math.atan2(p[0]-start[0],p[2]-start[2]);
   candidates.push({p,score:random()*3+Math.cos(angle-yaw)*.6-crowd*.45});
  }
  candidates.sort((a,b)=>b.score-a.score);
  for(const {p}of candidates){
   const curved=path(start,p,(random()-.5)*3.5);if(curved)return curved;
   const direct=path(start,p,0);if(direct)return direct;
  }
  // A narrow path can have few neighbours; short verified legs let its visitor
  // move naturally without cutting a corner through the planting or pool.
  const nearby=samples.filter(p=>distance(start,p)>1.5&&distance(start,p)<8).map(p=>({p,order:random()})).sort((a,b)=>a.order-b.order);
  for(const {p}of nearby){
   const direct=path(start,p,0);if(direct)return direct;
  }
 }
 return {spawn,plan,speed:()=>.76+random()*.67,heading:()=>random()*Math.PI*2,sampleCount:samples.length};
}
