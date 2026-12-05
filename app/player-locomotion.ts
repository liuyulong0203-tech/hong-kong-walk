import * as T from 'three';

type PoseJoint = Pick<T.Object3D, 'position' | 'rotation' | 'quaternion'>;

type RecoveryFoot = Readonly<{
 enterStart:number; enterEnd:number; exitStart:number; exitEnd:number;
 plantarFlexion:number;
}>;
export type LocomotionProfile = Readonly<{toeCorrection:number; runToeCorrection?:number; recoveryFoot?:RecoveryFoot}>;
const HEROINE_MOTION_PROFILE:LocomotionProfile={toeCorrection:.253};
export const LEATHER_MAN_MOTION_PROFILE:LocomotionProfile={
 toeCorrection:0,
 // The supplied male shoes splay out in their bind mesh. Align their long axes
 // with the running direction without changing his approved walking motion.
 runToeCorrection:.29,
 // After toe-off the folded-back shoe follows its shin, then returns to the
 // forward landing orientation before the next contact. All angles are radians.
 recoveryFoot:{enterStart:.40,enterEnd:.57,exitStart:.66,exitEnd:.83,plantarFlexion:.16},
};

/** Canonical character-space rig: side 0 is physical -X, side 1 is +X.
 * The original heroine's walk IK and periodic sprint poses are shared verbatim.
 * A skinned asset must retarget these deltas through its own bind frames. */
export function createLocomotionPose() {
 const rest=[new T.Vector3(0,.92,0),new T.Vector3(0,1.15,0),new T.Vector3(0,1.48,0)];
 const parents=[-1,0,1];
 for(const sign of [-1,1]){const base=rest.length;rest.push(new T.Vector3(sign*.125,.88,0),new T.Vector3(sign*.14,.46,0),new T.Vector3(sign*.15,.105,.015),new T.Vector3(sign*.18,1.36,0),new T.Vector3(sign*.225,1.085,0));parents.push(0,base,base+1,1,base+3);}
 const bones=rest.map((position,index)=>{const joint=new T.Object3D();joint.position.copy(position);if(parents[index]>=0)joint.position.sub(rest[parents[index]]);return joint;});
 return {bones,rest};
}

export function createPlayerLocomotion(bones: readonly PoseJoint[], rest: readonly T.Vector3[], profile:LocomotionProfile=HEROINE_MOTION_PROFILE) {
 const {toeCorrection,runToeCorrection=toeCorrection,recoveryFoot}=profile;
 let time=0,phase=0,amount=0,runAmount=0,airAmount=0,jumpRise=0,locomotion=0,vaultAmount=0;
 const smooth=(a:number,b:number,v:number)=>T.MathUtils.smoothstep(v,a,b);
 const legShift=new T.Vector3(),footTarget=new T.Quaternion(),chainInverse=new T.Quaternion(),footEuler=new T.Euler(0,0,0,'XYZ');
 // Contact, loading, toe-off, folded recovery, forward drive, next contact.
 const runKeys=[[0,-.65,.32],[.18,-.06,.65],[.39,.62,.28],[.58,.08,2.03],[.79,-1.15,1.48],[1,-.65,.32]];
 // Periodic Hermite interpolation keeps joint velocity continuous across poses and loops.
 function runPose(u:number){let i=0;while(i<runKeys.length-2&&u>runKeys[i+1][0])i++;const a=runKeys[i],b=runKeys[i+1],before=i?runKeys[i-1]:[runKeys[4][0]-1,...runKeys[4].slice(1)],after=i+2<runKeys.length?runKeys[i+2]:[runKeys[1][0]+1,...runKeys[1].slice(1)],span=b[0]-a[0],t=(u-a[0])/span,t2=t*t,t3=t2*t;
  return [1,2].map(k=>{const m0=(b[k]-before[k])/(b[0]-before[0])*span,m1=(after[k]-a[k])/(after[0]-a[0])*span;return (2*t3-3*t2+1)*a[k]+(t3-2*t2+t)*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*m1;});
 }

 function advance(dt:number,speed:number,airborne:boolean,verticalSpeed=0,crouch=0,vault=0,armed=false,aiming=false,weaponSide:0|1=1) {
  dt=Math.min(.05,Math.max(0,dt));time+=dt;amount=T.MathUtils.damp(amount,Math.min(1,speed/1.25),9,dt);runAmount=T.MathUtils.damp(runAmount,speed>3?1:0,7,dt);airAmount=T.MathUtils.damp(airAmount,airborne?1:0,12,dt);
  const landing=T.MathUtils.clamp(crouch,0,1);vaultAmount=T.MathUtils.clamp(vault,0,1);
  jumpRise=T.MathUtils.damp(jumpRise,T.MathUtils.smoothstep(verticalSpeed,-2,4),14,dt);
  const rise=jumpRise,tuck=airAmount*(.09+.16*rise);
  const mix=T.MathUtils.lerp;locomotion=amount*(1-airAmount)*(1-landing);phase+=dt*mix(5.9,13.8,runAmount)*Math.min(1.35,speed/mix(1.35,12,runAmount));
  const toeAlignment=mix(toeCorrection,runToeCorrection,runAmount*locomotion*(1-vaultAmount));
  bones[0].position.y=.92-.025*locomotion-.006*Math.cos(phase*2)*locomotion*(1-runAmount)-.16*landing;bones[0].position.x=Math.sin(phase)*.018*locomotion;bones[0].rotation.set(.025*locomotion+.025*runAmount*locomotion-.035*airAmount,Math.sin(phase)*.055*locomotion,Math.sin(phase)*.023*locomotion*(1-runAmount));
  bones[1].rotation.set(mix(.065,Math.PI/6-.05,runAmount)*locomotion+tuck+.24*landing,-bones[0].rotation.y*.65,-bones[0].rotation.z*.7);bones[2].rotation.x=-bones[1].rotation.x*.45;bones[2].rotation.y=-bones[0].rotation.y*.35+Math.sin(time*.6)*.018*(1-amount);
  for(let s=0;s<2;s++){
   const base=3+s*5,cycle=(phase+s*Math.PI)%(Math.PI*2),u=cycle/(Math.PI*2),stance=mix(.57,.48,runAmount),swingProgress=T.MathUtils.clamp((u-stance)/(1-stance),0,1),swing=Math.sin(Math.PI*swingProgress);
   bones[base].position.copy(rest[base]).sub(rest[0]);
   // Near-linear stance travel, then a smooth low-foot recovery past the support leg.
   const travel=u<stance?1-2*u/stance:-Math.cos(Math.PI*swingProgress);
   const z=travel*mix(.36,.43,runAmount)*locomotion,dy=.775-.025*locomotion-.16*landing-swing*mix(.055,.20,runAmount)*locomotion,L1=.42,L2=.355,d=T.MathUtils.clamp(Math.hypot(z,dy),.1,L1+L2-.00001);
   let hip=-Math.atan2(z,dy)-Math.acos(T.MathUtils.clamp((L1*L1+d*d-L2*L2)/(2*L1*d),-1,1)),knee=Math.PI-Math.acos(T.MathUtils.clamp((L1*L1+L2*L2-d*d)/(2*L1*L2),-1,1));
   const running=runPose(u);hip=mix(hip,running[0]*amount,runAmount);knee=mix(knee,running[1]*amount,runAmount);
   // Both knees fold, with the leading thigh raised higher for a natural airborne pose.
   hip=mix(hip,s===0?-.82-.22*rise:-.30-.12*rise,airAmount);knee=mix(knee,s===0?1.22+.20*rise:.76+.18*rise,airAmount);
   hip=mix(hip,s===0?-1.42:-.95,vaultAmount);knee=mix(knee,s===0?1.92:1.58,vaultAmount);
   hip=mix(hip,-.65,landing);knee=mix(knee,1.30,landing);
   bones[base].rotation.x=hip;bones[base+1].rotation.x=knee;const heel=u<stance?.11*Math.exp(-u*24):.11*smooth(.72,1,swingProgress),toe=u<stance?-.19*smooth(stance*.67,stance,u):-.19*(1-smooth(0,.65,swingProgress));
   bones[base+2].rotation.x=-(hip+knee)+mix(heel+toe,-.20*Math.sin(Math.PI*u),runAmount)*locomotion;
   // The supplied shoes point outward about 14.5 degrees in the rest mesh.
   // Correct toe direction independently of a narrower, gentle walking track.
   const sign=s?1:-1,catwalk=locomotion*(1-runAmount),inward=.12*catwalk*(1-.4*swing)+.055*runAmount*locomotion;
   bones[base].rotation.z=-sign*inward-bones[0].rotation.z*.5;
   bones[base].rotation.y=-bones[0].rotation.y*runAmount*(1-airAmount);
   bones[base+2].rotation.y=-sign*toeAlignment-bones[0].rotation.y;
   bones[base+2].rotation.z=-bones[base].rotation.z-bones[0].rotation.z;
   // Cancel the full parent rotation so high-knee recovery cannot twist the toes outward.
   chainInverse.copy(bones[0].quaternion).multiply(bones[base].quaternion).multiply(bones[base+1].quaternion).invert();
   footTarget.setFromEuler(footEuler.set(u>.39?.85*Math.sin(Math.PI*(u-.39)/.61):-.12*Math.sin(Math.PI*u/.39),-sign*toeAlignment,0,'XYZ'));
   footTarget.premultiply(chainInverse);bones[base+2].quaternion.slerp(footTarget,runAmount*(1-airAmount)*(1-landing));
   if(recoveryFoot){
    const release=smooth(recoveryFoot.enterStart,recoveryFoot.enterEnd,u)*(1-smooth(recoveryFoot.exitStart,recoveryFoot.exitEnd,u));
    const blend=release*runAmount*amount*(1-airAmount)*(1-landing)*(1-vaultAmount);
    // Keep the recovery ankle relaxed relative to its shin instead of forcing
    // the folded leg's shoe to face forward in world space.
    footTarget.setFromEuler(footEuler.set(recoveryFoot.plantarFlexion,-sign*toeAlignment,0,'XYZ'));
    bones[base+2].quaternion.slerp(footTarget,blend);
   }
   bones[base+3].rotation.x=mix(mix(Math.cos(cycle-.18)*.24,Math.cos(cycle-.10)*.78-.04,runAmount)*amount,-.25,airAmount);
   bones[base+3].rotation.z=(s?1:-1)*mix(.025*amount,.30,airAmount);
   bones[base+4].rotation.x=mix(mix(-.13-.06*Math.max(0,-Math.cos(cycle-.18))*amount,-1.22-.18*Math.cos(cycle-.1),runAmount*amount),-.48,airAmount);
  }
  if(armed&&vaultAmount<.1){const shoulder=6+weaponSide*5,elbow=shoulder+1;const mirror=weaponSide?1:-1;bones[shoulder].rotation.x=aiming?-.98:.12+.1*locomotion*Math.cos(phase);bones[shoulder].rotation.z=(aiming?.12:-.08)*mirror;bones[elbow].rotation.x=aiming?-.65:-.38;}
  bones[0].rotation.x+=.24*vaultAmount;
  for(const base of [3,8]){bones[base+3].rotation.x=mix(bones[base+3].rotation.x,-.85,vaultAmount);bones[base+4].rotation.x=mix(bones[base+4].rotation.x,-.7,vaultAmount);}

 }
 const grounded={bodyY:0,legLift:0};
 function ground(rawCorrection:number) {
  const correction=Number.isFinite(rawCorrection)?T.MathUtils.clamp(rawCorrection,-.25,.35):0,stableRun=runAmount*locomotion;
  grounded.bodyY=correction*(1-stableRun)*(1-airAmount)-.3*vaultAmount;
  grounded.legLift=correction*stableRun;
  // Lift sprint leg chains rather than bouncing the entire torso at each footfall.
  legShift.set(0,grounded.legLift,0).applyQuaternion(chainInverse.copy(bones[0].quaternion).invert());
  bones[3].position.add(legShift);bones[8].position.add(legShift);
  return grounded;
 }
 function reset(keepPhase=false) {
  amount=runAmount=airAmount=jumpRise=locomotion=vaultAmount=0;
  if(!keepPhase)time=phase=0;
  bones.forEach(b=>b.rotation.set(0,0,0));
 }
 return {advance,ground,reset};
}
