import * as T from 'three';
import {createPlayerLocomotion} from './player-locomotion';
import {applyMeleePose,type MeleeStrike} from './player-melee';
import {createEquipment,type Weapon} from './equipment';
import {heroineMaterial} from './heroine-material';
import {createOutfitController,type CharacterId,CHARACTER_OUTFITS} from './player-outfits';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

let asset:ReturnType<GLTFLoader['loadAsync']>|undefined;
let armOwnership:Promise<Uint8Array>|undefined;
function loadArms(){return armOwnership??=fetch('/characters/heroine-arm-weights.bin').then(r=>{if(!r.ok)throw Error('Arm weights unavailable');return r.arrayBuffer();}).then(b=>new Uint8Array(b)).catch(e=>{armOwnership=undefined;throw e;});}
/** User-supplied static Tripo mesh with an approximate runtime humanoid rig.
 * UVs and PBR maps are preserved; not a supplied motion capture rig.
 */
export function createPlayerHeroine(){
 const outfit=createOutfitController();
 const root=new T.Group();root.name='Tripo_Hong_Kong_heroine';root.visible=false;
 const body=new T.Group();root.add(body);const equipment=createEquipment();equipment.root.position.set(.243,.815,.06);body.add(equipment.root);
 const placeholder=new T.Group(),loadingMaterial=new T.MeshStandardMaterial({color:0x7c2825,roughness:.85}),loadingBody=new T.Mesh(new T.CapsuleGeometry(.20,.88,4,8),loadingMaterial),loadingHead=new T.Mesh(new T.SphereGeometry(.14,12,8),new T.MeshStandardMaterial({color:0xe2b7a0}));loadingBody.position.y=.77;loadingHead.position.y=1.51;placeholder.add(loadingBody,loadingHead);root.add(placeholder);root.userData.loading=true;
 function removePlaceholder(){placeholder.removeFromParent();loadingBody.geometry.dispose();loadingHead.geometry.dispose();loadingMaterial.dispose();(loadingHead.material as T.Material).dispose();}
 function setCharacter(id:CharacterId){outfit.select(id);root.userData.characterId=outfit.id;root.userData.characterName=outfit.name;loadingMaterial.color.set(CHARACTER_OUTFITS[outfit.id].jacket);}
 setCharacter('traveler');
 // SkinnedMesh updates its bindMatrixInverse in updateMatrixWorld, not updateWorldMatrix.
 function syncSkin(){root.updateWorldMatrix(true,false);root.updateMatrixWorld(true);}
let equipmentAim=false,meleeStrike:MeleeStrike|null=null,meleePhase=0;
let disposed=false,mesh:T.SkinnedMesh|undefined;
 const bones:T.Bone[]=[],rest:T.Vector3[]=[],feet:number[]=[];let fallback:{root:T.Group;animate:(dt:number,speed:number,air:boolean,vault?:number)=>void;setMeleePose:(strike:MeleeStrike|null,phase?:number)=>void}|undefined;
 function alignEquipmentGrip(){if(!bones[12])return;if(equipment.weapon==='pistol')equipment.root.position.set(.025,-.215,.035);else equipment.root.position.set(.018,-.270,.06);}
 const smooth=(a:number,b:number,v:number)=>T.MathUtils.smoothstep(v,a,b);
 function bone(name:string,x:number,y:number,z:number,parent=-1){const b=new T.Bone();b.name=name;const p=parent<0?new T.Vector3():rest[parent];b.position.set(x-p.x,y-p.y,z-p.z);if(parent>=0)bones[parent].add(b);else body.add(b);bones.push(b);rest.push(new T.Vector3(x,y,z));body.updateWorldMatrix(true,true);return bones.length-1;}
 const ready=Promise.all([asset??=new GLTFLoader().loadAsync('/characters/heroine-tripo.glb'),loadArms()]).then(([gltf,armMask])=>{
  if(disposed)return;
  gltf.scene.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(gltf.scene),scale=1.72/(bounds.max.y-bounds.min.y),center=bounds.getCenter(new T.Vector3());let source:T.Mesh|undefined;gltf.scene.traverse(o=>{if(o instanceof T.Mesh)source=o;});if(!source)throw Error('Character mesh missing');
  const geometry=source.geometry.clone().applyMatrix4(source.matrixWorld);geometry.translate(-center.x,-bounds.min.y,-center.z);geometry.scale(scale,scale,scale);
  bone('Hips',0,.92,0);bone('Spine',0,1.15,0,0);bone('Head',0,1.48,0,1);
  for(const sign of [-1,1]){const hip=bone('Thigh'+sign,sign*.125,.88,0,0),knee=bone('Knee'+sign,sign*.14,.46,0,hip);bone('Foot'+sign,sign*.15,.105,.015,knee);const shoulder=bone('Shoulder'+sign,sign*.18,1.36,0,1);bone('Elbow'+sign,sign*.225,1.085,0,shoulder);}
  bones[12].add(equipment.root);alignEquipmentGrip();
  const pos=geometry.getAttribute('position'),indices=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);
  if(armMask.length!==pos.count)throw Error('Character weight mismatch');
  for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),side=x<0?3:8,parts=new Map<number,number>();const put=(b:number,w:number)=>parts.set(b,(parts.get(b)||0)+w);
   if(y<.94){const leg=(1-smooth(.74,.94,y))*(1-smooth(.60,.72,y)*(1-smooth(.02,.09,Math.abs(x)))),low=1-smooth(.40,.53,y),foot=1-smooth(.09,.17,y);const torso=smooth(.86,1.22,y);put(0,(1-leg)*(1-torso));put(1,(1-leg)*torso);put(side,leg*(1-low));put(side+1,leg*low*(1-foot));put(side+2,leg*low*foot);}
   else {const head=smooth(1.42,1.51,y);const torso=smooth(.86,1.22,y);put(0,(1-head)*(1-torso));put(1,(1-head)*torso);put(2,head);}
   // Offline surface/texture segmentation separates hands from adjacent denim.
   const arm=armMask[i]/255,elbow=1-smooth(1.03,1.16,y);for(const [b,w] of parts)parts.set(b,w*(1-arm));put(side+3,arm*(1-elbow));put(side+4,arm*elbow);
   const sorted=[...parts].filter(v=>v[1]>0).sort((a,b)=>b[1]-a[1]).slice(0,4),total=sorted.reduce((s,v)=>s+v[1],0);sorted.forEach(([b,w],k)=>{indices[i*4+k]=b;weights[i*4+k]=w/total;});
   if(y<.025)feet.push(i);
  }
  // Separate the tiny generated hand/denim contact membranes before articulation.
  const sourceIndex=geometry.index!,kept:number[]=[];for(let i=0;i<sourceIndex.count;i+=3){const ids=[sourceIndex.getX(i),sourceIndex.getX(i+1),sourceIndex.getX(i+2)],ys=ids.map(v=>pos.getY(v)),ws=ids.map(v=>armMask[v]/255);if(Math.max(...ys)<1.09&&Math.min(...ys)>.68&&Math.max(...ws)-Math.min(...ws)>.65)continue;kept.push(...ids);}geometry.setIndex(kept);
  const clothing=(m:T.Material)=>outfit.material(heroineMaterial(m));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));mesh=new T.SkinnedMesh(geometry,Array.isArray(source.material)?source.material.map(clothing):clothing(source.material));mesh.name='Tripo_heroine_skinned';body.add(mesh);syncSkin();mesh.bind(new T.Skeleton(bones));mesh.castShadow=false;mesh.receiveShadow=true;mesh.frustumCulled=false;removePlaceholder();root.userData.loading=false;root.userData.loaded=true;root.userData.source='Tripo user GLB';root.userData.rig='approximate procedural humanoid';
 }).catch(async()=>{asset=undefined;if(disposed)return;const {createPlayerHeroine}=await import('./player-heroine');if(disposed)return;fallback=createPlayerHeroine();await (fallback as any).ready;if(disposed)return;outfit.fallback(fallback.root);removePlaceholder();root.userData.loading=false;fallback.root.visible=true;body.add(fallback.root);root.userData.loadError=true;});
 const palmRest=[new T.Vector3(-.25,.87,.035),new T.Vector3(.25,.87,.035)];
 const ikTarget=new T.Vector3(),ikTip=new T.Vector3(),ikOrigin=new T.Vector3(),ikFrom=new T.Vector3(),ikTo=new T.Vector3(),ikRotation=new T.Quaternion(),ikParent=new T.Quaternion();
 function gripHands(grips?:readonly T.Object3D[]){if(!mesh||!grips)return;
  for(let side=0;side<2;side++){const elbow=side?12:7,shoulder=side?11:6,target=grips[side];if(!target)continue;target.getWorldPosition(ikTarget);
   // Two-bone CCD, seeded with the relaxed riding pose. Palm contact remains on
   // the actual steering grip while leaning, turning, or climbing a slope.
   for(let iteration=0;iteration<10;iteration++)for(const index of [elbow,shoulder]){const joint=bones[index];ikTip.copy(palmRest[side]).sub(rest[elbow]);bones[elbow].localToWorld(ikTip);joint.getWorldPosition(ikOrigin);ikFrom.copy(ikTip).sub(ikOrigin).normalize();ikTo.copy(ikTarget).sub(ikOrigin).normalize();ikRotation.setFromUnitVectors(ikFrom,ikTo);joint.parent!.getWorldQuaternion(ikParent);ikRotation.premultiply(ikParent.clone().invert()).multiply(ikParent);joint.quaternion.premultiply(ikRotation);joint.updateWorldMatrix(true,true);}
  }syncSkin();mesh.skeleton.update();
 }
 const p=new T.Vector3(),locomotion=createPlayerLocomotion(bones,rest);
 function setMeleePose(strike:MeleeStrike|null,phase=0){meleeStrike=strike;meleePhase=phase;fallback?.setMeleePose(strike,phase);}
 function animate(dt:number,speed:number,airborne:boolean,verticalSpeed=0,crouch=0,vault=0){if(disposed)return;if(fallback){fallback.setMeleePose(equipment.weapon==='unarmed'&&!airborne&&vault<.01?meleeStrike:null,meleePhase);fallback.animate(dt,speed,airborne,vault);return;}if(!mesh)return;
  locomotion.advance(dt,speed,airborne,verticalSpeed,crouch,vault,equipment.weapon!=='unarmed',equipmentAim);
  applyMeleePose(bones,equipment.weapon==='unarmed'&&!airborne&&vault<.01?meleeStrike:null,meleePhase);
  body.position.y=0;syncSkin();mesh.skeleton.update();let min=Infinity;const pos=mesh.geometry.getAttribute('position');for(const i of feet){p.fromBufferAttribute(pos,i);mesh.applyBoneTransform(i,p);min=Math.min(min,p.y);}
  body.position.y=locomotion.ground(-min).bodyY;syncSkin();mesh.skeleton.update();
 }
 return {root,ready,animate,setCharacter,setMeleePose,resetPose(){setMeleePose(null,0);locomotion.reset(true);body.position.set(0,0,0);animate(0,0,false,0,0);},get characterId(){return outfit.id;},setWaterAim:(value:boolean)=>{equipmentAim=value;},aimEquipment:equipment.aim,waterNozzle:equipment.nozzle,setWeapon:(weapon:Weapon)=>{equipment.select(weapon);if(weapon!=='unarmed')setMeleePose(null,0);alignEquipmentGrip();},setEquipmentVisible:(value:boolean)=>{equipment.root.visible=value;},pilot(dt:number){animate(dt,0,false);if(mesh){bones[0].position.y=.62;for(const base of [3,8]){bones[base].rotation.set(-1.35,0,0);bones[base+1].rotation.x=1.5;bones[base+2].rotation.x=-.15;bones[base+3].rotation.set(-.48,0,base===3?-.09:.09);bones[base+4].rotation.x=-.9;}body.position.y=0;syncSkin();}},scooter(dt:number,grips?:readonly T.Object3D[]){animate(dt,0,false);if(mesh){bones[0].position.set(0,.84,0);bones[0].rotation.set(0,0,0);bones[1].rotation.set(.07,0,0);bones[2].rotation.set(-.04,0,0);for(const base of [3,8]){bones[base].rotation.set(-1.20,0,base===3?-.12:.12);bones[base+1].rotation.set(1.32,0,0);bones[base+2].rotation.set(-.12,0,0);bones[base+3].rotation.set(-.85,0,base===3?-.20:.20);bones[base+4].rotation.set(-.40,0,0);}body.position.y=0;syncSkin();mesh.skeleton.update();gripHands(grips);}},helm(dt:number){animate(dt,0,false,0,0);if(mesh){for(const base of [3,8]){bones[base+3].rotation.x=-.92;bones[base+4].rotation.x=-.53;bones[base+3].rotation.z=base===3?-.12:.12;}syncSkin();}},dispose(){equipment.dispose();disposed=true;removePlaceholder();mesh?.geometry.dispose();if(mesh)for(const m of Array.isArray(mesh.material)?mesh.material:[mesh.material])m.dispose();mesh?.skeleton.dispose();root.removeFromParent();}};
}
