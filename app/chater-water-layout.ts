import type {Ring} from './photo-geometry';
import {roundPoolCorners} from './pool-coping';
import {gardenPlan} from './chater-site-plan';

// Latest red/blue/yellow markup supersedes the earlier connected-basin reading.
// Two independent pools enclose the north of the planted island; south is garden.
// Reserve >=2 m clear after the 1.01 m land-side coping, not just between water edges.
export const chaterPoolOutline:Ring=[[-18,-37.5],[41,-37.5],[41,8],[26,8],[26,-4],[24,-15],[24,-31.5],[-18,-31.5]];
export const westPoolOutline:Ring=[[-43,-37.5],[-23,-37.5],[-23,-32.5],[-28,-32.5],[-28,-27],[-32,-27],[-32,-23],[-28,-23],[-28,-17],[-32,-17],[-32,-13],[-28,-13],[-28,-6],[-36,8],[-43,-5]];
export const chaterPoolRing=roundPoolCorners(chaterPoolOutline,.8),westPoolRing=roundPoolCorners(westPoolOutline,.65);
export const chaterPoolRings=[chaterPoolRing,westPoolRing];
export function inRing(u:number,v:number,ring:Ring){
 let yes=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){
  const a=ring[i],b=ring[j];
  if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])yes=!yes;
 }return yes;
}
export const inChaterPool=(u:number,v:number)=>u>=-43&&u<=41&&v>=-38&&v<=8&&chaterPoolRings.some(r=>inRing(u,v,r));
export const gardenBeds:Ring[]=[
 [[-23.5,-27.5],[-15,-27.5],[-15,-7],[-24,-7],[-24,-25]],
 [[-6,-27.5],[17.8,-27.5],[18.5,-25.5],[18.5,-7],[-6,-7]],
 [[-25,0],[-15,0],[-15,26],[-36,26],[-40,15],[-32,9],[-26.7,0]],
 [[-6,0],[20,0],[20,19],[-6,19]],
 [[25,14],[38,14],[39,17],[39,28],[15,28],[15,24],[25,24]],
 [[-38,32],[39,32],[39,38.2],[-42,38.2]],
 [[-6,24],[10,24],[10,28],[-6,28]]
];
export const inGardenBed=(u:number,v:number)=>gardenPlan.contains(u,v)&&gardenBeds.some(r=>inRing(u,v,r));
export const cascadeBank:Ring=[[22,-29],[23.1,-29],[23.1,-14],[25.1,-3],[25.1,6],[24,6],[24,-3],[22,-14]];
export const cascadeBankShrubs:Ring=[[22.5,-28],[22.5,-25],[22.5,-22],[22.5,-19],[22.5,-16],[23,-12],[23.7,-8],[24.5,-4],[24.5,0],[24.5,4]];
