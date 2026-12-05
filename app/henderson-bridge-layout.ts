import type {CentralDetailData} from './central-detail';
import type {ActivityData,RouteData} from './city-life';
import type {Point} from './bridge-layout';
export {configureHendersonCivicLink} from './henderson-civic-link';

// Surveyed world-space anchors, not mutable indices in centralData.bridges.
export const HENDERSON_BRIDGE_ANCHORS={
 duplicateStart:[286.26,11.093,558.207] as Point,
 fairmontPortal:[338.2,11.316,589.546] as Point,
 obsoleteStart:[275.209,11.518,596.143] as Point,
 retainedPortal:[274.656,10.876,547.211] as Point,
 retainedEnd:[270.236,9.9,477.386] as Point,
};
const A=HENDERSON_BRIDGE_ANCHORS,near=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<.025;
const sameEnds=(p:number[][],a:Point,b:Point)=>p.length>1&&(near(p[0],a)&&near(p.at(-1)!,b)||near(p[0],b)&&near(p.at(-1)!,a));
const obsoleteJoints:Point[]=[A.obsoleteStart,A.duplicateStart,[284.05,10.945,550.51],A.retainedPortal];
function obsoletePrefix(p:number[][]){return p.length>4&&obsoleteJoints.every((a,i)=>near(p[i],a));}
const horizontalLength=(p:number[][])=>p.slice(1).reduce((n,b,i)=>n+Math.hypot(b[0]-p[i][0],b[2]-p[i][2]),0);
type RemovedSpan={a:number[];b:number[];halfWidth:number};

/** Interval of a walk segment occupying a removed deck, including its height.
 * Ground sidewalks and the 17 m upper bridge must never be clipped in plan only. */
function removedInterval(a:number[],b:number[],span:RemovedSpan):[number,number]|undefined{
 const dx=span.b[0]-span.a[0],dz=span.b[2]-span.a[2],length=Math.hypot(dx,dz);if(length<.001)return;
 const coordinates=(p:number[])=>{
  const x=p[0]-span.a[0],z=p[2]-span.a[2],along=(x*dx+z*dz)/length;
  return[along,(x*dz-z*dx)/length,p[1]-span.a[1]-(span.b[1]-span.a[1])*along/length];
 };
 const start=coordinates(a),end=coordinates(b),limits=[[0,length],[-span.halfWidth,span.halfWidth],[-.32,.32]];let lo=0,hi=1;
 for(let i=0;i<3;i++){
  const d=end[i]-start[i],[min,max]=limits[i];
  if(Math.abs(d)<1e-10){if(start[i]<min-1e-7||start[i]>max+1e-7)return;continue;}
  const x=(min-start[i])/d,y=(max-start[i])/d;lo=Math.max(lo,Math.min(x,y));hi=Math.min(hi,Math.max(x,y));if(hi-lo<1e-7)return;
 }
 return[lo,hi];
}
function clearRemovedWalks(routes:RouteData[],spans:RemovedSpan[]){
 let changed=0;
 const cleaned=routes.flatMap(route=>{
  if(route.p.length<2)return[route];
  const points=route.loop&&!near(route.p[0],route.p.at(-1)!)?[...route.p,route.p[0]]:route.p;
  const fragments:number[][][]=[],lerp=(a:number[],b:number[],t:number)=>a.map((n,i)=>n+(b[i]-n)*t);let current:number[][]=[],cut=false;
  const flush=()=>{if(current.length>1&&horizontalLength(current)>.02)fragments.push(current);current=[];};
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i],intervals=spans.map(span=>removedInterval(a,b,span)).filter((x):x is [number,number]=>!!x).sort((x,y)=>x[0]-y[0]);
   const blocked:[number,number][]=[];for(const interval of intervals){const last=blocked.at(-1);if(last&&interval[0]<=last[1]+1e-7)last[1]=Math.max(last[1],interval[1]);else blocked.push([...interval]);}
   const keep=(lo:number,hi:number)=>{if(hi-lo<1e-7)return;const p=lerp(a,b,lo),q=lerp(a,b,hi);if(current.length&&!near(current.at(-1)!,p))flush();if(!current.length)current.push(p);if(!near(current.at(-1)!,q))current.push(q);};
   let t=0;for(const[lo,hi]of blocked){cut=true;keep(t,lo);flush();t=hi;}keep(t,1);
  }
  if(!cut)return[route];flush();changed++;
  return fragments.map(p=>({...route,p,loop:false}));
 });
 return{routes:cleaned,changed};
}

/** Run after configureChaterBridges (which retargets the surviving Murray tail),
 * before detail geometry / collision and before appending centralData.walks
 * into activity.walks. No new pedestrian spawn routes are added. */
export function configureHendersonBridges(data:CentralDetailData,activity:Pick<ActivityData,'walks'>){
 const removed:RemovedSpan[]=[],bridges:CentralDetailData['bridges']=[];let deletedBridges=0,trimmedBridges=0;
 const record=(p:number[][],width:number)=>{for(let i=1;i<p.length;i++)removed.push({a:p[i-1],b:p[i],halfWidth:width/2+.025});};
 for(const bridge of data.bridges){
  if(bridge.kind!=='footbridge'){bridges.push(bridge);continue;}
  if(sameEnds(bridge.p,A.duplicateStart,A.fairmontPortal)){record(bridge.p,bridge.width);deletedBridges++;continue;}
  const forward=obsoletePrefix(bridge.p),reverse=!forward&&obsoletePrefix([...bridge.p].reverse());
  if(forward||reverse){
   const p=forward?bridge.p:[...bridge.p].reverse(),join=p.findIndex(q=>near(q,A.retainedPortal));
   if(join>0&&join<p.length-1){
    record(p.slice(0,join+1),bridge.width);const retained=p.slice(join).map(q=>[...q]);
    bridge.p=forward?retained:retained.reverse();bridge.length=horizontalLength(bridge.p);bridge.source={...bridge.source,hendersonRetainedCrossing:true};trimmedBridges++;
   }
  }
  bridges.push(bridge);
 }
 if(!deletedBridges&&!trimmedBridges)return;
 data.bridges=bridges;
 const central=clearRemovedWalks(data.walks??[],removed),actors=clearRemovedWalks(activity.walks,removed);
 if(data.walks)data.walks=central.routes;activity.walks=actors.routes;
 return{deletedBridges,trimmedBridges,removedSegments:removed.length,centralWalksChanged:central.changed,activityWalksChanged:actors.changed,retainedPortal:[...A.retainedPortal]};
}

/** Replace only the marked facade section of the opposite bridge. Its outer
 * 623 balcony, stairs and the uphill civic crossing remain in the street model. */
export function configureHendersonOppositeBridge(data:CentralDetailData,activity:Pick<ActivityData,'walks'>){
 const start:Point=[357.54,14.35,638.478],portal:Point=[320.518,11.4,614.287],end:Point=[256.422,11.746,606.04];
 const removed:RemovedSpan[]=[];let replaced=0;
 for(const bridge of data.bridges){if(bridge.kind!=='footbridge'||!sameEnds(bridge.p,start,end))continue;const forward=near(bridge.p[0],start),p=forward?bridge.p:[...bridge.p].reverse(),join=p.findIndex(q=>near(q,portal));if(join<1)continue;
  for(let i=join+1;i<p.length;i++)removed.push({a:p[i-1],b:p[i],halfWidth:bridge.width/2+.025});const retained=p.slice(0,join+1).map(q=>[...q]);bridge.p=forward?retained:retained.reverse();bridge.length=horizontalLength(bridge.p);bridge.source={...bridge.source,hendersonOppositeRetainedCrossing:true};replaced++;
 }
 if(!replaced)return;const central=clearRemovedWalks(data.walks??[],removed),actors=clearRemovedWalks(activity.walks,removed);if(data.walks)data.walks=central.routes;activity.walks=actors.routes;
 return {replacedFacadeSegments:removed.length,retainedStreetBridges:replaced,centralWalksChanged:central.changed,activityWalksChanged:actors.changed,portal,end};
}
