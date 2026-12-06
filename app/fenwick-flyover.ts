import type {CentralDetailData,Bridge} from './central-detail';
import type {Environment} from './city-model';
import type {Point} from './bridge-layout';
import {triangleHeight} from './bridge-layout';
import type {RoadHeightLayer} from './road-surface';

const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const copy=(p:number[]):Point=>[p[0],p[1],p[2]];

// The short interchange ramp and its upstream deck are separate survey records.
// Keep their common cross section and make the public road network follow the deck.
export function configureFenwickFlyover(data:CentralDetailData,environment:Environment,layers:RoadHeightLayer[]){
 const oldToe=[958.173,0,524.119],joint=[927.229,0,557.107],landing=[1002.98,0,517.66];
 const ramp=data.bridges.find(b=>b.kind==='flyover'&&distance(b.p[0],oldToe)<.1&&distance(b.p.at(-1)!,joint)<.1);
 const upper=data.bridges.find(b=>b.kind==='flyover'&&distance(b.p[0],joint)<.1);
 const road=environment.roads.find(r=>r.p.some(p=>distance(p,landing)<.1)&&r.p.some(p=>distance(p,oldToe)<2));
 if(!ramp||!upper||!road)return;
 const toeIndex=road.p.findIndex(p=>distance(p,landing)<.1);
 const extensionStart=road.p.findIndex(p=>p[0]>oldToe[0]);
 const before=road.p[toeIndex-1],next=road.p[toeIndex];
 const toe:Point=[(before[0]+next[0])/2,(before[1]+next[1])/2,(before[2]+next[2])/2];
 const dx=(next[0]-toe[0])/distance(toe,next),dz=(next[2]-toe[2])/distance(toe,next);
 // Sample only the few rendered asphalt triangles at the merge. The visible
 // lane has both longitudinal grade and crossfall here.
 const triangles:Point[][]=[];
 for(const layer of layers)if(layer.name==='asphalt'){
  const a=layer.p;
  for(let i=0;i<a.length;i+=9){
   if(Math.min(a[i],a[i+3],a[i+6])>toe[0]+6||Math.max(a[i],a[i+3],a[i+6])<toe[0]-6||
      Math.min(a[i+2],a[i+5],a[i+8])>toe[2]+6||Math.max(a[i+2],a[i+5],a[i+8])<toe[2]-6)continue;
   triangles.push([0,3,6].map(j=>[a[i+j],a[i+j+1],a[i+j+2]]));
  }
 }
 function asphalt(x:number,z:number){
  let best=Infinity,result=toe[1];
  for(const t of triangles){const h=triangleHeight(x,z,t[0],t[1],t[2]);if(h!==undefined&&Math.abs(h-toe[1])<best){result=h;best=Math.abs(h-toe[1]);}}
  return result;
 }
 const y0=asphalt(toe[0],toe[2])+.012;
 const toeSlope=(asphalt(toe[0]+dx*3,toe[2]+dz*3)-asphalt(toe[0],toe[2]))/3;
 const cross=(asphalt(toe[0]-dz*3,toe[2]+dx*3)-asphalt(toe[0]+dz*3,toe[2]-dx*3))/6;
 // Work from the landing uphill. Preserve both existing road alignments. Round
 // the slight bends with tangent fillets and sample every two metres at most.
 const controls=[toe,...road.p.slice(extensionStart,toeIndex).reverse(),...ramp.p,upper.p[1]];
 const points:Point[]=[copy(toe)];
 const mix=(a:number[],b:number[],u:number):Point=>[a[0]+(b[0]-a[0])*u,0,a[2]+(b[2]-a[2])*u];
 function line(b:number[]){const a=points.at(-1)!,steps=Math.ceil(distance(a,b)/2);for(let j=1;j<=steps;j++)points.push(mix(a,b,j/steps));}
 let joinIndex=0;
 for(let i=1;i<controls.length-1;i++){
  const a=controls[i-1],b=controls[i],c=controls[i+1],trim=Math.min(7,distance(a,b)*.4,distance(b,c)*.4);
  const enter=mix(b,a,trim/distance(b,a)),exit=mix(b,c,trim/distance(b,c));line(enter);
  const steps=2*Math.ceil(trim/2);
  for(let j=1;j<=steps;j++){const u=j/steps;points.push(mix(mix(enter,b,u),mix(b,exit,u),u));if(b===ramp.p.at(-1)&&j===steps/2)joinIndex=points.length-1;}
 }
 line(upper.p[1]);
 const stations=[0];for(let i=1;i<points.length;i++)stations.push(stations[i-1]+distance(points[i],points[i-1]));
 const length=stations.at(-1)!,ease=20,y1=upper.p[1][1],g0=-toeSlope,g1=(upper.p[2][1]-y1)/distance(upper.p[1],upper.p[2]);
 const grade=(y1-y0-ease*(g0+g1)/2)/(length-ease);
 for(let i=0;i<points.length;i++){
  const s=stations[i],d=length-s;
  points[i][1]=s<ease?y0+s*g0+(grade-g0)*s*s/(2*ease):
   d<ease?y1-d*g1-(grade-g1)*d*d/(2*ease):y0+(g0+grade)*ease/2+grade*(s-ease);
 }
 const set=(bridge:Bridge,p:Point[])=>{bridge.p=p;bridge.length=p.slice(1).reduce((sum,v,i)=>sum+distance(v,p[i]),0);bridge.source.smoothGrade=true;bridge.source.fenwickGraded=true;};
 set(upper,[...points.slice(joinIndex),...upper.p.slice(2).map(copy)]);
 set(ramp,points.slice(0,joinIndex+1));
 ramp.source.roadLanding={x:toe[0],z:toe[2],gx:-dz*cross,gz:dx*cross,blend:20};
 const farToe=upper.p.at(-1)!;
 const streetStart=road.p.findIndex(p=>p[0]>farToe[0]);
 const streetExit={...road,p:[copy(farToe),...road.p.slice(0,streetStart).reverse()]};
 const streetEntry={...road,p:[...road.p.slice(toeIndex).reverse(),copy(points[0])]};
 road.p=[...ramp.p,...upper.p.slice(1)].map(copy);
 road.width=ramp.width;
 road.nodeSnapTolerance=.05;
 road.oneWay=ramp.source.oneway===1;
 environment.roads.push(streetEntry,streetExit);
 return {length,grade,points};
}
