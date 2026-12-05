type Point={x:number;y:number;z:number};
export type PedestrianDeath={age:number;heading:number;tilt:number;floor:number};
export const CORPSE_VISIBLE_SECONDS=18,PEDESTRIAN_RESPAWN_SECONDS=60,PEDESTRIAN_RESPAWN_DISTANCE=90;
export const PEDESTRIAN_BULLET_HITS=2;

/** A non-graphic, grounded collapse. This deliberately has no stand-up phase. */
export function pedestrianDeath(direction:Point,floor:number,fallbackHeading=0):PedestrianDeath{
 const horizontal=Math.hypot(direction.x,direction.z);
 return {age:0,heading:horizontal>.0001?Math.atan2(-direction.x,-direction.z):fallbackHeading,tilt:0,floor};
}
export function stepPedestrianDeath(death:PedestrianDeath,dt:number){
 death.age+=Math.max(0,dt);
 const t=Math.min(1,death.age/.8);death.tilt=Math.PI/2*t*t*(3-2*t);
}
export function pedestrianCorpseVisible(death:PedestrianDeath){return death.age<CORPSE_VISIBLE_SECONDS;}
export function canRespawnPedestrian(death:PedestrianDeath,position:Point,camera:Point,player:Point|null,visible:boolean){
 const near=(p:Point)=>Math.hypot(position.x-p.x,position.y-p.y,position.z-p.z)<=PEDESTRIAN_RESPAWN_DISTANCE;
 return death.age>=PEDESTRIAN_RESPAWN_SECONDS&&!visible&&!near(camera)&&(!player||!near(player));
}
