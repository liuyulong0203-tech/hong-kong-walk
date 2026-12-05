import type {DriveVehicle} from './vehicle-driving';
export type YachtInput={forward:boolean;back:boolean;brake:boolean;turn:number};
const approach=(v:number,to:number,d:number)=>v<to?Math.min(to,v+d):Math.max(to,v-d);
/** Substeps retain swept hull clearance and equivalent acceleration at low frame rates. */
export function stepYacht(v:DriveVehicle,input:YachtInput,dt:number,clear:(x:number,z:number,yaw:number)=>boolean){
 let blocked=false;const frames=Math.max(1,Math.ceil(Math.min(.1,Math.max(0,dt))/.01)),h=Math.min(.1,Math.max(0,dt))/frames;
 for(let i=0;i<frames;i++){
  const speed=Math.abs(v.speed);
  if(input.brake||input.forward&&input.back)v.speed=approach(v.speed,0,(2.5+speed*.18)*h);
  else if(input.forward)v.speed=approach(v.speed,18,(v.speed<0?2.8:2.05*(1-speed/24))*h);
  else if(input.back)v.speed=approach(v.speed,v.speed>.03?0:-2.5,(v.speed>0?2.8:.85)*h);
  else v.speed=approach(v.speed,0,(.09+speed*speed*.0028)*h);
  const turn=input.turn*(.075+Math.min(speed,10)*.022)/(1+Math.max(0,speed-8)*.065)*(v.speed<-.05?-1:1);
  const nextYaw=v.yaw+turn*h,d=v.speed*h,x=v.position.x+Math.sin(nextYaw)*d,z=v.position.z+Math.cos(nextYaw)*d;
  if(!clear(x,z,nextYaw)){v.speed=approach(v.speed,0,10*h);blocked=true;continue;}
  v.position.set(x,0,z);v.yaw=nextYaw;v.s+=d;
 }
 return {blocked};
}
