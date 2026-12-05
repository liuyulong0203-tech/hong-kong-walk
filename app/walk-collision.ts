/** Shared metre-scale walking collision. Y is the actor's ground/foot level. */
export type Walker={x:number;y:number;z:number;radius?:number;height?:number;vehicleId?:number};
export type StreetBody={x:number;y:number;z:number;yaw:number;width:number;length:number;height:number;round?:boolean};
/** Separating-axis test for two ground-level vehicle footprints. */
export function bodiesOverlap(a:StreetBody,b:StreetBody,padding=.12){
 if(a.y+a.height<=b.y+.04||b.y+b.height<=a.y+.04)return false;
 if(a.round)return overlapsWalker(b,{x:a.x,y:a.y,z:a.z,radius:a.width/2,height:a.height},padding);
 if(b.round)return overlapsWalker(a,{x:b.x,y:b.y,z:b.z,radius:b.width/2,height:b.height},padding);
 const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw),dx=b.x-a.x,dz=b.z-a.z;
 const c=Math.abs(ca*cb+sa*sb),s=Math.abs(ca*sb-sa*cb),aw=a.width/2,al=a.length/2,bw=b.width/2,bl=b.length/2;
 return Math.abs(dx*ca-dz*sa)<=aw+c*bw+s*bl+padding&&
  Math.abs(dx*sa+dz*ca)<=al+s*bw+c*bl+padding&&
  Math.abs(dx*cb-dz*sb)<=bw+c*aw+s*al+padding&&
  Math.abs(dx*sb+dz*cb)<=bl+s*aw+c*al+padding;
}
export function overlapsWalker(b:StreetBody,p:Walker,padding=0){
 if(p.y+(p.height??1.82)<=b.y+.04||p.y>=b.y+b.height+.04)return false;
 const dx=p.x-b.x,dz=p.z-b.z,r=(p.radius??.45)+padding;
 if(b.round)return dx*dx+dz*dz<(r+b.width/2)**2;
 const c=Math.cos(b.yaw),s=Math.sin(b.yaw),side=dx*c-dz*s,along=dx*s+dz*c;
 const x=Math.max(0,Math.abs(side)-b.width/2),z=Math.max(0,Math.abs(along)-b.length/2);
 return x*x+z*z<r*r;
}
/** Find safe travel along a curved route. Small substeps also cover fast vehicles and corners. */
export function safeTravel(maxDistance:number,at:(distance:number)=>StreetBody,p:Walker,padding=.16){
 if(overlapsWalker(at(0),p,padding))return 0;
 const count=Math.max(1,Math.ceil(maxDistance/.18));let previous=0;
 for(let i=1;i<=count;i++){const d=maxDistance*i/count;if(overlapsWalker(at(d),p,padding)){let lo=previous,hi=d;for(let j=0;j<7;j++){const m=(lo+hi)/2;if(overlapsWalker(at(m),p,padding))hi=m;else lo=m;}return Math.max(0,lo-.025);}previous=d;}
 return maxDistance;
}
