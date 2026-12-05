import type {Environment,RoadSurfaces} from './city-model';
import type {ActivityData} from './city-life';
import type {JunctionAssetsData} from './junction-assets';
import type {Point,Ring} from './photo-geometry';
import {planRegion} from './chater-site-plan';

// The marked cul-de-sac ran from Lambeth Walk into the CKC2 entrance. These
// coordinates identify the source road without depending on mutable array IDs.
export const CKC2_REMOVED_SPUR={start:[333.04,5.27,528.48],end:[340.74,5.23,504.36],sourceRoadId:5430,junctionId:683} as const;
const C=.9525417462337946,S=.3044079855750715;
const local=(p:number[])=>{const x=p[0]-333.04,z=p[2]-528.48;return [C*x+S*z,S*x-C*z];};
export const ckc2SpurWorld=(u:number,v:number):[number,number]=>[333.04+C*u+S*v,528.48+S*u-C*v];
const close=(p:number[],q:readonly number[])=>Math.hypot(p[0]-q[0],p[2]-q[2])<.03;
const edge:Ring=[];
// Endpoints and tangents lie on the surviving main-road kerb. The new curve
// closes the mouth only; neither through lane moves or narrows.
const A=[-5.310,7.476],B=[-1.89,6.71],D=[4.649,3.727],E=[1.684,5.586];
for(let i=0;i<=16;i++){const t=i/16,s=1-t;edge.push([s*s*s*A[0]+3*s*s*t*B[0]+3*s*t*t*E[0]+t*t*t*D[0],s*s*s*A[1]+3*s*s*t*B[1]+3*s*t*t*E[1]+t*t*t*D[1]]);}
const outline:Ring=[...edge,[D[0],27],[A[0],27]].map(p=>ckc2SpurWorld(p[0],p[1]));
const region=planRegion(outline),xs=outline.map(p=>p[0]),zs=outline.map(p=>p[1]),bounds=[Math.min(...xs),Math.max(...xs),Math.min(...zs),Math.max(...zs)];

/** Remove actual triangles, rather than hide the asphalt under another plane.
 * Only the small ground-level parcel enters polygon clipping; all unrelated
 * triangles retain their original vertex values and ordering. */
function cutParcel(input:Float32Array){
 const offsets:number[]=[],nearby:number[]=[];
 for(let i=0;i<input.length;i+=9){
  if(Math.max(input[i],input[i+3],input[i+6])<bounds[0]||Math.min(input[i],input[i+3],input[i+6])>bounds[1]||Math.max(input[i+2],input[i+5],input[i+8])<bounds[2]||Math.min(input[i+2],input[i+5],input[i+8])>bounds[3]||Math.min(input[i+1],input[i+4],input[i+7])>8)continue;
  offsets.push(i);for(let j=0;j<9;j++)nearby.push(input[i+j]);
 }
 if(!offsets.length)return input;
 const tail=region.cut(new Float32Array(nearby)),output=new Float32Array(input.length-nearby.length+tail.length);
 let start=0,cursor=0;
 for(const offset of offsets){output.set(input.subarray(start,offset),cursor);cursor+=offset-start;start=offset+9;}
 output.set(input.subarray(start),cursor);cursor+=input.length-start;output.set(tail,cursor);return output;
}
function strip(inner:number,outer:number,height:number){
 const positions:number[]=[];
 const extend=(a:number[],b:number[]):[number,number]=>{const length=Math.hypot(a[0]-b[0],a[1]-b[1]);return[a[0]+(a[0]-b[0])/length*3,a[1]+(a[1]-b[1])/length*3];};
 const line=[extend(edge[0],edge[1]),...edge,extend(edge.at(-1)!,edge.at(-2)!)];
 const row=(i:number,offset:number):Point=>{const p=line[i],a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)],du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv),[x,z]=ckc2SpurWorld(p[0]-dv/length*offset,p[1]+du/length*offset);return [x,height,z];};
 for(let i=1;i<line.length;i++){const q=[row(i-1,inner),row(i-1,outer),row(i,outer),row(i,inner)];for(const j of[0,1,2,0,2,3])positions.push(...q[j]);}
 // The end faces meet the original paving exactly at the parcel boundary.
 return region.clip(new Float32Array(positions));
}

export function removeCkc2EntranceSpur(environment:Environment,activity:ActivityData,layers:RoadSurfaces['layers'],junctions:JunctionAssetsData){
 const original=environment.roads.find(r=>(close(r.p[0],CKC2_REMOVED_SPUR.start)&&close(r.p.at(-1)!,CKC2_REMOVED_SPUR.end))||(close(r.p.at(-1)!,CKC2_REMOVED_SPUR.start)&&close(r.p[0],CKC2_REMOVED_SPUR.end)));
 if(!original)return;
 environment.roads.splice(environment.roads.indexOf(original),1);
 // Current authored activity routes do not use this spur. Also discard any
 // older saved spawn route lying wholly on it, so no traffic is seeded there.
 const belongs=(p:number[][])=>p.length>1&&p.every(point=>{const[u,v]=local(point);return Math.abs(u)<5&&v>=-.2&&v<=27;})&&p.some(point=>local(point)[1]>9);
 const roadsBefore=activity.roads.length,walksBefore=activity.walks.length;
 activity.roads=activity.roads.filter(r=>!belongs(r.p));activity.walks=activity.walks.filter(r=>!belongs(r.p));
 let removedArms=0;
 for(const junction of junctions.junctions){if(Number(junction.id)!==CKC2_REMOVED_SPUR.junctionId)continue;const n=junction.arms.length;junction.arms=junction.arms.filter(arm=>{const[u,v]=local(arm.point);return !(Math.abs(u)<.1&&v>8&&v<10&&arm.out[0]*S-arm.out[1]*C>.99);});removedArms+=n-junction.arms.length;}
 const removedVertices:Record<string,number>={};
 for(const layer of layers){if(!['asphalt','sidewalk','curb','markings'].includes(layer.name))continue;const before=layer.p.length;layer.p=cutParcel(layer.p);removedVertices[layer.name]=(removedVertices[layer.name]??0)+(before-layer.p.length)/3;}
 const append=(name:string,p:Float32Array)=>{const layer=layers.find(l=>l.name===name);if(!layer)return;const out=new Float32Array(layer.p.length+p.length);out.set(layer.p);out.set(p,layer.p.length);layer.p=out;};
 // Match the existing road's 5.25 m paving / 5.36 m kerb datum. Beyond this
 // continuous main-road sidewalk, the original terrain is exposed naturally.
 append('sidewalk',strip(.25,2.12,5.25));append('curb',strip(0,.26,5.36));
 return {road:original,removedArms,removedActivityRoads:roadsBefore-activity.roads.length,removedActivityWalks:walksBefore-activity.walks.length,removedVertices,outline,edge:edge.map(p=>ckc2SpurWorld(...p))};
}
