import {leafCanopy} from './leaf-canopy';
import * as T from 'three';
import {PhotoGeometry,type Ring} from './photo-geometry';
import {planRegion,planFloor,planBorder,pavementOuter,pavementInner} from './chater-site-plan';
const C=Math.cos(.278),S=Math.sin(.278);
const world=(u:number,v:number):[number,number]=>[206+u*C-v*S,535+u*S+v*C];
const local=(x:number,z:number):[number,number]=>[(x-206)*C+(z-535)*S,-(x-206)*S+(z-535)*C];
// Replace the obsolete thin paving strip at the surveyed road edge. This stays
// outside the new full-width sidewalk and does not move its pedestrian edge.
// The bus-stop bend has a surveyed gap reaching 6.2 m; extend through it to a
// shared asphalt seam instead of stopping the old patch short of the carriageway.
const roadEdge:Ring=pavementOuter.map((p,i)=>{const a=pavementInner[i],l=Math.hypot(p[0]-a[0],p[1]-a[1]);const offset=p[0]>-61&&p[0]<-32?7:3;return[p[0]+offset*(p[0]-a[0])/l,p[1]+offset*(p[1]-a[1])/l];});
export const chaterRoadRepairRing:Ring=[...roadEdge,...pavementOuter.slice().reverse()];
// A rounded inner pavement edge replaces the triangular lawn tip opposite the
// garden. The existing outer kerb is retained; the pedestrian corner widens.
const curve:Ring=[];
for(let i=0;i<=24;i++){const t=i/24,s=1-t;curve.push([s*s*s*-69+3*s*s*t*-62+3*s*t*t*-65+t*t*t*-73,s*s*s*70+3*s*s*t*77+3*s*t*t*79+t*t*t*80.5]);}
const corner:Ring=[...curve,[-58.8,79.1]];
const cornerRegion=planRegion(corner.map(p=>world(...p))),stripRegion=planRegion(chaterRoadRepairRing.map(p=>world(...p)));
export const cutStreetCorner=(p:Float32Array)=>cornerRegion.cut(p);
export const cutObsoleteChaterSidewalk=(p:Float32Array)=>stripRegion.cut(p);
export function cornerGround(x:number,z:number,ground:(x:number,z:number)=>number){return cornerRegion.contains(x,z)?ground(x,z)+.12:undefined;}
export function buildRoundedStreetCorner(g:PhotoGeometry,root:T.Group,ground:(x:number,z:number)=>number,paving:T.Material,edge:T.Material){
 const height=(u:number,v:number)=>ground(...world(u,v))+.12;
 planFloor(g,corner,[],height,paving);planBorder(g,curve,.18,height,edge,false);
 // The removed roadside paving is rebuilt in the shared road-surface layers by
 // repairChaterRoadEdge, so its height, asphalt finish and tyre contact agree.
 // Low-cost clustered planting is set back from the new arc and the 2 m path.
 const leaves=[0x355b37,0x547640,0x426b55].map(color=>new T.MeshStandardMaterial({color,roughness:.94,side:T.DoubleSide}));
 const bark=new T.MeshStandardMaterial({color:0x75654c,roughness:1});
 for(let i=0;i<28;i++){const t=i/27,p=curve[Math.round(t*(curve.length-1))],u=p[0]-2.5,v=p[1]-.9,y=height(u,v);const geo=leafCanopy(830+i,170);geo.scale(.9,.65,.85);geo.translate(u,y+.58,v);g.put(geo,leaves[i%3]);}
 for(const[u,v]of [[-76,68],[-77,76]]){const y=height(u,v);g.cylinder(u,y,v,.16,3.9,bark);for(let j=0;j<7;j++){const a=j*Math.PI*2/7,geo=leafCanopy(432+j,240);geo.scale(1.7,1.2,1.7);geo.translate(u+Math.cos(a)*.9,y+3.9+Math.sin(j)*.35,v+Math.sin(a)*.9);g.put(geo,leaves[j%3]);const branch=new T.CylinderGeometry(.045,.08,1.7,6);branch.rotateZ(Math.cos(a)*.65);branch.rotateX(Math.sin(a)*.65);branch.translate(u+Math.cos(a)*.4,y+3,v+Math.sin(a)*.4);g.put(branch,bark);}}
 root.userData.roundedStreetCorner={curve,shrubs:28,trees:2};
}
