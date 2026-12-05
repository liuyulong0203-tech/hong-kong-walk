import type {CityPickupSeed} from './city-pickups';
/** Spread supplies across walkable streets and upper walkways, not road centres. */
export function cityPickupSeeds(routes:readonly {p:number[][]}[],clear:(x:number,z:number,y:number)=>boolean):CityPickupSeed[]{
 const cells=new Map<string,CityPickupSeed>();
 const kinds=['pistol','health','star'] as const;
 for(const route of routes){
  let travelled=0,next=7;
  for(let i=1;i<route.p.length;i++){
   const a=route.p[i-1],b=route.p[i],length=Math.hypot(b[0]-a[0],b[2]-a[2]);if(!length||a.length<3||b.length<3)continue;
   while(next<=travelled+length){
    const t=Math.max(0,(next-travelled)/length),x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t,z=a[2]+(b[2]-a[2])*t;
    const cx=Math.floor(x/95),cz=Math.floor(z/95),layer=Math.floor(y/8),key=`${cx}/${cz}/${layer}`;
    if(!cells.has(key)&&Number.isFinite(y)&&clear(x,z,y+.85))cells.set(key,{x,y,z,kind:kinds[Math.abs(cx*17+cz*31+layer*7)%3]});
    next+=78;
   }
   travelled+=length;
  }
 }
 return [...cells.values()];
}
