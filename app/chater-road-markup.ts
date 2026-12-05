import * as T from 'three';
import type {JunctionAssetsData} from './junction-assets';
import {PhotoGeometry,type Point} from './photo-geometry';
import {pavementPlan} from './chater-site-plan';
const C=Math.cos(.278),S=Math.sin(.278);
const local=(x:number,z:number)=>[(x-206)*C+(z-535)*S,-(x-206)*S+(z-535)*C];
const world=(u:number,v:number):[number,number]=>[206+u*C-v*S,535+u*S+v*C];
/** User-marked removals affect both visual crossings and pedestrian routing.
 * Keep approaches for traffic signals and vehicle stop-line logic. */
export function applyChaterRoadMarkup(data:JunctionAssetsData,height:(x:number,z:number,y:number)=>number|undefined){
 let removed=0,extended=0,repositioned=0;
 for(const j of data.junctions)for(const a of j.arms){
  const [u,v]=local(a.point[0],a.point[2]);
  const removeNorth=v> -60&&v< -54&&u> -70&&u<38;
  // The aerial markup replaces the whole duplicated Queen's Road / Garden
  // Road cluster with two explicit approaches below. Inferred intersections
  // 983/984 had painted several overlapping diagonal crossings under the bridge.
  const removeSouth=[983,984,1236,1237].includes(Number(j.id));
  if(removeNorth||removeSouth){a.crossing=false;removed++;continue;}
 }
 const junction=data.junctions.find(j=>Number(j.id)===1237);
 if(junction){
  const main=junction.arms.find(a=>a.name==="QUEEN'S ROAD CENTRAL"&&a.out[0]>0),branch=junction.arms.find(a=>a.name==='GARDEN ROAD');
  for(const [arm,x,z]of [[main,178,603],[branch,168.25,618.02]] as const){
   if(!arm)continue;const len=Math.hypot(...arm.out),dx=arm.out[0]/len,dz=arm.out[1]/len,nx=-dz,nz=dx,y=height(x,z,arm.point[1]);if(y===undefined)continue;
   // Stop at the first kerb on each side, testing both long edges of the
   // 3.3 m crossing. Never extend onward onto another road beyond a grass island.
   const reach=(side:number)=>{let last=0;for(let d=.05;d<=27;d+=.05){if(![-1.65,0,1.65].every(along=>{const h=height(x+nx*d*side+dx*along,z+nz*d*side+dz*along,y);return h!==undefined&&Math.abs(h-y)<1.5;}))break;last=d;}return last;};
   const lo=reach(-1),hi=reach(1),width=lo+hi;if(width<3)continue;
   if(width>arm.width+.5)extended++;arm.point=[x+nx*(hi-lo)/2,y,z+nz*(hi-lo)/2];arm.width=width;arm.crossing=true;repositioned++;
  }
 }
 return {removed,extended,repositioned};
}
/** Yellow box fitted to the marked junction, clipped to existing asphalt. */
export function createChaterYellowBox(height:(x:number,z:number,y:number)=>number|undefined){
 const g=new PhotoGeometry(),mat=new T.MeshStandardMaterial({name:'Chater_marked_yellow_box',color:0xefbd35,roughness:.88,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const left=-44,right=-23,front=68.8,back=85.9;
 function line(a:number[],b:number[]){const du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv),n=Math.ceil(length/.35),nu=-dv/length*.075,nv=du/length*.075;
  for(let i=0;i<n;i++){const ends=[i/n,(i+1)/n].map(t=>[a[0]+du*t,a[1]+dv*t]),coords=ends.flatMap(p=>[[p[0]+nu,p[1]+nv],[p[0]-nu,p[1]-nv]]),points:Point[]=[];let valid=true;
   for(const p of coords){if(p[0]<left-.2||p[0]>right+.2||p[1]<front-.2||p[1]>back+.2||pavementPlan.contains(p[0],p[1],.35)){valid=false;break;}const[x,z]=world(p[0],p[1]),y=height(x,z,5);if(y===undefined){valid=false;break;}points.push([x,y+.025,z]);}
   if(valid)g.quad(points[0],points[1],points[3],points[2],mat);
  }
 }
 for(const [a,b]of [[[left,front],[right,front]],[[right,front],[right,back]],[[right,back],[left,back]],[[left,back],[left,front]]])line(a,b);
 for(const slope of [-1,1])for(let intercept=-200;intercept<200;intercept+=3){const pts:number[][]=[];for(const u of [left,right]){const v=slope*u+intercept;if(v>=front&&v<=back)pts.push([u,v]);}for(const v of [front,back]){const u=(v-intercept)/slope;if(u>left&&u<right)pts.push([u,v]);}if(pts.length===2)line(pts[0],pts[1]);}
 const root=g.finish('Chater_user_marked_yellow_box');root.userData={estimatedFromMarkup:true,bounds:[left,front,right,back]};return root;
}
