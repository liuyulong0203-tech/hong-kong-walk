import type {Material,Object3D} from 'three';

export type OutfitId='traveler';
export type CharacterId=OutfitId|'leather-man';
export const CHARACTER_OUTFITS={
 traveler:{name:'漫游者',jacket:0x7c2825},
} as const;

/** The original girl retains her supplied red-jacket texture and materials. */
export function createOutfitController(){
 let id:OutfitId='traveler';
 function select(next:CharacterId){if(next==='traveler')id=next;}
 return{
  select,
  material:(material:Material)=>material,
  fallback(_root:Object3D){},
  get id(){return id;},
  get name(){return CHARACTER_OUTFITS[id].name;},
 };
}
