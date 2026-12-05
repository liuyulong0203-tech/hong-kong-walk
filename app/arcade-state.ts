export type PickupKind='pistol'|'health'|'star'|'money';
export type ArcadeState={money:number;health:number;armour:number;danger:number;pistolOwned:boolean;ammo:number};
export const PISTOL_AMMO=24,MAX_AMMO=120;
export function createArcadeState():ArcadeState{return {money:0,health:100,armour:0,danger:0,pistolOwned:false,ammo:0};}
/** Returning false leaves a full-health/no-wanted pickup in the world. */
export function collectArcadePickup(state:ArcadeState,kind:PickupKind,amount=0):string|null{
 if(kind==='pistol'){
  if(state.pistolOwned&&state.ammo>=MAX_AMMO)return null;
  const first=!state.pistolOwned,added=Math.min(PISTOL_AMMO,MAX_AMMO-state.ammo);
  state.pistolOwned=true;state.ammo+=added;return first?`已拾取手枪 · ${added} 发子弹`:`手枪弹药 +${added}`;
 }
 if(kind==='health'){
  const added=Math.min(35,100-state.health);if(added<=0)return null;
  state.health+=added;return `生命 +${added}`;
 }
 if(kind==='star'){if(state.danger===0)return null;state.danger=0;return '通缉已清除';}
 const cash=Math.max(0,Math.floor(amount));if(!Number.isFinite(cash)||cash===0)return null;
 state.money=Math.min(99999999,state.money+cash);return `现金 +$${cash}`;
}
export function spendPistolRound(state:ArcadeState){if(!state.pistolOwned||state.ammo<=0||state.health<=0)return false;state.ammo--;return true;}
export function registerPedestrianShot(state:ArcadeState,killed=false){if(killed)state.danger=Math.max(1,state.danger);}
export function registerPoliceKilled(state:ArcadeState){state.danger=Math.max(3,state.danger);}
export function damagePlayer(state:ArcadeState,amount:number){
 if(!Number.isFinite(amount)||amount<=0)return 0;
 const hit=Math.ceil(amount),absorbed=Math.min(state.armour,hit);state.armour-=absorbed;
 const lost=Math.min(state.health,hit-absorbed);state.health-=lost;return lost;
}
