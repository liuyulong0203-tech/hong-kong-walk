import * as T from 'three';
import {PhotoGeometry,type Ring} from './photo-geometry';
import {planBorder,planFloor,planRegion,plazaWestEdge} from './chater-site-plan';

// Fitted to the yellow/red aerial markup, in the garden's local metre frame.
// The belt ends beside the stair opening rather than crossing its landing.
const edge=plazaWestEdge;
function insetLine(line:Ring,offset:number):Ring{return line.map((p,i)=>{
 const normal=(a:number[],b:number[])=>{const length=Math.hypot(b[0]-a[0],b[1]-a[1]);return new T.Vector2((b[1]-a[1])/length,-(b[0]-a[0])/length);};
 const before=normal(line[Math.max(0,i-1)],line[Math.max(1,i)]),after=normal(line[Math.min(i,line.length-2)],line[Math.min(i+1,line.length-1)]),bisector=before.clone().add(after).normalize().multiplyScalar(offset/Math.max(.7,before.dot(before.clone().add(after).normalize())));
 return [p[0]+bisector.x,p[1]+bisector.y];
});}
export const plazaBeltOuter=insetLine(edge,.28),plazaBeltInner=insetLine(edge,4.05);
const endOuter=plazaBeltOuter.at(-1)!,endInner=plazaBeltInner.at(-1)!,endCenter=new T.Vector2((endOuter[0]+endInner[0])/2,(endOuter[1]+endInner[1])/2),endRadius=new T.Vector2(...endOuter).distanceTo(endCenter),endAngle=Math.atan2(endOuter[1]-endCenter.y,endOuter[0]-endCenter.x);
const roundEnd:Ring=Array.from({length:11},(_,i)=>{const a=endAngle-Math.PI*(i+1)/12;return [endCenter.x+Math.cos(a)*endRadius,endCenter.y+Math.sin(a)*endRadius];});
export const plazaBeltBoundary:Ring=[...plazaBeltOuter,...roundEnd,...plazaBeltInner.slice().reverse()];
export const plazaBelt=planRegion(plazaBeltBoundary);
export const PLAZA_STAIR={left:-33.6,right:-27.2,head:55.6,toe:61.2,landing:54.45,street:63.7,steps:8,top:5.65};
const E=PLAZA_STAIR;
export const plazaStairBoundary:Ring=[[E.left,E.landing],[E.right,E.landing],[E.right,E.street],[E.left,E.street]];
export const plazaStair=planRegion(plazaStairBoundary);

/** The public apron is a solid grey ramp, with retaining cheeks at the plaza. */
export function buildPlazaStair(g:PhotoGeometry,pavementHeight:(u:number,v:number)=>number,_pavers:T.Material,stone:T.Material,topHeight:(u:number,v:number)=>number=()=>E.top,adjoiningHeight:(u:number,v:number)=>number=pavementHeight){
 const base=pavementHeight((E.left+E.right)/2,E.street);
 const ramp=new T.MeshStandardMaterial({name:'Chater_south_ramp_grey_granite',color:0x777c7d,roughness:.96,metalness:0});
 ramp.userData={finish:'fine-grained non-slip grey granite',independentRampMaterial:true};
 const sides=new T.MeshStandardMaterial({name:'Chater_south_ramp_closed_sides',color:0x959a95,roughness:.94});
 function sample(u:number,v:number){return T.MathUtils.lerp(topHeight(u,E.landing),pavementHeight(u,E.street),T.MathUtils.clamp((v-E.landing)/(E.street-E.landing),0,1));}
 function height(u:number,v:number){if(!plazaStair.contains(u,v,.001))return undefined;return sample(u,v);}
 const foundation=Math.min(...plazaStairBoundary.map(([u,v])=>Math.min(sample(u,v),adjoiningHeight(u,v))))-.38;
 planFloor(g,plazaStairBoundary,[],sample,ramp,.4);
 // Outward-wound, closed slab: the old two identically wound side triangles
 // disappeared from one approach and left the upper landing open to the sea.
 for(let i=0;i<plazaStairBoundary.length;i++){
  const a=plazaStairBoundary[i],b=plazaStairBoundary[(i+1)%plazaStairBoundary.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.25);
  for(let j=0;j<n;j++){const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),U=T.MathUtils.lerp(a[0],b[0],(j+1)/n),V=T.MathUtils.lerp(a[1],b[1],(j+1)/n);g.quad([u,foundation,v],[u,sample(u,v),v],[U,sample(U,V),V],[U,foundation,V],sides);}
 }
 g.quad([E.left,foundation,E.landing],[E.right,foundation,E.landing],[E.right,foundation,E.street],[E.left,foundation,E.street],sides);
 // A graded ramp cuts into the flat plaza. Retaining cheeks must close the
 // space ABOVE its sloping surface as well as the underside. Keep all cheek
 // width outside the walking footprint, so the 6.4 m clear route is unchanged.
 const cheekWidth=.12,segments=Math.ceil((E.street-E.landing)/.12);
 for(const [u,sign]of [[E.left,-1],[E.right,1]]){
  const outer=u+sign*cheekWidth;
  const cap=(v:number)=>Math.max(sample(u,v),adjoiningHeight(outer,v));
  for(let j=0;j<segments;j++){
   const v=T.MathUtils.lerp(E.landing,E.street,j/segments),V=T.MathUtils.lerp(E.landing,E.street,(j+1)/segments),y=cap(v),Y=cap(V);
   const low=foundation;
   const innerA:[number,number,number]=[u,y,v],innerB:[number,number,number]=[u,Y,V],outerA:[number,number,number]=[outer,y,v],outerB:[number,number,number]=[outer,Y,V];
   if(sign<0){g.quad([u,low,v],innerA,innerB,[u,low,V],sides);g.quad([outer,low,V],outerB,outerA,[outer,low,v],sides);g.quad(innerA,outerA,outerB,innerB,stone);}
   else{g.quad([u,low,V],innerB,innerA,[u,low,v],sides);g.quad([outer,low,v],outerA,outerB,[outer,low,V],sides);g.quad(outerA,innerA,innerB,outerB,stone);}
  }
  const start=cap(E.landing),end=cap(E.street);
  if(sign<0){g.quad([outer,foundation,E.landing],[outer,start,E.landing],[u,start,E.landing],[u,foundation,E.landing],sides);g.quad([u,foundation,E.street],[u,end,E.street],[outer,end,E.street],[outer,foundation,E.street],sides);}
  else{g.quad([u,foundation,E.landing],[u,start,E.landing],[outer,start,E.landing],[outer,foundation,E.landing],sides);g.quad([outer,foundation,E.street],[outer,end,E.street],[u,end,E.street],[u,foundation,E.street],sides);}
 }
 return {height,stats:{width:E.right-E.left,steps:0,ramp:true,run:E.street-E.landing,levelDifference:topHeight((E.left+E.right)/2,E.landing)-base,base,top:topHeight((E.left+E.right)/2,E.landing),boundary:plazaStairBoundary,closedSides:true,foundation,material:ramp.name,estimated:true}};
}
