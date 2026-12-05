import type {Walker} from './walk-collision';
export type PedestrianOffset={x:number;z:number;side:number;blocked?:number;planFor?:number;targetX?:number;targetZ?:number;obstacleId?:number};
export type WalkingNeighbour=Walker&{id?:number;vx?:number;vz?:number};
type Clear=(x:number,y:number,z:number)=>boolean;
type Ground=(x:number,y:number,z:number)=>number;
type PassingOptions={neighbours?:WalkingNeighbour[];ground?:Ground;velocity?:{x:number;z:number};speed?:number};

/** Every lateral step uses the walkable surface. Gradual slopes are fine;
 * abrupt drops, water edges and planting beds are not. */
export function pedestrianSweep(from:Walker,to:Walker,clear:Clear,ground?:Ground){
 const distance=Math.hypot(to.x-from.x,to.z-from.z),steps=Math.max(1,Math.ceil(distance/.16));let y=from.y;
 for(let i=1;i<=steps;i++){
  const t=i/steps,x=from.x+(to.x-from.x)*t,z=from.z+(to.z-from.z)*t,h=ground?.(x,y,z),next=Number.isFinite(h)?h!:from.y+(to.y-from.y)*t;
  if(Math.abs(next-y)>.22+distance/steps*.7||!clear(x,next,z))return false;y=next;
 }
 return true;
}

/** Let an already touching walker move out, never deeper into an obstacle.
 * A braking sweep that returns zero at t=0 would otherwise trap them forever. */
export function pedestrianSeparation(from:Walker,to:Walker,obstacles:Walker[],padding=.12){
 return obstacles.every(p=>{
  if(Math.abs(p.y-from.y)>1.5)return true;
  const radius=(from.radius??.45)+(p.radius??.45)+padding,start=Math.hypot(from.x-p.x,from.z-p.z),dx=to.x-from.x,dz=to.z-from.z;
  if(start<radius){const end=Math.hypot(to.x-p.x,to.z-p.z);return end>start+1e-7&&(from.x-p.x)*dx+(from.z-p.z)*dz>=-1e-8;}
  const t=Math.max(0,Math.min(1,((p.x-from.x)*dx+(p.z-from.z)*dz)/(dx*dx+dz*dz||1)));
  return Math.hypot(from.x+dx*t-p.x,from.z+dz*t-p.z)>=radius;
 });
}

/** Anticipate encounters, commit to a clear passing side, then rejoin smoothly.
 * Neighbours are provided only near the player; bus-stop and distant city
 * movement keep their original routes and schedules. */
export function avoidPlayer(offset:PedestrianOffset,base:Walker,forward:{x:number;z:number},player:Walker|null,dt:number,clear:Clear,options:PassingOptions={}){
 const length=Math.hypot(forward.x,forward.z)||1,fx=forward.x/length,fz=forward.z/length,nx=fz,nz=-fx;
 const current={...base,x:base.x+offset.x,z:base.z+offset.z},neighbours=options.neighbours??[],obstacles:Walker[]=[...(player?[player]:[]),...neighbours];
 const predicted=player?{...player,x:player.x+(options.velocity?.x??0)*.45,z:player.z+(options.velocity?.z??0)*.45}:null;
 let obstacle:Walker|null=null,priority=Infinity;
 for(const p of [...(predicted?[predicted]:[]),...(options.speed===0?[]:neighbours)]){
  if(Math.abs(p.y-base.y)>1.5)continue;
  const dx=p.x-current.x,dz=p.z-current.z,along=dx*fx+dz*fz,across=dx*nx+dz*nz;
  const radius=(p.radius??.45)+(base.radius??.45)+.46,reach=p===predicted?5.2:3.1;
  if(along< -1.65||along>reach||Math.abs(across)>radius+.15)continue;
  const score=Math.max(0,along)+Math.abs(across)*.4+(p===predicted?-.6:0);
  if(score<priority){priority=score;obstacle=p;}
 }
 let tx=0,tz=0,found=!obstacle;
 const obstacleId=obstacle===predicted?-1:(obstacle as WalkingNeighbour|null)?.id??-2;
 offset.planFor=Math.max(0,(offset.planFor??0)-dt);
 if(obstacle&&offset.obstacleId===obstacleId&&offset.planFor>0){tx=offset.targetX??offset.x;tz=offset.targetZ??offset.z;found=true;}
 else if(obstacle){
  const dx=obstacle.x-base.x,dz=obstacle.z-base.z,across=dx*nx+dz*nz,along=dx*fx+dz*fz;
  const radius=(obstacle.radius??.45)+(base.radius??.45)+.46;
  // Keeping right breaks head-on symmetry; retain the chosen side rather than
  // reversing it as the player's centreline passes through the pedestrian.
  const preferred=offset.side||(Math.abs(across)>.15?(across>0?-1:1):1);
  let bestScore=-Infinity;
  for(const side of [preferred,-preferred])for(const extra of [0,.35,.7,1.05]){
   const amount=across+side*(radius+extra);if(Math.abs(amount)>3.6)continue;
   const x=nx*amount,z=nz*amount,point={...base,x:base.x+x,z:base.z+z},height=options.ground?.(point.x,point.y,point.z);
   if(Number.isFinite(height))point.y=height!;
   const reach=Math.max(.5,Math.min(2.4,along+.6));
   if(!pedestrianSweep(current,point,clear,options.ground)||!pedestrianSweep(point,{...point,x:point.x+fx*reach,z:point.z+fz*reach},clear,options.ground))continue;
   const crowd=neighbours.reduce((cost,p)=>cost+Math.max(0,1.2-Math.hypot(point.x-p.x,point.z-p.z)),0);
   const score=(side===preferred?.6:0)-extra*.5-crowd*2-Math.hypot(x-offset.x,z-offset.z)*.12;
   if(score>bestScore){bestScore=score;tx=x;tz=z;offset.side=side;found=true;}
  }
  // Recheck moving obstacles every frame, but sample the expensive static-world
  // lane corridor at 6 Hz. Actual motion still receives a full sweep each frame.
  offset.targetX=found?tx:offset.x;offset.targetZ=found?tz:offset.z;offset.obstacleId=obstacleId;offset.planFor=.16;
 }
 if(!found){tx=offset.x;tz=offset.z;}
 if(!obstacle&&Math.hypot(offset.x,offset.z)<.04)offset.side=0;
 let dx=tx-offset.x,dz=tz-offset.z,len=Math.hypot(dx,dz);
 const touching=obstacles.filter(p=>Math.abs(p.y-current.y)<1.5&&Math.hypot(p.x-current.x,p.z-current.z)<(p.radius??.45)+(base.radius??.45)+.12);
 if(len<.001&&touching.length){
  dx=0;dz=0;for(const p of touching){const d=Math.hypot(current.x-p.x,current.z-p.z);dx+=d>.001?(current.x-p.x)/d:nx*(offset.side||1);dz+=d>.001?(current.z-p.z)/d:nz*(offset.side||1);}len=Math.hypot(dx,dz);
 }
 if(len<.001||dt<=0)return offset;
 const step=Math.min(len,Math.max(.9,Math.min(1.7,(options.speed??1.2)*1.2))*dt),ux=dx/len,uz=dz/len;
 // Short arcs let a close pedestrian go around a body instead of attempting an
 // impossible direct slide through it. Each small move is swept continuously.
 for(const angle of [0,.45,-.45,.9,-.9,1.35,-1.35,Math.PI/2,-Math.PI/2]){
  const c=Math.cos(angle),s=Math.sin(angle),x=current.x+(ux*c-uz*s)*step,z=current.z+(ux*s+uz*c)*step,to={...current,x,z};
  if(!pedestrianSeparation(current,to,obstacles)||!pedestrianSweep(current,to,clear,options.ground))continue;
  offset.x+=x-current.x;offset.z+=z-current.z;offset.blocked=0;return offset;
 }
 offset.blocked=(offset.blocked??0)+dt;
 if(offset.blocked>.65){offset.side=-(offset.side||1);offset.blocked=0;}
 return offset;
}
