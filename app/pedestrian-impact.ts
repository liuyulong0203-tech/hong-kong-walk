/** Lightweight arcade knockback: a bounded flight, landing, then standing up. */
export type PedestrianImpact={vx:number;vz:number;vy:number;age:number;landed:number;tilt:number;heading:number;floor:number};
export function pedestrianImpact(speed:number,yaw:number,side:number,floor=0):PedestrianImpact{
 const v=Math.abs(speed),direction=speed<0?-1:1,forward=Math.min(11,1.6+v*.32),outward=(side<0?-1:1)*Math.min(2.8,.8+v*.035);
 return {vx:Math.sin(yaw)*forward*direction+Math.cos(yaw)*outward,vz:Math.cos(yaw)*forward*direction-Math.sin(yaw)*outward,vy:Math.min(5.2,1.6+v*.12),age:0,landed:-1,tilt:0,heading:yaw+(direction<0?Math.PI:0),floor};
}
export function stepPedestrianImpact(hit:PedestrianImpact,p:{x:number;y:number;z:number},dt:number,ground:(x:number,y:number,z:number)=>number,clear:(x:number,y:number,z:number)=>boolean=()=>true){
 hit.age+=dt;
 if(hit.landed<0){
  const x=p.x+hit.vx*dt,z=p.z+hit.vz*dt,candidate=ground(x,hit.floor,z),floor=Number.isFinite(candidate)?candidate:hit.floor;
  if(Math.abs(floor-hit.floor)<.65&&clear(x,floor,z)){p.x=x;p.z=z;}else{hit.vx=0;hit.vz=0;}
  p.y+=hit.vy*dt-6*dt*dt;hit.vy-=12*dt;
  hit.tilt=Math.min(1.35,hit.age*2.8);
  const sampled=ground(p.x,hit.floor,p.z),landing=Number.isFinite(sampled)?sampled:hit.floor;
  if(hit.vy<0&&p.y<=landing){p.y=landing;hit.landed=0;hit.vx=0;hit.vz=0;}
 }else{
  hit.landed+=dt;const stand=Math.min(1,Math.max(0,(hit.landed-.45)/.85));hit.tilt=1.35*(1-stand*stand*(3-2*stand));
 }
 return hit.landed>=1.3;
}
