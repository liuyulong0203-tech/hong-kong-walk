import type {CentralDetailData} from './central-detail';
import type {ActivityData,RouteData} from './city-life';
import type {StreetscapeData} from './streetscape';

type Point=readonly [number,number,number];

// The marked objects were verified against the street-view screenshots. Match
// their surveyed anchors, never their mutable array indices or a broad region.
export const PHOTO_CLEANUP_ANCHORS={
 groundStairs:[
  [[301.731,4.41,468.589],[303.389,4.323,461.442],[304.494,4.294,459.243],[309.467,4.21,454.295]],
  [[303.389,4.31,461.442],[313.335,4.341,463.641]],
 ] as readonly (readonly Point[])[],
 galleryTrees:[[333.439,5.49,576.265],[350.034,5.452,571.45],[196.77,5.833,630.738]] as readonly Point[],
};
type Position=readonly number[]|readonly [number,number,number,...unknown[]];
const near=(a:Position,b:Position,tolerance=.025)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<tolerance;
const matches=(p:number[][],line:readonly Point[])=>p.length===line.length&&
 (p.every((q,i)=>near(q,line[i]))||p.every((q,i)=>near(q,line[line.length-1-i])));

function followsRemovedStairs(route:RouteData){
 if(route.p.length<2)return false;
 return PHOTO_CLEANUP_ANCHORS.groundStairs.some(line=>{
  const p=route.p,first=p[0],last=p.at(-1)!;
  if(!(near(first,line[0])&&near(last,line.at(-1)!)||near(last,line[0])&&near(first,line.at(-1)!)))return false;
  // Allow densified copies of the exact stair centreline, but retain independent
  // ground sidewalks and upper walkways crossing the same plan location.
  return p.every(q=>line.slice(1).some((b,i)=>{
   const a=line[i],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l2=dx*dx+dy*dy+dz*dz;
   const t=l2?Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy+(q[2]-a[2])*dz)/l2)):0;
   return near(q,[a[0]+dx*t,a[1]+dy*t,a[2]+dz*t]);
  }));
 });
}

/** Before geometry, collision and actor routes are built. The low duplicate
 * stair fragments are at Hutchison's northwest road corner; the two selected
 * trees intersect the Henderson–Fairmont silver gallery. */
export function configurePhotoCleanup(data:CentralDetailData,activity:Pick<ActivityData,'walks'>){
 const before={bridges:data.bridges.length,centralWalks:data.walks?.length??0,activityWalks:activity.walks.length};
 data.bridges=data.bridges.filter(b=>!(b.kind==='footbridge'&&b.source.subclass==='steps'&&PHOTO_CLEANUP_ANCHORS.groundStairs.some(line=>matches(b.p,line))));
 if(data.walks)data.walks=data.walks.filter(r=>!followsRemovedStairs(r));
 activity.walks=activity.walks.filter(r=>!followsRemovedStairs(r));
 return {bridgesRemoved:before.bridges-data.bridges.length,centralWalksRemoved:before.centralWalks-(data.walks?.length??0),activityWalksRemoved:before.activityWalks-activity.walks.length};
}

/** Called by streetscape after its original row-to-tree-variant map is saved,
 * so deleting the marked trees does not restyle all following street trees. */
export function removePhotoMarkedTrees(street:StreetscapeData){
 const before={trees:street.trees.length,grates:street.grates.length};
 street.trees=street.trees.filter(p=>!PHOTO_CLEANUP_ANCHORS.galleryTrees.some(a=>near(p,a)));
 street.grates=street.grates.filter(p=>!PHOTO_CLEANUP_ANCHORS.galleryTrees.some(a=>near(p,a)));
 const treesRemoved=before.trees-street.trees.length;
 street.streetTreeCount=Math.max(0,street.streetTreeCount-treesRemoved);
 return {treesRemoved,gratesRemoved:before.grates-street.grates.length};
}
