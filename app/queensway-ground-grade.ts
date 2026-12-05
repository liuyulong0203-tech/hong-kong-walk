import type {Environment,RoadSurfaces,TerrainSurface} from './city-model';
import type {ActivityData} from './city-life';
import type {StreetscapeData,StreetPoint} from './streetscape';
import type {JunctionAssetsData} from './junction-assets';
import type {CentralDetailData} from './central-detail';

/** The 50 m DEM contains the height of the Queensway/Cotton Tree Drive
 * interchange in three ground cells. Their surrounding streets are 5–7 m high.
 * Replace those isolated ridges with the neighbouring street grade, using the
 * same piecewise-linear correction for geometry, terrain and route vertices.
 * Elevated bridge decks keep their independent surveyed elevations. */
export function repairQueenswayGroundGrade(environment:Environment,layers:RoadSurfaces['layers'],terrain:TerrainSurface,grass:Float32Array[],activity:ActivityData,street:StreetscapeData,junctions:JunctionAssetsData,central:CentralDetailData){
 const patches=[{x:350,z:700,old:16.5,next:6.4},{x:350,z:750,old:12.6,next:6.5},{x:400,z:750,old:12.6,next:6}];
 const n=environment.n,step=environment.step,half=(n-1)*step/2;
 const cells=patches.map(p=>({...p,i:Math.round((p.x+half)/step),j:Math.round((p.z+half)/step)}));
 if(step!==50||cells.some(p=>Math.abs(p.i*step-half-p.x)>.001||Math.abs(p.j*step-half-p.z)>.001||Math.abs(environment.heights[p.j*n+p.i]-p.old)>.02))return {repaired:false,changedVertices:0,changedRoutePoints:0,changedFurniture:0,changedStairToes:0};
 const before=environment.heights.slice(),offsets=new Map(cells.map(p=>[p.j*n+p.i,p.old-p.next]));
 const xmin=300,xmax=450,zmin=650,zmax=800;
 function sample(values:number[]|Map<number,number>,x:number,z:number){
  const u=Math.max(0,Math.min(n-1.001,(x+half)/step)),v=Math.max(0,Math.min(n-1.001,(z+half)/step)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
  const h=(i:number)=>values instanceof Map?values.get(i)??0:Math.max(2,values[i]);
  return a+b<=1?h(j*n+i)*(1-a-b)+h(j*n+i+1)*a+h((j+1)*n+i)*b:h((j+1)*n+i+1)*(a+b-1)+h((j+1)*n+i)*(1-a)+h(j*n+i+1)*(1-b);
 }
 const delta=(x:number,z:number)=>x<xmin||x>xmax||z<zmin||z>zmax?0:sample(offsets,x,z);
 let changedVertices=0,changedRoutePoints=0,changedFurniture=0,changedStairToes=0,maxShift=0;
 // Road/grass binaries are already clipped on the DEM grid triangles. This
 // affine correction therefore creates no new triangles or draw calls.
 for(const positions of [...layers.filter(l=>['asphalt','sidewalk','curb','markings'].includes(l.name)).map(l=>l.p),terrain.p,...grass]){
  for(let i=0;i<positions.length;i+=3){const d=delta(positions[i],positions[i+2]);if(d<1e-6)continue;positions[i+1]-=d;changedVertices++;maxShift=Math.max(maxShift,d);}
 }
 const seen=new Set<number[]|StreetPoint>();
 function point(p:number[]|StreetPoint,groundOnly=true){
  if(seen.has(p))return false;seen.add(p);
  const d=delta(p[0],p[2]);if(d<1e-6)return false;
  // Pre-authored elevated walks and modelled platforms do not follow the DEM.
  if(groundOnly&&Math.abs(p[1]-sample(before,p[0],p[2]))>1.1)return false;
  p[1]-=d;return true;
 }
 for(const r of [...environment.roads,...activity.roads,...activity.walks,...activity.trams,...activity.tracks]){
  for(const p of r.p)if(point(p))changedRoutePoints++;
  if('spawnPaths' in r)for(const path of r.spawnPaths??[])for(const p of path)if(point(p))changedRoutePoints++;
 }
 for(const rows of [street.trees,street.shrubs,street.stops,street.grates,street.poles,street.beacons,street.crossingBases])for(const p of rows)if(point(p))changedFurniture++;
 for(const crossing of street.crossings)for(const p of crossing.p)if(point(p))changedFurniture++;
 for(const wire of street.wireSpans)for(const p of wire)if(point(p,false))changedFurniture++;
 for(const junction of junctions.junctions){if(point(junction.center))changedFurniture++;for(const arm of junction.arms)if(point(arm.point))changedFurniture++;}
 // Reconnect the bottoms of pedestrian stairs while retaining every upper
 // landing and every flyover. Their independent high-level geometry is intact.
 for(const bridge of central.bridges)if(bridge.kind==='footbridge'&&(bridge.source.subclass==='steps'||bridge.source.openStair))for(const p of bridge.p)if(point(p))changedStairToes++;
 for(const p of cells)environment.heights[p.j*n+p.i]=p.next;
 return {repaired:true,changedVertices,changedRoutePoints,changedFurniture,changedStairToes,maxShift,patches:cells.map(({x,z,old,next})=>({x,z,old,next})),bounds:{xmin,xmax,zmin,zmax}};
}

/** Survey kerbs were 9 cm above asphalt while the neighbouring footpath was
 * 2 cm below it. Make these ordinary street strips flush with the road. Match
 * only the source datum so authored retaining walls and raised plazas survive.
 * Run before procedural street rebuilds, after the local DEM repair. */
export function makeSurveyStreetEdgesFlush(environment:Environment,layers:RoadSurfaces['layers']){
 const n=environment.n,step=environment.step,half=(n-1)*step/2,h=environment.heights;
 function ground(x:number,z:number){const u=Math.max(0,Math.min(n-1.001,(x+half)/step)),v=Math.max(0,Math.min(n-1.001,(z+half)/step)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,H=(i:number)=>Math.max(2,h[i]);return a+b<=1?H(j*n+i)*(1-a-b)+H(j*n+i+1)*a+H((j+1)*n+i)*b:H((j+1)*n+i+1)*(a+b-1)+H((j+1)*n+i)*(1-a)+H(j*n+i+1)*(1-b);}
 let kerbVertices=0,pavementVertices=0;
 for(const layer of layers){if(layer.name!=='curb'&&layer.name!=='sidewalk')continue;const p=layer.p,source=layer.name==='curb'?.26:.15;
  for(let i=0;i<p.length;i+=3){const y=ground(p[i],p[i+2]);if(Math.abs(p[i+1]-y-source)>.012)continue;p[i+1]=y+.17;layer.name==='curb'?kerbVertices++:pavementVertices++;}
 }
 return {kerbVertices,pavementVertices,ordinaryKerbRise:0};
}
