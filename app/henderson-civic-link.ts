import {hendersonAccessLayout,hendersonAccessPoint} from './henderson-access';
import {hendersonGalleryDeckLayout} from './henderson-gallery-deck';
import {HENDERSON} from './henderson-model';
import type {CentralDetailData,Bridge} from './central-detail';
import type {ActivityData} from './city-life';
import type {Point,Portal} from './bridge-layout';

const start:Point=[428.82,17.127,601.641],corner:Point=[339.306,17.089,573.601],end:Point=[353.672,15.425,524.669];
const near=(a:number[],b:number[])=>Math.hypot(...a.map((v,i)=>v-b[i]))<.025;
const length=(p:number[][])=>p.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-p[i][0],b[2]-p[i][2]),0);

/** Establish the civic deck's low silver-gallery connection. After the road
 * grades are final, configureHendersonCivicClearance lifts its eastern crossing
 * above the flyover. Both stages share drawing and walking bridge data. */
export function configureHendersonCivicLink(data:CentralDetailData,activity:Pick<ActivityData,'walks'>){
 if(data.bridges.some(b=>b.source.hendersonCivicLowered))return;
 const bridge=data.bridges.find(b=>b.kind==='footbridge'&&b.p.length===5&&((near(b.p[0],start)&&near(b.p.at(-1)!,end))||(near(b.p.at(-1)!,start)&&near(b.p[0],end))));
 if(!bridge)return;
 const reverse=near(bridge.p[0],end),old=(reverse?[...bridge.p].reverse():bridge.p).map(p=>[...p]);
 const strips=hendersonAccessLayout(),deck=hendersonGalleryDeckLayout(strips[0],strips[1],strips[2]);
 if(deck.civicPortal.length!==2)throw Error('Henderson civic connection needs one shared silver-deck edge');
 const world=(p:typeof deck.points[number]):Point=>{const q=hendersonAccessPoint(p),c=Math.cos(HENDERSON.yaw),s=Math.sin(HENDERSON.yaw);return[HENDERSON.x+q.x*c+q.z*s,HENDERSON.base+q.y,HENDERSON.z-q.x*s+q.z*c];};
 const ends=deck.civicPortal.map(world),center=ends[0].map((n,i)=>(n+ends[1][i])/2) as Point,y=center[1];
 const p=old.map(q=>[q[0],y,q[2]]),rise=13.95-y,run=length(old.slice(2));
 // The north return meets the unchanged adjoining bridge at 13.95 m. Spread
 // the rise across the full return instead of leaving a step at that terminal.
 p[3][1]=y+rise*Math.hypot(old[3][0]-old[2][0],old[3][2]-old[2][2])/run;p[4][1]=13.95;
 bridge.p=reverse?[...p].reverse():p;bridge.length=length(p);bridge.source={...bridge.source,hendersonCivicLowered:true};
 const joint=p[2] as Point,dx=joint[0]-center[0],dz=joint[2]-center[2];
 ends.sort((a,b)=>(a[0]-b[0])*dz-(a[2]-b[2])*dx);
 const terminal:Portal={center,left:ends[0],right:ends[1]},width=Math.hypot(ends[0][0]-ends[1][0],ends[0][2]-ends[1][2]);
 const link:Bridge={kind:'footbridge',width,p:[[...joint],[...center]],length:Math.hypot(dx,dz),source:{subclass:'footway',class:'path',brunnel:'bridge',layer:1,hendersonCivicLink:true,hendersonCivicTerminal:terminal}};
 data.bridges.push(link);
 // Only routes carried by the old upper deck move. Pavements and unrelated
 // bridges which happen to share its plan coordinates retain their elevations.
 let changedPoints=0;
 for(const route of [...data.walks||[],...activity.walks])for(const q of route.p){
  for(let i=1;i<old.length;i++){const a=old[i-1],b=old[i],vx=b[0]-a[0],vz=b[2]-a[2],l2=vx*vx+vz*vz,t=((q[0]-a[0])*vx+(q[2]-a[2])*vz)/l2;if(t<-.001||t>1.001)continue;
   if(Math.hypot(q[0]-a[0]-t*vx,q[2]-a[2]-t*vz)>bridge.width/2+.05||Math.abs(q[1]-a[1]-(b[1]-a[1])*t)>.32)continue;
   q[1]=p[i-1][1]+(p[i][1]-p[i-1][1])*t;changedPoints++;break;
  }
 }
 return {loweredBridge:1,loweringAtCorner:corner[1]-y,deckY:y,returnEndY:13.95,returnGrade:rise/run,linkLength:link.length,linkWidth:width,changedWalkPoints:changedPoints,portal:terminal};
}
