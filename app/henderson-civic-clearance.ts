import {bridgeLayout,type Point} from './bridge-layout';
import type {CentralDetailData} from './central-detail';
import type {ActivityData} from './city-life';

const CORNER=[339.306,573.601],EAST=[428.82,601.641],EAST_LANDING=17.127;
const DECK_DEPTH=.45,VEHICLE_CLEARANCE=4.8;
const distance=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const mix=(a:number[],b:number[],t:number):Point=>a.map((v,k)=>v+(b[k]-v)*t) as Point;
function clip(polygon:Point[],plane:(p:Point)=>number){const out:Point[]=[];for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],da=plane(a),db=plane(b);if(da>=-1e-8)out.push(a);if((da>=0)!==(db>=0))out.push(mix(a,b,da/(da-db)));}return out;}
// A constant middle grade with eased ends avoids both sudden steps and a
// long, nearly vertical smoothstep crest. This is a pedestrian connection.
function rise(s:number,start:number,end:number,from:number,to:number){
 if(s<=start)return from;if(s>=end)return to;
 const run=end-start,ease=Math.min(4,run*.18),x=s-start,g=(to-from)/(run-ease);
 return x<ease?from+g*x*x/(2*ease):x>run-ease?to-g*(run-x)**2/(2*ease):from+g*(x-ease/2);
}

/** Run after the BOC/Lippo road grades are final. The gallery's low western
 * landing stays intact; only its eastern crossing rises over the two roads.
 * The clearance envelope includes full road and pedestrian-deck widths. */
export function configureHendersonCivicClearance(data:CentralDetailData,activity:Pick<ActivityData,'walks'>){
 const bridge=data.bridges.find(b=>b.source.hendersonCivicLowered);
 if(!bridge||bridge.source.hendersonCivicClearance)return;
 const reversed=Math.hypot(bridge.p[0][0]-EAST[0],bridge.p[0][2]-EAST[1])>.02;
 const old=(reversed?[...bridge.p].reverse():bridge.p).map(p=>[...p] as Point);
 const corner=old.findIndex(p=>Math.hypot(p[0]-CORNER[0],p[2]-CORNER[1])<.02);
 if(corner!==2)return;
 const east=old.slice(0,corner+1).reverse(),stations=[0];
 for(let i=1;i<east.length;i++)stations.push(stations[i-1]+distance(east[i-1],east[i]));
 const total=stations.at(-1)!,layout=bridgeLayout(data.bridges.filter(b=>b.kind==='flyover'));
 let first=Infinity,last=-Infinity,roadTop=-Infinity,overlapPolygons=0;
 for(let i=1;i<east.length;i++){
  const a=east[i-1],b=east[i],len=distance(a,b),dx=(b[0]-a[0])/len,dz=(b[2]-a[2])/len;
  const along=(p:Point)=>(p[0]-a[0])*dx+(p[2]-a[2])*dz,across=(p:Point)=>(p[0]-a[0])*-dz+(p[2]-a[2])*dx;
  // Include fascia/guard thickness outside the nominal 3.6 m walking deck.
  const half=bridge.width/2+.18,planes=[(p:Point)=>along(p),(p:Point)=>len-along(p),(p:Point)=>half-across(p),(p:Point)=>half+across(p)];
  for(const e of layout.edges){const q=[e.start.left,e.start.right,e.end.left,e.end.right];for(const tri of[[q[0],q[1],q[3]],[q[1],q[2],q[3]]]){
   let poly=tri;for(const plane of planes){poly=clip(poly,plane);if(!poly.length)break;}if(!poly.length)continue;
   overlapPolygons++;for(const p of poly){const s=stations[i-1]+along(p);first=Math.min(first,s);last=Math.max(last,s);roadTop=Math.max(roadTop,p[1]);}
  }}
 }
 if(!Number.isFinite(roadTop))return;
 const deckY=Math.ceil((roadTop+DECK_DEPTH+VEHICLE_CLEARANCE+.12)*20)/20;
 const lowY=east[0][1],rampStart=7.5,rampEnd=first-1.5,descentStart=last+1.5,descentEnd=total-2;
 if(rampEnd<=rampStart||descentEnd<=descentStart)throw Error('Civic crossing needs space for its connected approaches');
 // A level landing at the eastern plan bend keeps its two mitred deck halves
 // coplanar. Grading a sharp mitre would produce a dip across its diagonal.
 const bendStart=stations[1]-.8,bendEnd=stations[1]+.8;
 const bendY=deckY+(EAST_LANDING-deckY)*(bendStart-descentStart)/(descentEnd-descentStart-1.6);
 const height=(s:number)=>s<=rampEnd?rise(s,rampStart,rampEnd,lowY,deckY):s<descentStart?deckY:s<=bendEnd?rise(s,descentStart,bendStart,deckY,bendY):rise(s,bendEnd,descentEnd,bendY,EAST_LANDING);
 const at=(s:number):Point=>{let i=1;while(i<stations.length-1&&s>stations[i])i++;const p=mix(east[i-1],east[i],(s-stations[i-1])/(stations[i]-stations[i-1]));p[1]=height(s);return p;};
 const samples=[...stations,rampStart,rampEnd,descentStart,descentEnd,bendStart,bendEnd];
 // bridgeLayout welds nodes within 12 cm. Keep profile knots distinct from
 // regular tessellation samples so welding never averages two different Ys.
 for(let s=0;s<total;s+=1.5)if(samples.every(k=>Math.abs(k-s)>.20))samples.push(s);
 const ss=[...new Set(samples)].sort((a,b)=>a-b),newEast=ss.map(at),canonical=[...newEast].reverse().concat(old.slice(corner+1));
 bridge.p=reversed?[...canonical].reverse():canonical;
 bridge.length=bridge.p.slice(1).reduce((n,p,i)=>n+distance(p,bridge.p[i]),0);
 bridge.source={...bridge.source,smoothGrade:true,hendersonCivicClearance:true,vehicleClearance:VEHICLE_CLEARANCE,model_adjustment:'Civic gallery landing retained; eastern footbridge crosses above full BOC/Lippo vehicle decks.'};
 const projection=(p:number[])=>{let best:{s:number;d:number;y:number}|undefined;for(let i=1;i<east.length;i++){const a=east[i-1],b=east[i],len=distance(a,b),t=((p[0]-a[0])*(b[0]-a[0])+(p[2]-a[2])*(b[2]-a[2]))/(len*len);if(t<-.001||t>1.001)continue;const q=mix(a,b,t),d=distance(p,q);if(d<=bridge.width/2+.05&&Math.abs(p[1]-q[1])<.33&&(!best||d<best.d))best={s:stations[i-1]+t*len,d,y:q[1]};}return best;};
 // Routes need the same intermediate heights, not a straight interpolation
 // between old endpoints through the newly raised crossing.
 let changedWalkPoints=0;
 const seen=new Set<object>();for(const route of[...(data.walks||[]),...activity.walks]){if(seen.has(route))continue;seen.add(route);const source=route.p.map(p=>[...p]),p:number[][]=[];
  for(let i=0;i<source.length;i++){const a=source[Math.max(0,i-1)],b=source[i],subdivide=i>0&&projection(a)&&projection(b)&&projection(mix(a,b,.5)),steps=subdivide?Math.max(1,Math.ceil(distance(a,b))):1;
   for(let j=i>0?1:0;j<=steps;j++){if(i===0&&j>0)break;const q=i?mix(a,b,j/steps):b,found=projection(q);if(found){q[1]=height(found.s);changedWalkPoints++;}p.push(q);}
  }route.p=p;
 }
 return {deckY,roadTop,vehicleClearance:VEHICLE_CLEARANCE,crossing:[first,last],landings:{west:lowY,east:EAST_LANDING,north:canonical.at(-1)![1]},changedWalkPoints,overlapPolygons,points:bridge.p.length};
}
