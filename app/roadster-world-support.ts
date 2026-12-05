import {vehicleSurfaceContact} from './vehicle-surface-contact';
import type {DriveVehicle} from './vehicle-driving';
import type {RoadsterJumpSupport} from './roadster-jump';

type Height=(x:number,z:number,referenceY:number)=>number|null|undefined;
type Options={
 surfaces:readonly Height[];
 drivable:Height;
 inBounds:(x:number,z:number)=>boolean;
 pointClear:(x:number,z:number,y:number)=>boolean;
 headroom:(x:number,z:number,feetY:number,height:number)=>boolean;
 dynamicClear:(vehicle:DriveVehicle,x:number,y:number,z:number,yaw:number)=>boolean;
};

/** World adapters for ballistic vehicle feet. Height candidates come from real
 * surfaces, are validated at their own level, and must lie inside the swept
 * interval. A nearby bridge above the falling car cannot attract it upwards. */
export function createRoadsterWorldSupport(o:Options):RoadsterJumpSupport{
 function ground(x:number,z:number,previousY:number,nextY:number){
  if(![x,z,previousY,nextY].every(Number.isFinite)||previousY<nextY||!o.inBounds(x,z))return null;
  let best:number|null=null;
  for(const reference of[previousY,(previousY+nextY)*.5,nextY])for(const sample of o.surfaces){
   const raw=sample(x,z,reference);if(raw==null||!Number.isFinite(raw))continue;
   const y=o.drivable(x,z,raw);
   if(y==null||!Number.isFinite(y)||y>previousY+.001||y<nextY-.001)continue;
   if(best===null||y>best)best=y;
  }
  return best;
 }
 function clear(v:DriveVehicle,x:number,y:number,z:number,yaw:number){
  if(![x,y,z,yaw,v.width,v.length].every(Number.isFinite)||v.width<=0||v.length<=0)return false;
  const c=Math.cos(yaw),s=Math.sin(yaw),height=1.154+.06;
  // Include the roof's pitch/roll envelope; full width and both ends are probed.
  const tilt=Math.abs(Math.sin(v.pitch||0))*v.length*.5+Math.abs(Math.sin(v.roll||0))*v.width*.5;
  for(const side of[-v.width*.5,0,v.width*.5])for(const along of[-v.length*.5,-v.length*.25,0,v.length*.25,v.length*.5]){
   const xx=x+c*side+s*along,zz=z-s*side+c*along;
   if(!o.inBounds(xx,zz)||!o.headroom(xx,zz,y,height+tilt))return false;
   for(const h of[.08,.65,height+tilt])if(!o.pointClear(xx,zz,y+h))return false;
  }
  return o.dynamicClear(v,x,y,z,yaw);
 }
 const canLand=(v:DriveVehicle,x:number,y:number,z:number,yaw:number)=>vehicleSurfaceContact(x,z,y,yaw,v.width,v.length,(xx,zz,yy)=>o.drivable(xx,zz,yy)??null);
 return{ground,clear,canLand};
}
