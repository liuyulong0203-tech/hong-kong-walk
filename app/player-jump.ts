export const JUMP_HEIGHT=2.05, GRAVITY=17;
export function createJump(){
 let phase:'ready'|'air'='ready',y=0,velocity=0;
 function reset(floor:number){phase='ready';y=floor;velocity=0;}
 function update(dt:number,floor:number,held:boolean){
  if(phase==='ready'&&y>floor+.42){phase='air';velocity=0;}
  let remaining=Math.max(0,dt);
  while(remaining>1e-10){
   if(phase==='ready'){
    y=floor;
    if(!held)break;
    phase='air';velocity=Math.sqrt(2*GRAVITY*JUMP_HEIGHT);
   }
   // Exact trajectory and landing time; holding space starts the next jump immediately.
   const hit=(velocity+Math.sqrt(Math.max(0,velocity*velocity+2*GRAVITY*Math.max(0,y-floor))))/GRAVITY;
   const step=Math.min(remaining,hit);
   y+=velocity*step-.5*GRAVITY*step*step;velocity-=GRAVITY*step;remaining-=step;
   if(hit<=step+1e-8){y=floor;velocity=0;phase='ready';}else break;
  }
  return state();
 }
 function state(){return {phase,y,velocity,grounded:phase==='ready',locked:false,crouch:0};}
 function launch(height:number,speed:number){y=height;velocity=speed;phase='air';}
 return {reset,update,state,launch};
}
