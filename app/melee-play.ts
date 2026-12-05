import {createMeleeCombo,type MeleeStrike} from './melee-combo';
export function createMeleePlay(options:{canvas:HTMLCanvasElement;enabled:()=>boolean;pose:(strike:MeleeStrike|null,phase:number)=>void;impact:(strike:MeleeStrike)=>boolean}){
 let hitTime=0;
 const combo=createMeleeCombo(strike=>{if(options.enabled()&&options.impact(strike))hitTime=.18;});
 const attack=()=>{if(options.enabled())combo.press();};
 const down=(e:PointerEvent)=>{if(e.pointerType!=='mouse'||e.button!==0||!options.enabled())return;e.preventDefault();attack();};
 const key=(e:KeyboardEvent)=>{if(e.repeat||e.key.toLowerCase()!=='j'||(e.target as HTMLElement)?.closest?.('input,textarea,select,[contenteditable=true]'))return;attack();};
 function stop(){combo.cancel();hitTime=0;options.pose(null,0);}
 options.canvas.addEventListener('pointerdown',down);window.addEventListener('keydown',key);window.addEventListener('blur',stop);
 const visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
 return {attack,stop,update(dt:number){if(!options.enabled()){stop();return;}hitTime=Math.max(0,hitTime-dt);combo.update(dt);const state=combo.state();options.pose(state.strike,state.phase);},state:()=>({...combo.state(),meleeHit:hitTime>0}),dispose(){stop();options.canvas.removeEventListener('pointerdown',down);window.removeEventListener('keydown',key);window.removeEventListener('blur',stop);document.removeEventListener('visibilitychange',visibility);}};
}
