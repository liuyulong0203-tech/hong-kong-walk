/** Small, deterministic contact response; metres and seconds, no render/physics dependency. */
export type PushBody={x:number;y:number;z:number;yaw:number;width:number;length:number;height:number};
export type VehiclePush={x:number;z:number;vx:number;vz:number;hold:number;groundY?:number};
export type VehicleWorldClear=(body:PushBody)=>boolean;
export type VehicleGround=(x:number,z:number,previousY:number)=>number|null;
const unchangedGround:VehicleGround=(_x,_z,y)=>y;
export const createVehiclePush=():VehiclePush=>({x:0,z:0,vx:0,vz:0,hold:0});

/** Same four SAT axes and vertical exclusion as bodiesOverlap; normal points a -> b. */
export function vehicleContact(a:PushBody,b:PushBody,padding=.10){
 if(a.y+a.height<=b.y+.04||b.y+b.height<=a.y+.04)return null;
 const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw);
 const dx=b.x-a.x,dz=b.z-a.z,c=Math.abs(ca*cb+sa*sb),s=Math.abs(ca*sb-sa*cb);
 const aw=a.width/2,al=a.length/2,bw=b.width/2,bl=b.length/2;
 const axes=[[ca,-sa,aw+c*bw+s*bl],[sa,ca,al+s*bw+c*bl],[cb,-sb,bw+c*aw+s*al],[sb,cb,bl+s*aw+c*al]];
 let depth=Infinity,nx=0,nz=0;
 for(const [x,z,r] of axes){const d=dx*x+dz*z,overlap=r+padding-Math.abs(d);if(overlap<0)return null;if(overlap<depth){depth=overlap;const sign=d<0?-1:1;nx=x*sign;nz=z*sign;}}
 return {nx,nz,depth};
}

/** Sweep a bounded displacement through static-world checks; never teleport through walls. */
export function moveVehiclePush(body:PushBody,state:VehiclePush,dx:number,dz:number,clear:VehicleWorldClear,ground:VehicleGround=unchangedGround){
 const requested=Math.hypot(dx,dz),limit=.70;
 // Settled offsets may retain groundY to follow a slope. They do not need a
 // swept footprint query until they actually move horizontally again.
 if(requested<1e-7)return {x:0,z:0,dy:0,blocked:false};
 if(requested>limit){dx*=limit/requested;dz*=limit/requested;}
 const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.16));let x=0,z=0,dy=0,blocked=false;
 for(let i=1;i<=steps;i++){
  const tx=dx*i/steps,tz=dz*i/steps;
  // Bound each correction, not the accumulated offset: sustained contact must not hit
  // an artificial distance wall or teleport the target back to its route.
  const nextY=ground(body.x+tx,body.z+tz,body.y+dy);
  if(nextY===null||!Number.isFinite(nextY)||Math.abs(nextY-(body.y+dy))>.35||!clear({...body,x:body.x+tx,y:nextY,z:body.z+tz})){blocked=true;break;}
  x=tx;z=tz;dy=nextY-body.y;state.groundY=nextY;
 }
 state.x+=x;state.z+=z;return {x,z,dy,blocked:blocked||Math.hypot(x-dx,z-dz)>1e-7};
}

/** Contact pushes the target; the driving car's velocity is never reversed here. */
export function pushVehicleContact(source:PushBody,target:PushBody,state:VehiclePush,relativeSpeed:number,sideSign:number,clear:VehicleWorldClear,ground:VehicleGround=unchangedGround){
 const contact=vehicleContact(source,target);if(!contact)return {x:0,z:0,dy:0,resolved:true,fresh:false};
 const fresh=state.hold<=0,force=Math.min(3,Math.abs(relativeSpeed)*.14+.45);
 const forwardX=Math.sin(source.yaw),forwardZ=Math.cos(source.yaw),sideX=Math.cos(source.yaw),sideZ=-Math.sin(source.yaw);
 // A little lateral slip lets sustained bumper contact clear a lane instead of forming a queue.
 const slip=Math.abs(contact.nx*forwardX+contact.nz*forwardZ)>.65?(.06+Math.min(.09,Math.abs(relativeSpeed)*.003))*sideSign:0;
 let move=moveVehiclePush(target,state,contact.nx*(contact.depth+.025)+sideX*slip,contact.nz*(contact.depth+.025)+sideZ*slip,clear,ground);
 if(move.blocked&&Math.hypot(move.x,move.z)<1e-7){
  // Try pure separation if the optional sideways slip was the only blocked component.
  move=moveVehiclePush(target,state,contact.nx*(contact.depth+.025),contact.nz*(contact.depth+.025),clear,ground);
 }
 if(Math.hypot(move.x,move.z)>1e-7){state.vx=contact.nx*force;state.vz=contact.nz*force;state.hold=.75;}
 const resolved=!vehicleContact(source,{...target,x:target.x+move.x,y:target.y+move.dy,z:target.z+move.z});
 return {...move,resolved,fresh};
}

/** Offset is retained across route sampling and returns gradually only through clear space. */
export function stepVehiclePush(body:PushBody,state:VehiclePush,dt:number,clear:VehicleWorldClear,ground:VehicleGround=unchangedGround,recoverToRoute=true){
 dt=Math.min(.05,Math.max(0,dt));if(!dt)return {x:0,z:0,dy:0,blocked:false};
 state.hold=Math.max(0,state.hold-dt);let dx=state.vx*dt,dz=state.vz*dt;
 const decay=Math.exp(-4*dt);state.vx*=decay;state.vz*=decay;
 const distance=Math.hypot(state.x,state.z);
 if(recoverToRoute&&state.hold===0&&distance>0){const recovery=Math.min(distance,.65*dt);dx-=state.x/distance*recovery;dz-=state.z/distance*recovery;}
 const move=moveVehiclePush(body,state,dx,dz,clear,ground);
 if(move.blocked){state.vx=0;state.vz=0;}return move;
}
