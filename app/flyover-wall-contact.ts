import type {Point} from './bridge-layout';
import type {DriveVehicle} from './vehicle-driving';

type Wall={a:Point;b:Point;tx:number;tz:number;length:number};
type Slide={x:number;z:number;yaw:number;nx:number;nz:number};
export type FlyoverSlide=(v:DriveVehicle,x:number,z:number,yaw:number,travelYaw:number,step:number)=>Slide|undefined;

// The narrow phase uses the two vehicle axes and the wall normal. AABB-only
// contact would also redirect cars in an adjoining lane or beyond an open end.
export function createFlyoverWalls(){
 const cells=new Map<string,Wall[]>(),size=24,skin=.34;
 function add(a:Point,b:Point){
  const dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.01)return;
  const wall={a,b,tx:dx/length,tz:dz/length,length};
  for(let i=Math.floor(Math.min(a[0],b[0])/size);i<=Math.floor(Math.max(a[0],b[0])/size);i++)
   for(let j=Math.floor(Math.min(a[2],b[2])/size);j<=Math.floor(Math.max(a[2],b[2])/size);j++){
    const key=i+','+j,list=cells.get(key);if(list)list.push(wall);else cells.set(key,[wall]);
   }
 }
 const slide:FlyoverSlide=(v,x,z,yaw,travelYaw,step)=>{
  if(!step)return;
  const sx=Math.sin(yaw),cz=Math.cos(yaw),halfW=v.width/2,halfL=v.length/2,r=Math.hypot(halfW,halfL)+skin;
  const fx=Math.sin(travelYaw),fz=Math.cos(travelYaw);
  let best=Infinity,hit:Wall|undefined;
  for(let i=Math.floor((x-r)/size);i<=Math.floor((x+r)/size);i++)for(let j=Math.floor((z-r)/size);j<=Math.floor((z+r)/size);j++){
   const walls=cells.get(i+','+j);if(!walls)continue;
   for(const w of walls){
    const dx=x-w.a[0],dz=z-w.a[2],t=Math.max(0,Math.min(w.length,dx*w.tx+dz*w.tz));
    const gap=Math.hypot(dx-t*w.tx,dz-t*w.tz);
    if(gap>=best||gap>r)continue;
    const wallY=w.a[1]+(w.b[1]-w.a[1])*t/w.length;
    const relative=(w.a[0]+t*w.tx-v.position.x)*sx+(w.a[2]+t*w.tz-v.position.z)*cz;
    if(Math.abs(v.position.y-Math.tan(v.pitch)*relative-wallY)>.7)continue;
    const normalDistance=dx*w.tz-dz*w.tx;
    const extent=halfW*Math.abs(cz*w.tz+sx*w.tx)+halfL*Math.abs(sx*w.tz-cz*w.tx);
    if(Math.abs(normalDistance)>extent+skin)continue;
    const mx=(w.a[0]+w.b[0])/2-x,mz=(w.a[2]+w.b[2])/2-z;
    if(Math.abs(mx*cz-mz*sx)>halfW+skin+w.length*.5*Math.abs(w.tx*cz-w.tz*sx))continue;
    if(Math.abs(mx*sx+mz*cz)>halfL+skin+w.length*.5*Math.abs(w.tx*sx+w.tz*cz))continue;
    const side=Math.sign((v.position.x-w.a[0])*w.tz-(v.position.z-w.a[2])*w.tx)||1;
    if((fx*w.tz-fz*w.tx)*Math.sign(step)*side>.002)continue; // Steering clear of the edge.
    best=gap;hit=w;
   }
  }
  if(!hit)return;
  const {a,tx,tz}=hit,d=(v.position.x-a[0])*tz-(v.position.z-a[2])*tx,side=Math.sign(d)||1;
  const nx=tz*side,nz=-tx*side,clearance=Math.max(0,halfW+skin-.02-Math.abs(d));
  const along=tx*fx+tz*fz,sign=Math.abs(along)>.001?Math.sign(along):(Math.sign(tx*Math.sin(v.yaw)+tz*Math.cos(v.yaw))||1);
  return {x:v.position.x+tx*sign*step+nx*clearance,z:v.position.z+tz*sign*step+nz*clearance,
   yaw:Math.atan2(tx*sign,tz*sign),nx,nz};
 };
 return {add,slide};
}
