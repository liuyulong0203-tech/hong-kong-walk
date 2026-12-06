import type {Weapon} from './equipment';
import type {CharacterId} from './player-outfits';
import {bindFreeWalkLook} from './free-walk-look';
import {getLookSettings} from './settings-runtime';
import * as T from 'three';
import {createPlayerHeroine} from './player-tripo';
import {createJump} from './player-jump';
import type {RoofPlatforms} from './vehicle-roof';
import {planVault,sampleVault,type VaultPlan,type VaultPoint,type VaultTarget} from './player-vault';

export function createThirdPerson(camera:T.PerspectiveCamera,canvas:HTMLCanvasElement,keys:Set<string>,ground:(x:number,z:number,referenceY?:number)=>number,clear:(x:number,z:number,y:number,vault?:VaultTarget)=>boolean,dynamicClear?:(x:number,y:number,z:number)=>boolean,findVault?:(p:VaultPoint,dx:number,dz:number)=>VaultTarget|undefined,platforms?:RoofPlatforms){
 const avatar=createPlayerHeroine(),position=new T.Vector3();let active=false,yaw=0,pitch=.22,velocityY=0,grounded=true,heading=0;
 let vault:VaultPlan|undefined,vaultTime=0,vaultUsed=false;
 let waterAim=false,inputEnabled=true,externalLook=false,meleeActive=false;
 let support:{id:number;local:T.Vector3;yaw:number}|undefined;
 const supportInverse=new T.Matrix4(),carried=new T.Vector3();
 const look=new T.Vector3(),desired=new T.Vector3(),move=new T.Vector3(),old=new T.Vector3(),probe=new T.Vector3(),jumpMotion=createJump();
 function enter(parent:T.Object3D,start:T.Vector3,direction:T.Vector3,initialPitch?:number,keepPointerLock=false){if(initialPitch!==undefined)pitch=initialPitch;if(!keepPointerLock&&document.pointerLockElement===canvas)document.exitPointerLock?.();parent.add(avatar.root);vault=undefined;vaultTime=0;vaultUsed=false;support=undefined;position.copy(start);position.y=ground(position.x,position.z,start.y);yaw=Math.atan2(-direction.x,-direction.z);heading=yaw+Math.PI;jumpMotion.reset(position.y);velocityY=0;grounded=true;active=true;freeLook.resume();avatar.setEquipmentVisible(true);avatar.root.visible=true;camera.fov=60;camera.near=.08;camera.updateProjectionMatrix();update(0);}
 function leave(){waterAim=false;avatar.setWaterAim(false);avatar.setEquipmentVisible(false);active=false;freeLook.suspend();vault=undefined;vaultTime=0;vaultUsed=false;support=undefined;avatar.root.visible=false;if(document.pointerLockElement===canvas)document.exitPointerLock();}
 function lookAround(dx:number,dy:number){if(!active||!inputEnabled)return;const settings=getLookSettings(),scale=.0026*settings.lookSensitivity;yaw-=dx*scale;pitch=T.MathUtils.clamp(pitch+dy*scale*(settings.invertY?-1:1),-Math.PI*5/12,1.05);}
 const freeLook=bindFreeWalkLook(canvas,()=>active&&inputEnabled&&!externalLook,lookAround);
 function safe(x:number,z:number,y:number){if(dynamicClear&&!dynamicClear(x,Math.max(position.y,ground(x,z,position.y)),z))return false;for(const [dx,dz] of [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]])if(!clear(x+dx,z+dz,y)||ground(x+dx,z+dz,position.y)-position.y>.42)return false;return true;}
 function vaultClear(p:VaultPoint,target:VaultTarget){
  if(dynamicClear&&!dynamicClear(p.x,p.y,p.z))return false;
  for(const [dx,dz] of [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]])for(const height of [.35,.85,1.55])if(!clear(p.x+dx,p.z+dz,p.y+height,target))return false;
  return ground(p.x,p.z,p.y)<p.y+.42;
 }
 function update(dt:number){if(!active)return;dt=Math.min(.05,Math.max(0,dt));
  const forward=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),right=Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
  // Mouse yaw is persistent. Keyboard movement never steers or recentres the camera.
  heading=yaw+Math.PI;
  const speed=forward||right?(meleeActive?.35:keys.has('shift')?12:1.35):0;
  // Use the horizontal camera basis, including when looking up; normalize diagonals.
  move.set(-Math.sin(yaw)*forward+Math.cos(yaw)*right,0,-Math.cos(yaw)*forward-Math.sin(yaw)*right).normalize().multiplyScalar(speed*dt);
  old.copy(position);let remaining=dt,vaultPose=0;
  if(!meleeActive&&!vault&&!vaultUsed&&keys.has(' ')&&grounded&&findVault){
   const target=findVault(position,-Math.sin(yaw),-Math.cos(yaw));
   if(target){const plan=planVault(position,target);let clearPath=true;for(let i=1;i<=32;i++)if(!vaultClear(sampleVault(plan,i/32),target)){clearPath=false;break;}
    if(clearPath){support=undefined;vault=plan;vaultTime=0;vaultUsed=true;grounded=false;}
   }
  }
  if(vault){
   const slice=Math.min(dt,vault.duration-vaultTime),n=Math.max(1,Math.ceil(slice/.01));let blocked=false;
   for(let i=0;i<n;i++){const next=sampleVault(vault,(vaultTime+slice/n)/vault.duration);if(!vaultClear(next,vault.target)){blocked=true;break;}vaultTime+=slice/n;position.set(next.x,next.y,next.z);velocityY=next.velocityY;}
   vaultPose=Math.sin(Math.PI*Math.min(1,vaultTime/vault.duration));grounded=false;remaining=0;
   if(blocked||vaultTime>=vault.duration-1e-8){jumpMotion.launch(position.y,velocityY);remaining=blocked?0:Math.max(0,dt-slice);vault=undefined;}
  }
  if(!vault){
   const steps=Math.max(1,Math.ceil(move.length()/.12)),fraction=dt?remaining/dt:0;
   for(let i=0;i<steps;i++){const dx=move.x/steps*fraction,dz=move.z/steps*fraction;if(dx!==0&&safe(position.x+dx,position.z,position.y+.85))position.x+=dx;if(dz!==0&&safe(position.x,position.z+dz,position.y+.85))position.z+=dz;}
   const roof=platforms?.at(position.x,position.z,position.y),terrain=ground(position.x,position.z,position.y),floor=roof?Math.max(terrain,roof.y):terrain;
   const motion=jumpMotion.update(remaining,floor,!meleeActive&&keys.has(' '));position.y=motion.y;velocityY=motion.velocity;grounded=motion.grounded;if(grounded)vaultUsed=false;
   if(grounded&&roof&&Math.abs(position.y-roof.y)<.08){support={id:roof.id,local:position.clone().applyMatrix4(supportInverse.copy(roof.matrix).invert()),yaw:Math.atan2(roof.matrix.elements[8],roof.matrix.elements[10])};}else support=undefined;
  }
  const distance=Math.hypot(position.x-old.x,position.z-old.z);
  avatar.root.position.copy(position);avatar.root.rotation.y=heading;
  avatar.animate(dt,dt?distance/dt:0,!grounded,velocityY,0,vaultPose);syncView();
 }
 // The traffic renderer supplies the same frame matrix used for the visible body.
 // Carry after traffic simulation so the avatar and chase camera never lag a car.
 function followPlatform(){if(!active||!support||!grounded||vault)return;
  const frame=platforms?.get(support.id);
  if(!frame){support=undefined;grounded=false;jumpMotion.launch(position.y,0);return;}
  carried.copy(support.local).applyMatrix4(frame.matrix);
  if(carried.distanceToSquared(position)>100||![.35,.85,1.55].every(h=>clear(carried.x,carried.z,carried.y+h))){support=undefined;grounded=false;jumpMotion.launch(position.y,0);return;}
  const nextYaw=Math.atan2(frame.matrix.elements[8],frame.matrix.elements[10]);yaw+=Math.atan2(Math.sin(nextYaw-support.yaw),Math.cos(nextYaw-support.yaw));support.yaw=nextYaw;
  position.copy(carried);jumpMotion.reset(position.y);heading=yaw+Math.PI;syncView();
 }
 function syncView(){
  avatar.root.position.copy(position);avatar.root.rotation.y=heading;
  look.copy(position);look.y+=waterAim?1.48:1.23;if(waterAim){look.x-=Math.cos(yaw)*.72;look.z+=Math.sin(yaw)*.72;}
  // Looking up rotates the view from shoulder height instead of orbiting below the ground.
  // Keep the chase distance while looking up so the avatar does not fill the sky view.
  const armPitch=Math.max(0,pitch),distance=waterAim?2.4:5,arm=distance*Math.cos(armPitch);
  desired.set(Math.sin(yaw)*arm,distance*Math.sin(armPitch),Math.cos(yaw)*arm).add(look);
  // Shorten the chase arm before a building or hillside, instead of seeing through it.
  for(let i=1;i<=24;i++){probe.copy(look).lerp(desired,i/24);if(probe.y<ground(probe.x,probe.z,position.y)+.25||!clear(probe.x,probe.z,probe.y)){desired.lerp(look,1-Math.max(.12,(i-2)/24));break;}}
  camera.position.copy(desired);
  look.set(-Math.sin(yaw)*Math.cos(pitch),-Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)).add(camera.position);
  camera.lookAt(look);
 }
 return{captureLook:freeLook.capture,setMeleePose(strike:'left'|'right'|'kick'|null,phase:number){meleeActive=!!strike;avatar.setMeleePose(strike,phase);},lookAround,resetPose:avatar.resetPose,setCharacter:(id:CharacterId)=>avatar.setCharacter(id),get characterId(){return avatar.characterId;},updateForPhoto(dt:number,viewHeading:number,faceHeading:number){yaw=viewHeading-Math.PI;update(dt);yaw=faceHeading-Math.PI;heading=faceHeading;avatar.root.rotation.y=faceHeading;},idle(dt:number){avatar.animate(dt,0,false,0,0);},setInputEnabled(value:boolean){inputEnabled=value;value?freeLook.resume():freeLook.suspend();},setExternalLook(owned:boolean,resume:boolean){externalLook=owned;freeLook.reset();if(resume)freeLook.resume(true);},setWaterAim(value:boolean){waterAim=value;avatar.setWaterAim(value);},aimEquipment:avatar.aimEquipment,waterNozzle:avatar.waterNozzle,setWeapon:(weapon:Weapon)=>avatar.setWeapon(weapon),root:avatar.root,get ready(){return avatar.ready;},initialReady:avatar.initialReady,position,enter,leave,updatePilot:(dt:number)=>avatar.pilot(dt),updateHelm:(dt:number)=>avatar.helm(dt),updateScooter:(dt:number,grips?:readonly T.Object3D[])=>avatar.scooter(dt,grips),ride(parent:T.Object3D,seat:T.Vector3){leave();parent.add(avatar.root);avatar.root.position.copy(seat);avatar.root.rotation.set(0,0,0);avatar.root.visible=true;avatar.animate(0,0,false,0,0);},update,followPlatform,get vehicleId(){return support?.id;},get active(){return active;},info:()=>({active,grounded,velocityY,heading,supportVehicleId:support?.id,jumpPhase:vault?'vault':jumpMotion.state().phase,character:avatar.characterId==='leather-man'?'tripo-leather-man':'tripo-heroine',characterId:avatar.characterId,position:position.toArray()}),dispose(){leave();avatar.dispose();freeLook.dispose();}};
}
