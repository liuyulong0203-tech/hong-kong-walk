import * as T from 'three';

export type MeleeStrike='left'|'right'|'kick';
export type MeleePose={strike:MeleeStrike|null;phase:number};
type Joint=Pick<T.Object3D,'position'|'rotation'|'quaternion'>;
type Angles=readonly [number,number,number];
const target=new T.Quaternion(),euler=new T.Euler();
const ease=(a:number,b:number,t:number)=>T.MathUtils.smoothstep(t,a,b);
function blend(joint:Joint,angles:Angles,weight:number){target.setFromEuler(euler.set(...angles,'XYZ'));joint.quaternion.slerp(target,weight);}
function sample(t:number,keys:readonly (readonly [number,number])[]){
 let i=0;while(i<keys.length-2&&t>keys[i+1][0])i++;
 const a=keys[i],b=keys[i+1],u=ease(a[0],b[0],t);return T.MathUtils.lerp(a[1],b[1],u);
}

/** Apply after locomotion and before skin retargeting/grounding. +Z is forward;
 * side 1 (+X) is the character's left, including the supplied male Mixamo skin.
 * Timing and hit detection deliberately belong to the gameplay controller. */
export function applyMeleePose(bones:readonly Joint[],strike:MeleeStrike|null,phase:number){
 if(bones.length<13)return;
 // Locomotion owns arm X/Z and elbow X. Reset the extra attack axes every frame
 // so an interrupted punch cannot leave a twist in the next walk or sprint.
 for(const arm of [6,11])bones[arm].rotation.y=0;
 for(const elbow of [7,12]){bones[elbow].rotation.y=0;bones[elbow].rotation.z=0;}
 if(!strike)return;
 const t=T.MathUtils.clamp(Number.isFinite(phase)?phase:0,0,1);
 const weight=ease(0,.14,t)*(1.-ease(.80,1,t));
 if(weight===0)return;
 const kick=strike==='kick',side=strike==='left'?1:0,sign=side?1:-1;
 const extension=sample(t,kick?[[0,0],[.27,0],[.50,1],[.60,1],[.82,0],[1,0]]:[[0,0],[.20,0],[.45,1],[.53,1],[.78,0],[1,0]]);
 // The non-striking arm stays in guard while the other draws back, extends,
 // and visibly returns; each punch is a distinct mirrored motion.
 for(const s of [0,1]){
  const shoulder=6+s*5,mirror=s?1:-1,active=!kick&&s===side;
  const reach=active?extension:0;
  blend(bones[shoulder],[active?T.MathUtils.lerp(.35,-1.46,reach):-.48,active?-mirror*.06*reach:0,mirror*.07],weight);
  blend(bones[shoulder+1],[active?T.MathUtils.lerp(-1.42,-.06,reach):-1.12,0,0],weight);
 }
 const torsoTwist=kick?-.08:-sign*T.MathUtils.lerp(-.18,.14,extension);
 bones[0].rotation.y+=torsoTwist*.35*weight;
 blend(bones[1],[kick?-.12:.07,torsoTwist,0],weight*.88);
 bones[2].rotation.y-=torsoTwist*.5*weight;
 if(kick){
  // Right knee chambers first, then straightens into a forward front kick.
  // Its shoe remains approximately horizontal at the impact plateau.
  const chamber=sample(t,[[0,0],[.25,1],[.60,1],[.83,.8],[1,0]]);
  const hip=T.MathUtils.lerp(-.92,-1.42,extension)*chamber;
  const knee=T.MathUtils.lerp(1.64,.12,extension)*chamber;
  const ankle=T.MathUtils.lerp(-.43,1.18,extension)*chamber;
  blend(bones[3],[hip,0,-.015],weight);blend(bones[4],[knee,0,0],weight);blend(bones[5],[ankle,.05,0],weight);
  blend(bones[8],[-.04,0,-.03],weight);blend(bones[9],[.08,0,0],weight);blend(bones[10],[-.04,-.05,0],weight);
  bones[0].position.x+=.055*weight;bones[0].position.y-=.025*weight;
 }
}
