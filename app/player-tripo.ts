import * as T from 'three';
import {createPlayerHeroine as createFemale} from './player-female-tripo';
import {createPlayerMale} from './player-male';
import {CHARACTER_OUTFITS,type CharacterId,type OutfitId} from './player-outfits';
import type {Weapon} from './equipment';
import type {MeleeStrike} from './player-melee';

type Avatar=Pick<ReturnType<typeof createFemale>,
 'root'|'ready'|'animate'|'resetPose'|'setWaterAim'|'aimEquipment'|'waterNozzle'|
 'setWeapon'|'setMeleePose'|'setEquipmentVisible'|'pilot'|'scooter'|'helm'|'dispose'>;

/** One stable world root; the second model is fetched only when selected. */
export function createPlayerHeroine(){
 const root=new T.Group();root.name='Selected_city_character';root.visible=false;
 const female=createFemale();female.root.visible=true;root.add(female.root);
 let active:Avatar=female,male:Avatar|undefined;
 let activeId:CharacterId='traveler',requested:CharacterId='traveler';
 let revision=0,disposed=false,failed=false,weapon:Weapon='unarmed',aim=false,equipmentVisible=true;
 let pending=female.ready;
 const initialReady=female.ready;
 root.userData.characterId=activeId;root.userData.characterName=CHARACTER_OUTFITS.traveler.name;
 function applyEquipment(avatar:Avatar){
  avatar.setWeapon(weapon);avatar.setWaterAim(aim);avatar.setEquipmentVisible(equipmentVisible);
 }
 function setCharacter(id:CharacterId):Promise<void>{
  if(disposed)return Promise.reject(Error('角色已释放'));
  if(id!=='leather-man'&&!Object.prototype.hasOwnProperty.call(CHARACTER_OUTFITS,id))
   return Promise.reject(Error('未知角色'));
  if(id===requested&&!failed)return pending;
  requested=id;failed=false;const request=++revision;
  const candidate:Avatar=id==='leather-man'?(male??=createPlayerMale()):female;
  if(!candidate.root.parent)root.add(candidate.root);
  candidate.root.visible=candidate===active;
  root.userData.loading=true;root.userData.requestedCharacter=id;delete root.userData.loadError;
  const selection=candidate.ready.then(()=>{
   if(disposed||request!==revision)return;
   if(id!=='leather-man')female.setCharacter(id as OutfitId);
   active.setMeleePose(null,0);active.root.visible=false;active=candidate;activeId=id;active.root.visible=true;
   applyEquipment(active);active.resetPose();
   root.userData.loading=false;root.userData.characterId=id;
   root.userData.characterName=id==='leather-man'?'黑皮衣旅人':CHARACTER_OUTFITS[id].name;
  }).catch(error=>{
   // A background attempt may fail after the user selected another character.
   // Never cache its rejected promise: the next selection must really retry.
   if(candidate===male){candidate.dispose();male=undefined;}
   if(request===revision&&!disposed){
    failed=true;root.userData.loading=false;root.userData.loadError=true;
   }
   throw error;
  });
  // Callers may ignore preselection; its failure remains observable via ready.
  selection.catch(()=>{});pending=selection;return selection;
 }
 return {
  root,initialReady,get ready(){return pending;},setCharacter,get characterId(){return activeId;},
  animate:(...args:Parameters<Avatar['animate']>)=>active.animate(...args),
  resetPose:()=>active.resetPose(),
  setMeleePose:(strike:MeleeStrike|null,phase=0)=>active.setMeleePose(strike,phase),
  setWaterAim(value:boolean){aim=value;active.setWaterAim(value);},
  aimEquipment:(target:T.Vector3)=>active.aimEquipment(target),
  waterNozzle:(out:T.Vector3)=>active.waterNozzle(out),
  setWeapon(value:Weapon){weapon=value;active.setWeapon(value);},
  setEquipmentVisible(value:boolean){equipmentVisible=value;active.setEquipmentVisible(value);},
  pilot:(dt:number)=>active.pilot(dt),
  scooter:(dt:number,grips?:readonly T.Object3D[])=>active.scooter(dt,grips),
  helm:(dt:number)=>active.helm(dt),
  dispose(){if(disposed)return;disposed=true;revision++;female.dispose();male?.dispose();male=undefined;root.removeFromParent();},
 };
}
