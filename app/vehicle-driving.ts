import * as T from 'three';
import type {FlyoverSlide} from './flyover-wall-contact';
import {stepHelicopter} from './helicopter-physics';
import {stepYacht} from './yacht-physics';
import {createRoadsterJump,type RoadsterJumpSupport} from './roadster-jump';
import {createVehicleDrift} from './vehicle-drift';
import {bindFreeWalkLook} from './free-walk-look';
import {createEngineAudio} from './engine-audio';
import {getLookSettings} from './settings-runtime';
export type DriveVehicle={id:number;kind:string;name?:string;position:T.Vector3;yaw:number;pitch:number;speed:number;steer?:number;length:number;width:number;wheelbase?:number;s:number;jetActive?:boolean;jetThrust?:number;jetCooldown?:number;jetHeight?:number;drifting?:boolean;slipIntensity?:number;driftSlip?:number;travelYaw?:number;verticalSpeed?:number;rotor?:number;damage?:number;roll?:number;rollTime?:number;jolt?:number;rollSign?:number};
export const VEHICLE_NAMES:Record<string,string>={scooter:'外卖小电驴',mclaren:'迈凯伦 P1',harbourgt:'维港 GT',silverwedge:'银翼楔形跑车',teslaroadster:'Roadster · 银色电动跑车',helicopter:'银青双引擎直升机',yacht:'橄榄金运动游艇',sedan:'私家车',taxi:'香港的士',suv:'SUV',bus:'双层巴士',ferrari:'法拉利风格跑车',porsche:'保时捷风格跑车',lamborghini:'兰博基尼风格跑车'};
export function createVehicleDriving(camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,keys:Set<string>,surface:(x:number,z:number,y:number)=>number|null,clear:(v:DriveVehicle,x:number,y:number,z:number,yaw:number)=>boolean,flightFloor:(x:number,z:number)=>number=()=>0,surfaceSpeedFactor:(x:number,z:number,y:number)=>number=()=>1,roadsterJumpSupport?:RoadsterJumpSupport,flyoverSlide?:FlyoverSlide){
 const engine=createEngineAudio(),roadsterJump=createRoadsterJump(roadsterJumpSupport),drift=createVehicleDrift();
 let scrapeGrace=0;
 let inputEnabled=true;let roadGrip=1,travelYaw=0,surfaceFactor=1;let vehicle:DriveVehicle|null=null,steer=0,orbit=0,pitch=.24,blocked=false,view=0;const target=new T.Vector3(),eye=new T.Vector3(),lastFollowPosition=new T.Vector3(),cameraSample=new T.Vector3();let cameraPullback=0;
 const freeLook=bindFreeWalkLook(canvas,()=>!!vehicle&&inputEnabled,(dx,dy)=>{const settings=getLookSettings(),scale=.003*settings.lookSensitivity;orbit-=dx*scale;pitch=T.MathUtils.clamp(pitch+dy*scale*(settings.invertY?-1:1),-.12,1.05);});
 function unlockAudio(){if(vehicle)engine.unlock();}
 canvas.addEventListener('click',unlockAudio);
 function clearDrift(v:DriveVehicle|null){drift.reset();if(v){v.drifting=false;v.slipIntensity=0;v.driftSlip=0;v.travelYaw=v.yaw;}}
 function follow(dt:number){if(!vehicle)return;const v=vehicle;if(v.kind==='helicopter'){const angle=v.yaw+orbit,distance=view===2?26:17;target.copy(v.position).add(new T.Vector3(0,1.6,0));eye.set(-Math.sin(angle)*distance,3+distance*Math.sin(view===2?.65:pitch),-Math.cos(angle)*distance).add(v.position);if(view===1){eye.set(.52,2.12,v.name==='警用直升机'?3.45:1.25).applyAxisAngle(new T.Vector3(0,1,0),v.yaw).add(v.position);target.copy(eye).add(new T.Vector3(Math.sin(angle)*30,Math.sin(-pitch+.24)*30,Math.cos(angle)*30));}eye.y=Math.max(flightFloor(eye.x,eye.z)+.5,eye.y);camera.position.lerp(eye,dt?1-Math.exp(-7*dt):1);camera.fov=T.MathUtils.damp(camera.fov,view===1?76:64,3,dt);camera.updateProjectionMatrix();camera.lookAt(target);return;}if(v.kind==='yacht'){const distance=view===2?32:24,angle=v.yaw+orbit;target.copy(v.position).add(new T.Vector3(0,1.9,0));eye.set(-Math.sin(angle)*distance,2.3+distance*Math.sin(view===2?.63:pitch),-Math.cos(angle)*distance).add(v.position);if(view===1){eye.set(.94,2.85,-.62).applyAxisAngle(new T.Vector3(0,1,0),v.yaw).add(v.position);target.copy(eye).add(new T.Vector3(Math.sin(angle)*30,Math.sin(-pitch+.24)*30,Math.cos(angle)*30));}eye.y=Math.max(1,eye.y);camera.position.lerp(eye,dt?1-Math.exp(-6*dt):1);camera.fov=T.MathUtils.damp(camera.fov,view===1?76:62,3,dt);camera.updateProjectionMatrix();camera.lookAt(target);return;}
  // Transport the camera with the car before smoothing its relative offset. A world-space
  // chase changes the car-camera distance whenever frame times vary, making the car pulse.
  camera.position.add(v.position).sub(lastFollowPosition);lastFollowPosition.copy(v.position);
  // Keep the gentle speed-dependent pullback without deriving it from frame-time lag.
  const desiredPullback=view===1?0:view===2?Math.max(0,v.speed)*.09:Math.min(.65,Math.max(0,v.speed)*.018);
  cameraPullback=dt?T.MathUtils.damp(cameraPullback,desiredPullback,5,dt):desiredPullback;
  const h=v.kind==='bus'?3.0:view===0?1.05:1.3,distance=(view===1?2:view===2?18:v.length*.55+3.85)+cameraPullback;camera.fov=T.MathUtils.damp(camera.fov,view===1?72:view===0?60:64,3,dt);camera.updateProjectionMatrix();target.copy(v.position).add(new T.Vector3(Math.sin(v.yaw)*2,h,Math.cos(v.yaw)*2));eye.set(-Math.sin(v.yaw+orbit)*distance,h+distance*Math.sin(view===2?.72:pitch),-Math.cos(v.yaw+orbit)*distance).add(v.position);if(view===1){eye.copy(v.position).add(new T.Vector3(Math.sin(v.yaw)*(v.length*.5+.3),h+.35,Math.cos(v.yaw)*(v.length*.5+.3)));target.copy(eye).add(new T.Vector3(Math.sin(v.yaw+orbit)*25,-2+pitch*5,Math.cos(v.yaw+orbit)*25));}for(let i=1;i<=16;i++){const p=cameraSample.copy(target).lerp(eye,i/16),y=surface(p.x,p.z,v.position.y);if(y!==null&&p.y<y+.3){eye.lerp(target,1-Math.max(.2,(i-1)/16));break;}}camera.position.lerp(eye,dt?1-Math.exp(-9*dt):1);camera.lookAt(target);}
 function update(dt:number){if(!vehicle)return;if(!inputEnabled){roadsterJump.pause();engine.pause();return;}dt=Math.min(.10,Math.max(0,dt));const v=vehicle,forward=keys.has('w')||keys.has('arrowup'),back=keys.has('s')||keys.has('arrowdown'),handbrake=keys.has(' '),turn=Number(keys.has('a')||keys.has('arrowleft'))-Number(keys.has('d')||keys.has('arrowright')),max=v.kind==='scooter'?50/3.6:v.kind==='bus'?16.7:50,accel=v.kind==='scooter'?2.1:v.kind==='bus'?1.7:['ferrari','porsche','lamborghini','harbourgt','mclaren','silverwedge','teslaroadster'].includes(v.kind)?4.3:3.4;
  const wheelbase=v.kind==='scooter'?1.4:typeof v.wheelbase==='number'&&Number.isFinite(v.wheelbase)&&v.wheelbase>1?v.wheelbase:Math.max(2.7,v.length*.58);
  if(v.kind==='helicopter'){const r=stepHelicopter(v,{forward,back,turn,brake:handbrake,climb:Number(keys.has('e'))-Number(keys.has('q'))},dt,flightFloor,(x,y,z,yaw)=>clear(v,x,y,z,yaw));blocked=r.blocked;engine.update((v.rotor||0)*12,forward||keys.has('e'),v.kind,dt);follow(dt);return;}
  if(v.kind==='yacht'){const r=stepYacht(v,{forward,back,brake:handbrake,turn},dt,(x,z,yaw)=>clear(v,x,0,z,yaw));blocked=r.blocked;engine.update(v.speed,forward&&!handbrake,v.kind,dt);follow(dt);return;}
  if((v.rollTime||0)>0||Math.abs(v.roll||0)>.8){clearDrift(v);v.speed=0;engine.update(0,false,v.kind,dt);follow(dt);return;}
  const desiredFactor=v.jetActive?surfaceFactor:T.MathUtils.clamp(surfaceSpeedFactor(v.position.x,v.position.z,v.position.y),.5,1);
  const nextFactor=T.MathUtils.damp(surfaceFactor,desiredFactor,4,dt);
  // Spread the modest kerb/paving speed loss over several frames. Never turn a
  // change of surface into a collision or an immediate speed clamp.
  if(nextFactor<surfaceFactor)v.speed*=nextFactor/surfaceFactor;
  surfaceFactor=nextFactor;
  const brakeRate=drift.prepare(v.kind,v.speed,turn,handbrake,!v.jetActive,dt);
  const approach=(value:number,to:number,d:number)=>value<to?Math.min(to,value+d):Math.max(to,value-d);
  if(handbrake||forward&&back)v.speed=approach(v.speed,0,(handbrake?brakeRate:10)*roadGrip*dt);else if(forward)v.speed=approach(v.speed,max*surfaceFactor,(v.speed<0?8*roadGrip:accel*surfaceFactor*Math.sqrt(roadGrip))*dt);else if(back)v.speed=approach(v.speed,v.speed>.05?0:-3,(v.speed>0?8*roadGrip:1.8*Math.sqrt(roadGrip))*dt);else v.speed=approach(v.speed,0,(.85+Math.abs(v.speed)*.035)*dt);
  steer=T.MathUtils.damp(steer,turn*(.44/(1+Math.abs(v.speed)*.065)),4.5,dt);v.steer=steer;blocked=false;
  if(v.kind==='teslaroadster'){const hop=roadsterJump.update(v,{pressed:keys.has('e'),turn},dt);blocked=hop.blocked;if(hop.handled){clearDrift(v);travelYaw=v.yaw;engine.update(v.speed,forward&&!handbrake,v.kind,dt,0,v.jetThrust);follow(dt);return;}}
  const steps=Math.max(1,Math.ceil(Math.abs(v.speed)*dt/.18));
  for(let i=0;i<steps;i++){
   const step=v.speed*dt/steps,direction=drift.step(v.yaw,travelYaw,steer,step,wheelbase,roadGrip,dt/steps);
   travelYaw=direction.travelYaw;
   let heading=direction.yaw,x=v.position.x+Math.sin(travelYaw)*step,z=v.position.z+Math.cos(travelYaw)*step;
   const slide=flyoverSlide?.(v,x,z,heading,travelYaw,step);
   const supported=(x:number,z:number,yaw:number)=>{
    const y=surface(x,z,v.position.y);
    return y!==null&&Math.abs(y-v.position.y)<=.28+Math.abs(step)*.5&&clear(v,x,y,z,yaw)?y:null;
   };
   let y:number|null=null;
   if(slide){
    heading=slide.yaw;
    x=slide.x;z=slide.z;y=supported(x,z,heading);
    if(y!==null){
     const speed=Math.abs(v.speed),normalSpeed=Math.max(0,-v.speed*(Math.sin(travelYaw)*slide.nx+Math.cos(travelYaw)*slide.nz));
     const impact=scrapeGrace>0?0:normalSpeed/120,wear=Math.abs(step)*(.0008+.00007*speed);
     v.damage=Math.min(1,(v.damage||0)+impact+wear);
     if(impact>0)v.jolt=Math.max(v.jolt||0,Math.min(.12,normalSpeed*.009));
     clearDrift(v);travelYaw=heading;
    }
   }else y=supported(x,z,heading);
   scrapeGrace=(slide&&y!==null) ? .2 : Math.max(0,scrapeGrace-dt/steps);
   if(y===null){
    const impact=Math.abs(v.speed);v.damage=Math.min(1,(v.damage||0)+Math.max(0,impact-2)/65);
    v.jolt=Math.min(.5,impact*.015);v.speed=impact>3?-v.speed*.18:0;blocked=true;clearDrift(v);travelYaw=v.yaw;break;
   }
   v.s+=step;v.yaw=heading;v.position.set(x,y,z);
  }
  drift.contact(v.speed,v.yaw,travelYaw,!blocked);Object.assign(v,drift.snapshot());v.travelYaw=travelYaw;
  // Sample grade over the wheelbase, independent of movement speed and swept substeps.
  // Tiny elevation seams must not become near-vertical instantaneous slopes.
  const halfWheelbase=wheelbase*.5;
  const axleX=Math.sin(v.yaw)*halfWheelbase,axleZ=Math.cos(v.yaw)*halfWheelbase;
  const frontY=surface(v.position.x+axleX,v.position.z+axleZ,v.position.y);
  const rearY=surface(v.position.x-axleX,v.position.z-axleZ,v.position.y);
  const maxAxleRise=.28+halfWheelbase*.5;
  if(frontY!==null&&rearY!==null&&Math.abs(frontY-v.position.y)<=maxAxleRise&&Math.abs(rearY-v.position.y)<=maxAxleRise)
   v.pitch=T.MathUtils.damp(v.pitch,-Math.atan2(frontY-rearY,wheelbase),6,dt);
  engine.update(v.speed,forward&&!handbrake,v.kind,dt,v.slipIntensity);follow(dt);
 }
 return{captureLook:freeLook.capture,abortJump:()=>roadsterJump.abort(vehicle),resetJump:()=>roadsterJump.reset(vehicle?.kind==='teslaroadster'?vehicle:null),setInputEnabled(enabled:boolean){inputEnabled=enabled;if(!enabled){roadsterJump.pause();clearDrift(vehicle);}enabled?freeLook.resume():freeLook.suspend();},setRoadGrip(value:number){roadGrip=T.MathUtils.clamp(value,.25,1);},get vehicle(){return vehicle;},get active(){return !!vehicle;},enter(v:DriveVehicle){scrapeGrace=0;if(vehicle?.jetActive)roadsterJump.abort(vehicle);roadsterJump.reset(v.kind==='teslaroadster'?v:null);if(document.pointerLockElement===canvas)document.exitPointerLock?.();engine.start();vehicle=v;clearDrift(v);freeLook.resume();surfaceFactor=surfaceSpeedFactor(v.position.x,v.position.z,v.position.y);travelYaw=v.yaw;steer=0;v.steer=0;lastFollowPosition.copy(v.position);cameraPullback=0;v.speed=0;orbit=0;pitch=v.kind==='yacht'?.32:v.kind==='helicopter'?.24:.17;view=0;blocked=false;keys.clear();camera.fov=v.kind==='helicopter'?64:v.kind==='yacht'?62:60;camera.updateProjectionMatrix();follow(0);},leave(){if(vehicle?.jetActive&&!roadsterJump.abort(vehicle))return null;engine.stop();const v=vehicle;roadsterJump.reset();clearDrift(v);if(v){v.speed=0;v.verticalSpeed=0;}vehicle=null;freeLook.suspend();keys.clear();return v;},update,recover(){if(vehicle&&Math.abs(vehicle.speed)<.5){vehicle.roll=0;vehicle.rollTime=0;vehicle.pitch=0;vehicle.damage=0;}},pauseAudio:()=>engine.pause(),toggleAudio:()=>engine.toggle(),cycleView(){view=(view+1)%3;orbit=0;follow(0);},info:()=>({...roadsterJump.snapshot(vehicle),drifting:!!vehicle?.drifting,slipIntensity:vehicle?.slipIntensity||0,driftSlip:vehicle?.driftSlip||0,travelYaw:vehicle?.travelYaw??vehicle?.yaw??0,active:!!vehicle,audio:engine.info(),aircraft:vehicle?.kind==='helicopter',altitude:Math.round(vehicle?.position.y||0),verticalSpeed:Math.round((vehicle?.verticalSpeed||0)*10)/10,rotor:Math.round((vehicle?.rotor||0)*100),marine:vehicle?.kind==='yacht',speedKnots:Math.round(Math.abs(vehicle?.speed||0)*1.94384),camera:(vehicle?.kind==='helicopter'?['跟随机位',vehicle.name==='警用直升机'?'机头视角':'驾驶舱','高位跟随']:vehicle?.kind==='yacht'?['跟船','驾驶舱','高位跟船']:['跟车','车头','高位跟车'])[view],gear:vehicle&&(vehicle.kind==='scooter'||vehicle.kind==='teslaroadster')?(Math.abs(vehicle.speed)<.15?'N':vehicle.speed<0?'R':'D'):Math.abs(vehicle?.speed||0)<.15?'N':(vehicle?.speed||0)<0?'R':String(Math.min(6,1+Math.floor(Math.abs(vehicle?.speed||0)/8.5))),steer,id:vehicle?.id,kind:vehicle?.kind,name:vehicle?vehicle.name||VEHICLE_NAMES[vehicle.kind]||'汽车':'',speedKmh:Math.round(Math.abs(vehicle?.speed||0)*3.6),reverse:(vehicle?.speed||0)<-.05,blocked,damage:Math.round((vehicle?.damage||0)*100),overturned:Math.abs(vehicle?.roll||0)>.8,position:vehicle?.position.toArray()}),dispose(){if(vehicle?.jetActive)roadsterJump.abort(vehicle);roadsterJump.reset();freeLook.dispose();engine.dispose();vehicle=null;canvas.removeEventListener('click',unlockAudio);}};
}
