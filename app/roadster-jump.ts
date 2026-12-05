import type {DriveVehicle} from './vehicle-driving';

export const ROADSTER_JUMP={height:2.5,gravity:14,cooldown:4,burst:.22,maxAirTime:4,maxSweep:.12} as const;
export type RoadsterJumpSupport={
 /** Highest drivable support crossed by the descending feet segment. Equal
  * heights query the launch support; never return a deck above previousFeetY. */
 ground:(x:number,z:number,previousFeetY:number,nextFeetY:number)=>number|null;
 /** Full car-body clearance in the air, without requiring ground contact. */
 clear:(vehicle:DriveVehicle,x:number,feetY:number,z:number,yaw:number)=>boolean;
 /** All tyres/body footprint need a continuous support; a centre point alone
  * is not a valid landing on a narrow ledge or bridge edge. */
 canLand?:(vehicle:DriveVehicle,x:number,feetY:number,z:number,yaw:number)=>boolean;
};
type Launch={x:number;y:number;z:number;yaw:number;pitch:number};
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));

/** A short ballistic hop for one controlled Roadster. No hover/repeated thrust. */
export function createRoadsterJump(support?:RoadsterJumpSupport){
 let owner:DriveVehicle|null=null,launch:Launch|null=null,held=false,age=0,verticalSpeed=0;
 function zero(v:DriveVehicle){v.jetActive=false;v.jetThrust=0;v.jetHeight=0;v.verticalSpeed=0;}
 function reset(v?:DriveVehicle|null){if(owner)zero(owner);owner=v?.kind==='teslaroadster'?v:null;launch=null;held=false;age=0;verticalSpeed=0;if(owner){zero(owner);owner.jetCooldown=Math.max(0,owner.jetCooldown||0);}}
 function snapshot(v:DriveVehicle|null=owner){const eligible=v?.kind==='teslaroadster';return{jetActive:!!eligible&&!!v?.jetActive,jetCooldown:eligible?Math.max(0,v?.jetCooldown||0):0,jetReady:!!eligible&&!!support&&!v?.jetActive&&(v?.jetCooldown||0)<=0,jetHeight:eligible?Math.max(0,v?.jetHeight||0):0};}
 function land(v:DriveVehicle,y:number){v.position.y=y;zero(v);verticalSpeed=0;age=0;}
 function restore(v:DriveVehicle){
  if(!launch||!support)return false;
  // Usually the launch point is still free. Small alternate offsets accommodate
  // traffic that has since driven into it, while retaining a real support face.
  for(const radius of[0,2.8,5.6])for(let i=0;i<(radius?8:1);i++){
   const angle=i*Math.PI/4,x=launch.x+Math.sin(angle)*radius,z=launch.z+Math.cos(angle)*radius;
   const y=support.ground(x,z,launch.y+.24,launch.y-.24);
   if(y===null||!Number.isFinite(y)||Math.abs(y-launch.y)>.25||!support.clear(v,x,y,z,launch.yaw)||support.canLand&&!support.canLand(v,x,y,z,launch.yaw))continue;
   v.position.x=x;v.position.z=z;v.yaw=launch.yaw;v.pitch=launch.pitch;v.speed=0;land(v,y);return true;
  }
  return false;
 }
 /** Returns false if all nearby recovery supports became obstructed. The car
  * keeps falling in place; a caller teleporting it can call reset afterwards. */
 function abort(v:DriveVehicle|null=owner){if(!v||!v.jetActive){if(v)zero(v);return true;}v.speed=0;v.jetThrust=0;verticalSpeed=Math.min(0,verticalSpeed);return restore(v);}
 function pause(){held=true;}
 function update(v:DriveVehicle,input:{pressed:boolean;turn:number;paused?:boolean},elapsed:number){
  if(v!==owner)reset(v);
  if(v.kind!=='teslaroadster'||!support)return{handled:false,blocked:false,launched:false,landed:false};
  if(input.paused){pause();return{handled:!!v.jetActive,blocked:false,launched:false,landed:false};}
  const dt=clamp(Number.isFinite(elapsed)?elapsed:0,0,.1);if(!dt)return{handled:!!v.jetActive,blocked:false,launched:false,landed:false};
  v.jetCooldown=Math.max(0,(v.jetCooldown||0)-dt);
  const edge=input.pressed&&!held;held=input.pressed;
  let launched=false,landed=false,blocked=false;
  if(edge&&!v.jetActive&&(v.jetCooldown||0)<=0&&!(v.rollTime||0)&&Math.abs(v.roll||0)<.8){
   const y=support.ground(v.position.x,v.position.z,v.position.y+.08,v.position.y-.08);
   let room=y!==null&&Number.isFinite(y)&&Math.abs(y-v.position.y)<=.09&&(!support.canLand||support.canLand(v,v.position.x,y,v.position.z,v.yaw));
   // Refuse to fire below low bridges: verify the complete vertical clearance
   // envelope before applying the one-shot launch impulse.
   if(room)for(let h=0;h<=ROADSTER_JUMP.height+.001;h+=.1)if(!support.clear(v,v.position.x,v.position.y+h,v.position.z,v.yaw)){room=false;break;}
   if(room){launch={x:v.position.x,y:v.position.y,z:v.position.z,yaw:v.yaw,pitch:v.pitch};age=0;verticalSpeed=Math.sqrt(2*ROADSTER_JUMP.gravity*ROADSTER_JUMP.height);v.jetActive=true;v.jetCooldown=ROADSTER_JUMP.cooldown;launched=true;}
   else blocked=true;
  }
  if(!v.jetActive)return{handled:false,blocked,launched,landed};
  const steps=Math.max(3,Math.ceil(dt/.008),Math.ceil((Math.abs(v.speed)+Math.abs(verticalSpeed)+ROADSTER_JUMP.gravity*dt)*dt/ROADSTER_JUMP.maxSweep)),h=dt/steps;
  for(let i=0;i<steps&&v.jetActive;i++){
   age+=h;
   const nextYaw=v.yaw+clamp(input.turn,-1,1)*.20*h,travel=v.speed*h,x=v.position.x+Math.sin(nextYaw)*travel,z=v.position.z+Math.cos(nextYaw)*travel;
   if(support.clear(v,x,v.position.y,z,nextYaw)){v.position.x=x;v.position.z=z;v.yaw=nextYaw;v.s+=travel;}
   else{const impact=Math.abs(v.speed);v.damage=Math.min(1,(v.damage||0)+Math.max(0,impact-2)/65);v.jolt=Math.min(.5,impact*.015);v.speed=0;blocked=true;}
   const previousY=v.position.y,nextY=previousY+verticalSpeed*h-.5*ROADSTER_JUMP.gravity*h*h;verticalSpeed-=ROADSTER_JUMP.gravity*h;
   const floor=nextY<=previousY?support.ground(v.position.x,v.position.z,previousY,nextY):null;
   if(floor!==null&&Number.isFinite(floor)&&floor<=previousY+.001&&floor>=nextY-.001&&support.clear(v,v.position.x,floor,v.position.z,v.yaw)){
    if(!support.canLand||support.canLand(v,v.position.x,floor,v.position.z,v.yaw)){land(v,floor);landed=true;break;}
    // A corner over a ledge cannot be parked there. Recover before penetrating
    // the deck, or keep the last clear pose until a recovery point frees up.
    blocked=true;v.speed=0;if(restore(v)){landed=true;break;}verticalSpeed=0;
    v.verticalSpeed=0;v.jetThrust=0;continue;
   }
   if(support.clear(v,v.position.x,nextY,v.position.z,v.yaw))v.position.y=nextY;
   else{blocked=true;if(nextY>previousY)verticalSpeed=Math.min(0,verticalSpeed);else if(restore(v)){landed=true;break;}}
   if(age>ROADSTER_JUMP.maxAirTime||launch&&v.position.y<launch.y-8){blocked=true;if(restore(v)){landed=true;break;}v.speed=0;}
   v.verticalSpeed=verticalSpeed;v.jetHeight=Math.max(0,v.position.y-(launch?.y??v.position.y));
   v.jetThrust=age<ROADSTER_JUMP.burst?1-age/ROADSTER_JUMP.burst:0;
  }
  return{handled:true,blocked,launched,landed};
 }
 return{update,snapshot,reset,abort,pause};
}
