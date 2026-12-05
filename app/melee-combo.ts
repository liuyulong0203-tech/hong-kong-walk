export type MeleeStrike='left'|'right'|'kick';
export const MELEE_STRIKES:readonly MeleeStrike[]=['left','right','kick'];
export const MELEE_DURATION={left:.46,right:.50,kick:.72};
export const MELEE_DAMAGE={left:20,right:20,kick:32};
/** One buffered press, one impact per strike. Holding a mouse button never auto-combos. */
export function createMeleeCombo(impact:(strike:MeleeStrike)=>void){
 let index=0,time=0,idle=0,queued=false,landed=false,strike:MeleeStrike|null=null;
 function begin(){strike=MELEE_STRIKES[index];time=0;landed=false;idle=0;}
 function press(){if(strike)queued=true;else{if(idle>.9)index=0;begin();}}
 function cancel(){strike=null;time=0;idle=0;index=0;queued=landed=false;}
 function update(dt:number){
  dt=Math.max(0,Math.min(.1,dt));if(!strike){idle+=dt;return;}
  time+=dt;const duration=MELEE_DURATION[strike],hitAt=duration*(strike==='kick'?.5:.45);
  if(!landed&&time>=hitAt){landed=true;impact(strike);}
  if(time>=duration){index=(index+1)%3;strike=null;idle=0;if(queued){queued=false;begin();}}
 }
 return {press,cancel,update,state:()=>({strike,phase:strike?Math.min(1,time/MELEE_DURATION[strike]):0,queued})};
}
