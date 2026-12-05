export type VaultPoint={x:number;y:number;z:number};
export type VaultRail={a:readonly number[];b:readonly number[];height:number};
export type VaultTarget={x:number;z:number;base:number;top:number;dx:number;dz:number;distance:number};
export type VaultPlan={start:VaultPoint;target:VaultTarget;end:VaultPoint;duration:number;lift:number};

/** A facing ray must actually cross a nearby railing, not just run alongside it. */
export function findVaultRail(rails:Iterable<VaultRail>,p:VaultPoint,dx:number,dz:number):VaultTarget|undefined{
 let best:VaultTarget|undefined;
 const length=Math.hypot(dx,dz);if(length<.001)return;dx/=length;dz/=length;
 for(const {a,b,height} of rails){
  const sx=b[0]-a[0],sz=b[2]-a[2],span=Math.hypot(sx,sz),den=dx*sz-dz*sx;
  if(span<.001||Math.abs(den)/span<.5)continue;
  const ax=a[0]-p.x,az=a[2]-p.z,t=(ax*sz-az*sx)/den,u=(ax*dz-az*dx)/den;
  if(t<.3||t>1.35||u<0||u>1)continue;
  const base=a[1]+(b[1]-a[1])*u;
  if(p.y<base-.25||p.y>base+.95||height>1.5)continue;
  if(!best||t<best.distance)best={x:p.x+dx*t,z:p.z+dz*t,base,top:base+height,dx,dz,distance:t};
 }return best;
}

/** Only the short piece of rail being crossed may be ignored; walls stay solid. */
export function isVaultRail(a:readonly number[],b:readonly number[],target?:VaultTarget){
 if(!target)return false;
 const dx=b[0]-a[0],dz=b[2]-a[2],length2=dx*dx+dz*dz;
 if(length2<1e-8)return false;
 const t=Math.max(0,Math.min(1,((target.x-a[0])*dx+(target.z-a[2])*dz)/length2));
 return Math.hypot(a[0]+t*dx-target.x,a[2]+t*dz-target.z)<.95&&Math.abs(a[1]+t*(b[1]-a[1])-target.base)<.4;
}

export function planVault(start:VaultPoint,target:VaultTarget):VaultPlan{
 const end={x:target.x+target.dx*.95,y:target.base+.12,z:target.z+target.dz*.95};
 return {start:{...start},target,end,duration:.66,lift:Math.max(.9,target.top+.2-Math.min(start.y,end.y))};
}
export function sampleVault(plan:VaultPlan,t:number){
 t=Math.max(0,Math.min(1,t));const {start,end,lift,duration}=plan;
 return {x:start.x+(end.x-start.x)*t,y:start.y+(end.y-start.y)*t+4*lift*t*(1-t),z:start.z+(end.z-start.z)*t,velocityY:(end.y-start.y+4*lift*(1-2*t))/duration};
}
