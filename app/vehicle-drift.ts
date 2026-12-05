const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
const damp=(v:number,to:number,rate:number,dt:number)=>to+(v-to)*Math.exp(-rate*dt);
const excluded=new Set(['scooter','bus','helicopter','yacht']);

/** Rear grip drops only during a deliberate, moving handbrake turn. Normal
 * steering keeps the pre-existing bicycle model and wet-road response. */
export function createVehicleDrift(){
 let amount=0,drifting=false,slipIntensity=0,driftSlip=0;
 function reset(){amount=0;drifting=false;slipIntensity=0;driftSlip=0;}
 function prepare(kind:string,speed:number,turn:number,handbrake:boolean,grounded:boolean,dt:number){
  if(!grounded||excluded.has(kind)||speed<4){reset();return 10;}
  const demand=handbrake&&turn!==0?clamp((speed-5)/9,0,1):0;
  amount=damp(amount,demand,demand>amount?5:6,clamp(dt,0,.1));if(amount<.001)amount=0;
  // Wheels still brake while sliding. A rear-wheel lock sheds less speed than
  // a straight emergency stop, so the tail can move around the corner.
  return 10-demand*6.2;
 }
 function step(yaw:number,travelYaw:number,steer:number,distance:number,wheelbase:number,grip:number,dt:number){
  const nextYaw=yaw+Math.tan(steer)*distance/wheelbase*(1+amount*.32);
  const slip=clamp(angle(nextYaw-travelYaw),-(.45+amount*.10),.45+amount*.10);
  const recovery=9*grip*(1-amount)+3*amount;
  return{yaw:nextYaw,travelYaw:grip>.99&&amount===0?nextYaw:nextYaw-slip*Math.exp(-recovery*dt)};
 }
 function contact(speed:number,yaw:number,travelYaw:number,grounded:boolean){
  if(!grounded||speed<4||amount<.01){drifting=false;slipIntensity=0;driftSlip=0;return;}
  driftSlip=angle(yaw-travelYaw);
  slipIntensity=clamp((Math.abs(driftSlip)-.025)/.45,0,1)*clamp((speed-4)/8,0,1);
  drifting=slipIntensity>.08;
 }
 return{prepare,step,contact,reset,snapshot:()=>({drifting,slipIntensity,driftSlip})};
}
