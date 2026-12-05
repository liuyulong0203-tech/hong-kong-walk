export type VehicleSummonAnchor = {x:number;y:number;z:number};
export type VehicleSummonSegment = {
 a:readonly number[];b:readonly number[];dx:number;dz:number;lengthSq:number;width:number;
};
export type VehicleSummonSpot = {x:number;y:number;z:number;yaw:number;distance:number};
export const VEHICLE_SUMMON_LIMITS = {
 radius:100,minDistance:4,maxSegments:32,maxCandidates:256,endClearance:.5,edgeClearance:.35,
} as const;

/** Search ordinary road lanes without moving an actor. The caller validates
 * actual tyre support, headroom and occupied space, then commits the summon.
 * Planar distance is intentional: a person on a footbridge can call a car to
 * the road below. The support probe uses road height, never the person's floor. */
export function findVehicleSummonSpot(
 anchor:VehicleSummonAnchor,segments:readonly VehicleSummonSegment[],width:number,length:number,
 validate:(x:number,y:number,z:number,yaw:number)=>number|null,
):VehicleSummonSpot|null {
 if(![anchor.x,anchor.y,anchor.z,width,length].every(Number.isFinite)||width<=0||length<=0)return null;
 const halfLength=length/2,halfWidth=width/2,endMargin=halfLength+VEHICLE_SUMMON_LIMITS.endClearance;
 const nearby:{segment:VehicleSummonSegment;length:number;station:number;distance:number}[]=[];
 for(const segment of new Set(segments)){
  const {a,b,dx,dz,width:roadWidth,lengthSq}=segment;
  if(![a[0],a[1],a[2],b[0],b[1],b[2],dx,dz,lengthSq,roadWidth].every(Number.isFinite))continue;
  const segmentLength=Math.hypot(dx,dz);
  if(segmentLength<endMargin*2||roadWidth<width+VEHICLE_SUMMON_LIMITS.edgeClearance*2)continue;
  const projected=((anchor.x-a[0])*dx+(anchor.z-a[2])*dz)/segmentLength;
  const station=Math.max(endMargin,Math.min(segmentLength-endMargin,projected));
  const x=a[0]+dx*station/segmentLength,z=a[2]+dz*station/segmentLength;
  const distance=Math.hypot(x-anchor.x,z-anchor.z);
  // A wide road's usable lane may be closer than its centre line.
  if(distance-roadWidth/2>VEHICLE_SUMMON_LIMITS.radius)continue;
  nearby.push({segment,length:segmentLength,station,distance});
 }
 nearby.sort((a,b)=>a.distance-b.distance);
 const candidates:VehicleSummonSpot[]=[],seen=new Set<string>();
 for(const row of nearby.slice(0,VEHICLE_SUMMON_LIMITS.maxSegments)){
  const {segment:s,length:span,station}=row,nx=s.dz/span,nz=-s.dx/span;
  const sideRoom=s.width/2-halfWidth-VEHICLE_SUMMON_LIMITS.edgeClearance;
  const laneOffset=Math.min(s.width/4,sideRoom),yaw=Math.atan2(s.dx,s.dz);
  for(const along of [0,-6,6,-12,12]){
   const at=station+along;
   if(at<endMargin||at>span-endMargin)continue;
   for(const side of [laneOffset,-laneOffset,0]){
    const t=at/span,x=s.a[0]+s.dx*t+nx*side,z=s.a[2]+s.dz*t+nz*side;
    const distance=Math.hypot(x-anchor.x,z-anchor.z);
    if(distance<VEHICLE_SUMMON_LIMITS.minDistance||distance>VEHICLE_SUMMON_LIMITS.radius)continue;
    // The minimum centre distance alone is insufficient for a long vehicle.
    const relativeX=anchor.x-x,relativeZ=anchor.z-z;
    if(Math.abs(relativeX*s.dx/span+relativeZ*s.dz/span)<halfLength+.8&&Math.abs(relativeX*nx+relativeZ*nz)<halfWidth+.8)continue;
    const y=s.a[1]+(s.b[1]-s.a[1])*t;
    const key=[x,y,z,yaw].map(n=>n.toFixed(3)).join(',');
    if(seen.has(key))continue;
    seen.add(key);candidates.push({x,y,z,yaw,distance});
   }
  }
 }
 candidates.sort((a,b)=>a.distance-b.distance);
 for(const candidate of candidates.slice(0,VEHICLE_SUMMON_LIMITS.maxCandidates)){
  const y=validate(candidate.x,candidate.y,candidate.z,candidate.yaw);
  if(y!==null&&Number.isFinite(y))return {...candidate,y};
 }
 return null;
}
