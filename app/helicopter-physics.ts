import type {DriveVehicle} from './vehicle-driving';
export type HelicopterInput={forward:boolean;back:boolean;turn:number;climb:number;brake:boolean};
const approach=(v:number,t:number,d:number)=>v<t?Math.min(t,v+d):Math.max(t,v-d);
/** Independent horizontal/vertical sweep permits climbing away from a blocked facade. */
export function stepHelicopter(v:DriveVehicle,input:HelicopterInput,dt:number,floor:(x:number,z:number)=>number,clear:(x:number,y:number,z:number,yaw:number)=>boolean){
 const count=Math.max(1,Math.ceil(Math.min(.1,Math.max(0,dt))/.008)),h=Math.min(.1,Math.max(0,dt))/count;let blocked=false;
 for(let i=0;i<count;i++){
  v.rotor=approach(v.rotor||0,1,h*.7);const powered=v.rotor>.72,ground=floor(v.position.x,v.position.z),landed=v.position.y<=ground+.025;
  v.speed=approach(v.speed,powered&&!input.brake&&!landed?(Number(input.forward)-Number(input.back))*42:0,h*(input.brake?14:7));
  v.verticalSpeed=approach(v.verticalSpeed||0,powered&&!input.brake?input.climb*8:0,h*7);
  const yaw=v.yaw+(powered?input.turn*.72*h:0);
  if(clear(v.position.x,v.position.y,v.position.z,yaw))v.yaw=yaw;else blocked=true;
  const d=v.speed*h,x=v.position.x+Math.sin(v.yaw)*d,z=v.position.z+Math.cos(v.yaw)*d;
  if(clear(x,v.position.y,z,v.yaw)){v.position.x=x;v.position.z=z;v.s+=d;}else{v.speed=0;blocked=true;}
  const base=floor(v.position.x,v.position.z),y=Math.max(base,Math.min(650,v.position.y+(v.verticalSpeed||0)*h));
  if(clear(v.position.x,y,v.position.z,v.yaw))v.position.y=y;else{v.verticalSpeed=0;blocked=true;}
  if(v.position.y<=base+.002&&input.climb<=0||v.position.y>=650&&input.climb>0)v.verticalSpeed=0;
  v.pitch=approach(v.pitch,landed?0:v.speed*.0045,h*.4);v.roll=approach(v.roll||0,landed?0:-input.turn*.12,h*.5);
 }
 return {blocked};
}
