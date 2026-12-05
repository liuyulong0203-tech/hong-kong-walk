import * as T from 'three';
import {CHATER_ENTRANCE} from './chater-entrance';
import {plazaWestEdge,planRegion} from './chater-site-plan';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

// Extend the existing north colonnade along the actual perimeter planting.
// Its south-east stair returns to the low end of the Murray gallery, completing
// a loop without stacking a second deck through the existing east-side roof.
export const CHATER_PERIMETER={width:4,deck:CHATER_ENTRANCE.deck,bottom:5.65,flights:3,stepsPerFlight:12,tread:.5,landing:2.2};
const E=CHATER_PERIMETER,half=E.width/2;
type XY=[number,number];
const boundary:Ring=[...plazaWestEdge.filter(p=>p[1]>=6),[-27,59.2],[-5,56.3],[22,52.5],[44.8,48.96]];
const centre:Ring=[[-69.98,-39.6],[-71.3,-39.6]];
for(let i=1;i<=10;i++){const t=i/10,s=1-t;centre.push([s*s*s*-71.3+3*s*s*t*-74.3+3*s*t*t*-76.2+t*t*t*-76.2,s*s*s*-39.6+3*s*s*t*-39.6+3*s*t*t*-37.9+t*t*t*-34.7]);}
for(let i=0;i<boundary.length;i++){
 const p=boundary[i],a=boundary[Math.max(0,i-1)],b=boundary[Math.min(boundary.length-1,i+1)],du=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(du,dv);
 centre.push([p[0]+dv/len*half,p[1]-du/len*half]);
}
// A rounded corner stays inside the south-east kerb and arrives square to the
// Murray gallery's open end (u43..49, v41), with a 2 cm overlap at both joins.
const bend=centre.at(-1)!;
for(let i=1;i<=10;i++){const t=i/10,s=1-t;centre.push([s*s*s*bend[0]+3*s*s*t*46+3*s*t*t*46+t*t*t*46,s*s*s*bend[1]+3*s*s*t*46.5+3*s*t*t*43.2+t*t*t*40.98]);}
const stations=[0];for(let i=1;i<centre.length;i++)stations.push(stations.at(-1)!+Math.hypot(centre[i][0]-centre[i-1][0],centre[i][1]-centre[i-1][1]));
const length=stations.at(-1)!,flightRun=E.stepsPerFlight*E.tread,stairRun=E.flights*flightRun+(E.flights-1)*E.landing,stairStart=length-stairRun,rise=(E.deck-E.bottom)/(E.flights*E.stepsPerFlight);
const offsets=centre.map((p,i):XY=>{
 const a=centre[Math.max(0,i-1)],b=centre[Math.min(centre.length-1,i+1)],before=new T.Vector2(p[0]-a[0],p[1]-a[1]).normalize(),after=new T.Vector2(b[0]-p[0],b[1]-p[1]).normalize();
 if(i===0)before.copy(after);if(i===centre.length-1)after.copy(before);
 const normal=new T.Vector2(-before.y,before.x).add(new T.Vector2(-after.y,after.x)).normalize(),scale=half/Math.max(.55,normal.dot(new T.Vector2(-after.y,after.x)));
 return [normal.x*scale,normal.y*scale];
});
type Section={u:number;v:number;outer:XY;inner:XY;station:number};
export function perimeterSection(station:number):Section{
 const s=T.MathUtils.clamp(station,0,length);let i=1;while(i<stations.length-1&&stations[i]<s)i++;
 const t=(s-stations[i-1])/(stations[i]-stations[i-1]),a=centre[i-1],b=centre[i],n=offsets[i-1],N=offsets[i],u=T.MathUtils.lerp(a[0],b[0],t),v=T.MathUtils.lerp(a[1],b[1],t),nu=T.MathUtils.lerp(n[0],N[0],t),nv=T.MathUtils.lerp(n[1],N[1],t);
 return{u,v,outer:[u+nu,v+nv],inner:[u-nu,v-nv],station:s};
}
export function perimeterDeck(station:number){
 let run=station-stairStart,steps=0;if(run<0)return E.deck;
 for(let i=0;i<E.flights;i++){if(run<flightRun)return E.deck-(steps+Math.floor(Math.max(0,run+1e-6)/E.tread))*rise;steps+=E.stepsPerFlight;run-=flightRun;if(i<E.flights-1){if(run<E.landing)return E.deck-steps*rise;run-=E.landing;}}
 return E.bottom;
}
function smoothDeck(station:number){let run=station-stairStart,y=E.deck;if(run<=0)return y;for(let i=0;i<E.flights;i++){if(run<=flightRun)return y-run/flightRun*E.stepsPerFlight*rise;y-=E.stepsPerFlight*rise;run-=flightRun;if(i<E.flights-1){if(run<=E.landing)return y;run-=E.landing;}}return E.bottom;}
const spans=centre.slice(1).map((b,i)=>{const a=centre[i],n=offsets[i],N=offsets[i+1],du=b[0]-a[0],dv=b[1]-a[1],len=stations[i+1]-stations[i];return{a,b,n,N,du,dv,len,station:stations[i],region:planRegion([[a[0]+n[0],a[1]+n[1]],[b[0]+N[0],b[1]+N[1]],[b[0]-N[0],b[1]-N[1]],[a[0]-n[0],a[1]-n[1]]])};});
function locate(u:number,v:number){
 if(u< -81||u>50||v< -42||v>63)return;
 let closest:{station:number;distance:number}|undefined;
 for(const span of spans){if(!span.region.contains(u,v,.005))continue;
  // Invert the same mitered cross-section used by the mesh. Orthogonal
  // centreline projection shifts tread boundaries across a curved stair.
  const side=(t:number)=>(u-span.a[0]-span.du*t)*T.MathUtils.lerp(span.n[1],span.N[1],t)-(v-span.a[1]-span.dv*t)*T.MathUtils.lerp(span.n[0],span.N[0],t),start=side(0),end=side(1);let lo=0,hi=1;
  if(start*end>0){lo=hi=Math.abs(start)<Math.abs(end)?0:1;}else for(let j=0;j<24;j++){const mid=(lo+hi)/2;if(side(mid)*start>0)lo=mid;else hi=mid;}
  const t=(lo+hi)/2,distance=Math.hypot(u-span.a[0]-span.du*t,v-span.a[1]-span.dv*t);if(!closest||distance<closest.distance)closest={station:span.station+span.len*t,distance};
 }
 return closest;
}
export const perimeterPath=centre;
export const perimeterLength=length;
export const perimeterStairStart=stairStart;
type Materials={stone:T.Material;coping:T.Material;steel:T.Material;rail:T.Material;soil:T.Material;grass:T.Material};
type Shrub=(u:number,v:number,w:number,h:number,d:number,red:boolean,y:number)=>void;
export function buildChaterPerimeter(g:PhotoGeometry,m:Materials,ground:(u:number,v:number)=>number,shrub:Shrub){
 const fascia=new T.MeshStandardMaterial({name:'Chater_perimeter_silver_granite',color:0xa6a69c,roughness:.93}),soffit=new T.MeshStandardMaterial({name:'Chater_perimeter_soffit',color:0x59675e,roughness:.95});
 const guards:[Point,Point][]=[],columns:{u:number;v:number;base:number;top:number}[]=[];
 const at=(p:XY,y:number):Point=>[p[0],y,p[1]],lift=(p:Point,h:number):Point=>[p[0],p[1]+h,p[2]];
 function beam(a:Point,b:Point,r:number,mat:T.Material){const d=new T.Vector3(...b).sub(new T.Vector3(...a));if(d.length()<1e-7)return;const matrix=new T.Matrix4().compose(new T.Vector3(...a).addScaledVector(d,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(1,1,1));g.put(new T.CylinderGeometry(r,r,d.length(),6),mat,matrix);}
 const breaks=[...stations,stairStart,length];for(let s=0;s<length;s+=2.7)breaks.push(s);
 for(let flight=0;flight<E.flights;flight++)for(let step=0;step<=E.stepsPerFlight;step++)breaks.push(stairStart+flight*(flightRun+E.landing)+step*E.tread);
 const cuts=[...new Set(breaks.map(s=>Math.round(s*1e8)/1e8))].sort((a,b)=>a-b);
 for(let i=1;i<cuts.length;i++){
  const s=cuts[i-1],S=cuts[i],a=perimeterSection(s),b=perimeterSection(S),y=perimeterDeck((s+S)/2),ya=smoothDeck(s),yb=smoothDeck(S);
  // Shared miter vertices close every curved join; the stair risers are real
  // vertical faces rather than a sloping surface hidden below the treads.
  g.quad(at(a.outer,y),at(b.outer,y),at(b.inner,y),at(a.inner,y),m.stone);
  g.quad(at(a.outer,ya-.45),at(a.inner,ya-.45),at(b.inner,yb-.45),at(b.outer,yb-.45),soffit);
  g.quad(at(a.outer,ya-.45),at(b.outer,yb-.45),at(b.outer,y),at(a.outer,y),fascia);
  g.quad(at(a.inner,ya-.45),at(a.inner,y),at(b.inner,y),at(b.inner,yb-.45),fascia);
  const next=perimeterDeck(Math.min(length,S+1e-5));if(y-next>1e-6)g.quad(at(b.outer,next),at(b.inner,next),at(b.inner,y),at(b.outer,y),fascia);
  // The outside granite parapet and inside fine pickets match the north deck.
  g.quad(at(a.outer,ya-.34),at(b.outer,yb-.34),at(b.outer,yb+.86),at(a.outer,ya+.86),fascia);
  const backA:XY=[T.MathUtils.lerp(a.outer[0],a.u,.11),T.MathUtils.lerp(a.outer[1],a.v,.11)],backB:XY=[T.MathUtils.lerp(b.outer[0],b.u,.11),T.MathUtils.lerp(b.outer[1],b.v,.11)];
  g.quad(at(backA,ya-.34),at(backA,ya+.86),at(backB,yb+.86),at(backB,yb-.34),fascia);
  g.quad(at(a.outer,ya+.86),at(b.outer,yb+.86),at(backB,yb+.86),at(backA,ya+.86),m.coping);
  const outerA=at(a.outer,ya),outerB=at(b.outer,yb),innerA=at(a.inner,ya),innerB=at(b.inner,yb);guards.push([outerA,outerB],[innerA,innerB]);
  beam(lift(outerA,.89),lift(outerB,.89),.06,m.coping);beam(lift(innerA,1.05),lift(innerB,1.05),.035,m.rail);beam(lift(innerA,.13),lift(innerB,.13),.025,m.rail);
  const count=Math.max(1,Math.ceil(Math.hypot(b.inner[0]-a.inner[0],b.inner[1]-a.inner[1])/.18));for(let j=0;j<count;j++){const t=j/count,p=innerA.map((x,k)=>T.MathUtils.lerp(x,innerB[k],t)) as Point;beam(lift(p,.13),lift(p,1.05),.015,m.rail);}
 }
 // Keep columns and planter boxes out of both entrance corridors below the
 // deck. No column is rooted on a staircase or on the southern access ramp.
 const access=(u:number,v:number)=>u< -60&&v>23&&v<39||u> -37&&u< -24&&v>53;
 for(let s=5;s<length-3;s+=9.6){const p=perimeterSection(s),u=T.MathUtils.lerp(p.u,p.inner[0],.62),v=T.MathUtils.lerp(p.v,p.inner[1],.62),base=ground(u,v),top=smoothDeck(s)-.45;if(access(u,v)||top-base<.6)continue;columns.push({u,v,base,top});g.cylinder(u,base,v,.22,top-base,m.stone);for(let j=0;j<12;j++){const angle=j/12*Math.PI*2;g.cylinder(u+Math.cos(angle)*.215,base+.08,v+Math.sin(angle)*.215,.018,Math.max(.02,top-base-.18),m.steel);}beam(at(p.outer,top-.06),at(p.inner,top-.06),.07,m.stone);}
 for(let s=2.2;s<stairStart-1;s+=2.7){const p=perimeterSection(s),u=T.MathUtils.lerp(p.u,p.inner[0],.77),v=T.MathUtils.lerp(p.v,p.inner[1],.77);if(access(u,v))continue;
  const next=perimeterSection(s+.2),yaw=-Math.atan2(next.v-p.v,next.u-p.u),matrix=new T.Matrix4().makeRotationY(yaw);matrix.setPosition(u,E.deck+.18,v);g.put(new T.BoxGeometry(2.5,.36,.73),m.stone,matrix);shrub(u,v,.98,.38,.46,false,E.deck+.36);
 }
 function height(u:number,v:number,reference:number){const p=locate(u,v);if(!p)return;const y=perimeterDeck(p.station);return reference>y-.65?y:undefined;}
 function blocked(u:number,v:number,y:number){
  if(u< -82||u>51||v< -43||v>64)return false;
  for(const c of columns)if(y>c.base-.1&&y<c.top+.1&&Math.hypot(u-c.u,v-c.v)<.49)return true;
  for(const[a,b]of guards){const du=b[0]-a[0],dv=b[2]-a[2],lenSq=du*du+dv*dv,t=T.MathUtils.clamp(((u-a[0])*du+(v-a[2])*dv)/lenSq,0,1),h=T.MathUtils.lerp(a[1],b[1],t);if(y>h+.08&&y<h+1.3&&Math.hypot(u-a[0]-du*t,v-a[2]-dv*t)<.17)return true;}
  return false;
 }
 return{height,blocked,onDeck:(u:number,v:number)=>locate(u,v)!==undefined,stats:{length,width:E.width,deck:E.deck,columns:columns.length,stair:{flights:E.flights,steps:E.flights*E.stepsPerFlight,top:E.deck,bottom:E.bottom,start:stairStart,run:stairRun},continuousPerimeter:true},columns};
}
