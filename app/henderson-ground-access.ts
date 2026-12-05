import * as T from 'three';
import {HENDERSON_COLUMNS,HENDERSON_PODIUM} from './henderson-podium';
import {hendersonLandscapeSurface} from './henderson-landscape';
import {hendersonLowerCoreBlocked} from './henderson-lower-lobby';
import {hendersonWaterSculptureBlocked} from './henderson-water-sculpture';

type Frame={x:number;z:number;base:number;yaw:number};
type Ground=(x:number,z:number)=>number;
/** The street-level opening below the first pedestrian deck. Its floor comes
 * from the visible site surfaces, independently of the elevated podium datum.
 * Inputs are in the original building world frame (after layout.inverse).
 * The ground callback can use layout.forward to sample relocated site ground. */
export function hendersonGroundAccess(frame:Frame,plan:T.CurvePath<T.Vector3>,ground:Ground,streetLandscape?:ReturnType<typeof hendersonLandscapeSurface>){
 const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw),outline=plan.getSpacedPoints(240),bounds=new T.Box3().setFromPoints(outline),landscape=streetLandscape??hendersonLandscapeSurface(frame,ground);
 const local=(x:number,z:number)=>{const dx=x-frame.x,dz=z-frame.z;return{x:dx*c-dz*s,z:dx*s+dz*c};};
 const world=(x:number,z:number)=>({x:frame.x+x*c+z*s,z:frame.z-x*s+z*c});
 const pointIn=(x:number,z:number)=>{if(x<bounds.min.x||x>bounds.max.x||z<bounds.min.z||z>bounds.max.z)return false;let hit=false;for(let i=0,j=outline.length-1;i<outline.length;j=i++){const a=outline[i],b=outline[j];if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)hit=!hit;}return hit;};
 const at=(u:number)=>plan.getPointAt(((u%1)+1)%1);
 // Match the model's six centres, tangent orientations and rounded rectangles.
 const columns=HENDERSON_COLUMNS.map(a=>{let u=0,best=Infinity;for(let i=0;i<1800;i++){const q=at(i/1800),d=(q.x-a.x)**2+(q.z-a.z)**2;if(d<best){best=d;u=i/1800;}}const tangent=at(u+.001).sub(at(u)),yaw=Math.atan2(tangent.x,tangent.z);return{...a,yaw,c:Math.cos(yaw),s:Math.sin(yaw),halfWidth:.975,halfDepth:1.25,radius:.62};});
 // Retain the actual rear living wall; the rest of the tower's old survey
 // footprint is no longer a solid wall at ground level.
 const wallPoint=(u:number)=>{const q=at(u).multiplyScalar(.83),t=at(u+.0001).sub(at(u)).normalize();q.add(new T.Vector3(-t.z,0,t.x).multiplyScalar(-1.22));q.x-=3*T.MathUtils.smoothstep(q.x,10,15.2);return q;};
 const wall=Array.from({length:241},(_,i)=>wallPoint(.51+i*.46/240));
 const ceiling=frame.base+HENDERSON_PODIUM.lobby-.26;
 const active=(reference:number)=>Number.isFinite(reference)&&reference<ceiling-.7;
 function columnBlocked(x:number,z:number){return columns.some(a=>{const dx=x-a.x,dz=z-a.z,u=dx*a.c-dz*a.s,v=dx*a.s+dz*a.c,qx=Math.max(Math.abs(u)-(a.halfWidth-a.radius),0),qz=Math.max(Math.abs(v)-(a.halfDepth-a.radius),0);return qx*qx+qz*qz<=(a.radius+.035)**2;});}
 function wallBlocked(x:number,z:number){for(let i=1;i<wall.length;i++){const a=wall[i-1],b=wall[i],dx=b.x-a.x,dz=b.z-a.z,t=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1);if(Math.hypot(x-a.x-dx*t,z-a.z-dz*t)<.24)return true;}return false;}
 function height(x:number,z:number,reference:number){if(!active(reference))return;const raised=landscape.height(x,z);if(raised!==undefined)return raised;const q=local(x,z);if(!pointIn(q.x,q.z))return;return ground(x,z);}
 /** false deliberately replaces the obsolete survey-footprint obstruction.
  * Use only for Henderson's low level; undefined preserves all upper levels. */
 function blocked(x:number,z:number,y:number){if(!active(y-.85))return;const q=local(x,z);if(Math.abs(q.x)>32||Math.abs(q.z)>28)return false;return hendersonWaterSculptureBlocked(q.x,q.z,y-frame.base)||columnBlocked(q.x,q.z)||wallBlocked(q.x,q.z)||hendersonLowerCoreBlocked(q.x,q.z,y-frame.base)||landscape.blocked(x,z,y);}
 /** An early result for the actual undercroft; outside it retain other city
  * collision checks and use blocked only to exempt Henderson's old footprint. */
 function clear(x:number,z:number,y:number){if(!active(y-.85))return;const q=local(x,z);if(Math.abs(q.x)>32||Math.abs(q.z)>28)return;if(hendersonWaterSculptureBlocked(q.x,q.z,y-frame.base)||columnBlocked(q.x,q.z)||wallBlocked(q.x,q.z)||hendersonLowerCoreBlocked(q.x,q.z,y-frame.base)||landscape.blocked(x,z,y))return false;const floor=height(x,z,y-.85);if(floor===undefined||y-.85>floor+.42)return;return y>=floor-.1&&y<ceiling;}
 return{height,clear,blocked,contains:(x:number,z:number)=>{const q=local(x,z);return pointIn(q.x,q.z)||landscape.contains(x,z);},columns,world,local,ceiling,landscape};
}
