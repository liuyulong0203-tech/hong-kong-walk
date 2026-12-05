import * as T from 'three';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';
import {planRegion,planFloor,parkPlan,gardenBoundary} from './chater-site-plan';
import {westPoolRing} from './chater-water-layout';
import {POOL_COPING_LAND_WIDTH} from './pool-coping';
import {plazaBeltInner} from './chater-plaza-edge';
// White sloping shore and the two marked short flights share their floor sampler.
const outer:Ring=[[-45.3,-37.5],[-51.4,-7.6],[-37,9.7],[-25.5,19.1],[-24.4,32.3],[-25.7,45],[-28.2,54.7]];
const inner:Ring=[[-44.1,-37.5],[-44.1,-5],[-36.6,8.8],[-24.3,19.1],[-23.2,32.3],[-24.5,45],[-27,54.7]];
const originalShore=[...outer,...inner.slice().reverse()];
// The former triangular shore is ordinary plaza now. Only the planting-side
// strip beyond the pool's rounded southern end retains its white finish.
const reclaimed:Ring=[...outer.slice(0,3),...inner.slice(0,3).reverse()];
const whiteShore:Ring=[...outer.slice(2),...inner.slice(2).reverse()];
export const poolEdgeRegion=planRegion(whiteShore);
export const reclaimedPoolPlaza=planRegion(reclaimed);
const allShore=planRegion(originalShore);
const copingNormals=westPoolRing.map((p,i)=>{const a=new T.Vector2(...p).sub(new T.Vector2(...westPoolRing[(i+westPoolRing.length-1)%westPoolRing.length])).normalize(),b=new T.Vector2(...westPoolRing[(i+1)%westPoolRing.length]).sub(new T.Vector2(...p)).normalize(),n=new T.Vector2(a.y+b.y,-a.x-b.x).normalize();return n.divideScalar(Math.max(.7,new T.Vector2(b.y,-b.x).dot(n)));});
const copingOutside:Ring=westPoolRing.map((p,i)=>[p[0]+copingNormals[i].x*POOL_COPING_LAND_WIDTH,p[1]+copingNormals[i].y*POOL_COPING_LAND_WIDTH]);
export const westPoolLandRegion=planRegion(copingOutside);
function outsideCoping(p:Float32Array){
 const out:number[]=[];for(let i=0;i<p.length;i+=9){const area=(p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+5]-p[i+2])*(p[i+6]-p[i]),u=(p[i]+p[i+3]+p[i+6])/3,v=(p[i+2]+p[i+5]+p[i+8])/3;if(Math.abs(area)<1e-8||westPoolLandRegion.contains(u,v,-.00005))continue;for(let k=0;k<9;k++)out.push(p[i+k]);}return new Float32Array(out);
}
// This boundary controls paving levels and inlays only. Keep the actual garden
// polygon, water, trees and beds unchanged; its old diagonal must not form a
// ridge across the reclaimed plaza. The new line sits beneath the pool coping.
const pavedGardenBoundary:Ring=[[-42,-39.8],...gardenBoundary.slice(1,-1),[-41.8,-5]];
export const plazaGardenPlan=planRegion(pavedGardenBoundary);
export const WEST_PLAZA_HEIGHT=5.65;
// One level platform inside the user's red outline. Its western edge follows
// the inside of the planted belt; external entry stairs and ramp keep their
// own footprints and take priority over this base paving.
export const westPlazaBoundary:Ring=[...plazaBeltInner,[-27,59.2],[-24,57],[-27,54.7],[-24.5,45],[-23.2,32.3],[-24.3,19.1],[-35.8,9],[-41.8,-5],[-42,-39.8],[-42,-40.8],[plazaBeltInner[0][0],-40.8]];
export const westPlazaPlan=planRegion(westPlazaBoundary);
const northLandingPlan=planRegion([[-65,-40.8],[-27.5,-40.8],[-27.5,-38.51],[-65,-38.51]]);
const platformDistance=(u:number,v:number)=>Math.max(westPlazaPlan.distance(u,v),northLandingPlan.distance(u,v));
export function levelWestPlaza(u:number,v:number,base:number){return T.MathUtils.lerp(base,WEST_PLAZA_HEIGHT,T.MathUtils.smoothstep(platformDistance(u,v),-.75,0));}
const flights=[{u:-24.4,v:29.2},{u:-25.2,v:40.5}];
const stepRegions=flights.map(({u,v})=>planRegion([[u-1.65,v-1.6],[u+1.65,v-1.6],[u+1.65,v+1.6],[u-1.65,v+1.6]]));
export function poolEdgeHeight(u:number,v:number,ground:(u:number,v:number)=>number=(u,v)=>5.65-plazaLowering(u,v),includeSteps=true){
 for(let i=0;includeSteps&&i<flights.length;i++)if(stepRegions[i].contains(u,v))return WEST_PLAZA_HEIGHT;
 if(!poolEdgeRegion.contains(u,v,.001))return undefined;
 return WEST_PLAZA_HEIGHT;
}
export const cutPoolEdgeFloor=(p:Float32Array)=>stepRegions.reduce((p,r)=>r.cut(p),allShore.cut(p));
export function plazaLowering(u:number,v:number){
 // The latest whole-plaza markup supersedes the earlier lowered forecourt.
 return 0;
}
/** Split the actual triangles at the platform edge, then enforce one plane. */
export function refinePoolPlazaSurface(p:Float32Array,ground:(u:number,v:number)=>number){
 const out:number[]=[],at=(u:number,v:number):Point=>[u,ground(u,v),v],mid=(a:Point,b:Point)=>at((a[0]+b[0])/2,(a[2]+b[2])/2);
 function triangle(a:Point,b:Point,c:Point,depth=0){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a),d=at((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3),error=Math.max(Math.abs(ab[1]-(a[1]+b[1])/2),Math.abs(bc[1]-(b[1]+c[1])/2),Math.abs(ca[1]-(c[1]+a[1])/2),Math.abs(d[1]-(a[1]+b[1]+c[1])/3));if(error>.006&&depth<4){triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1);}else out.push(...a,...b,...c);}
 const emitFlat=(data:Float32Array)=>{for(let i=0;i<data.length;i+=9){const area=(data[i+3]-data[i])*(data[i+8]-data[i+2])-(data[i+5]-data[i+2])*(data[i+6]-data[i]);if(Math.abs(area)>1e-8)out.push(data[i],WEST_PLAZA_HEIGHT,data[i+2],data[i+3],WEST_PLAZA_HEIGHT,data[i+5],data[i+6],WEST_PLAZA_HEIGHT,data[i+8]);}};
 for(let i=0;i<p.length;i+=9){const a:Point=[p[i],p[i+1],p[i+2]],b:Point=[p[i+3],p[i+4],p[i+5]],c:Point=[p[i+6],p[i+7],p[i+8]],area=(b[0]-a[0])*(c[2]-a[2])-(b[2]-a[2])*(c[0]-a[0]);if(Math.abs(area)<1e-8)continue;
  const probes=[a,b,c,mid(a,b),mid(b,c),mid(c,a),at((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3)],inside=probes.map(q=>platformDistance(q[0],q[2])>=-.00002);
  if(inside.every(Boolean)){out.push(a[0],WEST_PLAZA_HEIGHT,a[2],b[0],WEST_PLAZA_HEIGHT,b[2],c[0],WEST_PLAZA_HEIGHT,c[2]);continue;}
  // The earlier garden/entrance cutters create new vertices by interpolation.
  // Even a triangle outside the level-plaza polygon may adjoin its graded
  // edge, so retaining those stale heights opened centimetre-scale cracks.
  if(inside.every(x=>!x)){triangle(at(a[0],a[2]),at(b[0],b[2]),at(c[0],c[2]));continue;}
  // Clip only boundary-crossing triangles. Triangulating the entire plaza
  // against every concave boundary triangle would multiply its flat interior.
  const source=new Float32Array([...a,...b,...c]);emitFlat(westPlazaPlan.clip(source));const outsideWest=westPlazaPlan.cut(source);emitFlat(northLandingPlan.clip(outsideWest));const rest=northLandingPlan.cut(outsideWest);
  for(let j=0;j<rest.length;j+=9){const A=at(rest[j],rest[j+2]),B=at(rest[j+3],rest[j+5]),C=at(rest[j+6],rest[j+8]);if(Math.abs((B[0]-A[0])*(C[2]-A[2])-(B[2]-A[2])*(C[0]-A[0]))>1e-8)triangle(A,B,C);}
 }
 return new Float32Array(out);
}
export function buildPoolEdge(g:PhotoGeometry,ground:(u:number,v:number)=>number,plazaSurface?:Float32Array,plazaMaterial?:T.Material){
 const white=new T.MeshStandardMaterial({name:'Chater_white_sloping_pool_shore',color:0xe7e8de,roughness:.9,side:T.DoubleSide});
 const parts=new PhotoGeometry();planFloor(parts,whiteShore,[],()=>WEST_PLAZA_HEIGHT,white);
 for(const [m,geos]of parts.bins)for(const geo of geos){const p=stepRegions.reduce((p,r)=>r.cut(p),geo.attributes.position.array as Float32Array),clipped=new T.BufferGeometry();clipped.setAttribute('position',new T.BufferAttribute(p,3));clipped.computeVertexNormals();g.put(clipped,m);geo.dispose();}
 // This strip is level while its adjoining garden paving is graded. Give it
 // real vertical returns instead of leaving a surface-only blue crack.
 for(let i=0;i<whiteShore.length;i++){const a=whiteShore[i],b=whiteShore[(i+1)%whiteShore.length],n=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.15);for(let j=0;j<n;j++){const u=T.MathUtils.lerp(a[0],b[0],j/n),v=T.MathUtils.lerp(a[1],b[1],j/n),U=T.MathUtils.lerp(a[0],b[0],(j+1)/n),V=T.MathUtils.lerp(a[1],b[1],(j+1)/n),lo=Math.min(WEST_PLAZA_HEIGHT,ground(u,v),ground(U,V))-.25;g.quad([u,lo,v],[u,WEST_PLAZA_HEIGHT,v],[U,WEST_PLAZA_HEIGHT,V],[U,lo,V],white);}}
 for(const {u,v}of flights)g.box(u,WEST_PLAZA_HEIGHT-.15,v,3.3,.15,3.2,white);
 const restored=new PhotoGeometry();
 if(plazaMaterial){planFloor(restored,reclaimed,[],ground,plazaMaterial);for(const[m,geos]of restored.bins)for(const geo of geos){const p=outsideCoping(refinePoolPlazaSurface(westPoolLandRegion.cut(geo.attributes.position.array as Float32Array),ground));geo.setAttribute('position',new T.BufferAttribute(p,3));geo.computeVertexNormals();g.put(geo,m);}}
 // The blue markup represents white transverse inlays, clipped to the forecourt.
 const inlay=white.clone();inlay.name='Chater_white_plaza_inlays';
 if(plazaSurface){
  // Clip the completed paving triangles rather than independently sampling a
  // long stripe. This makes every inlay share the exact rendered slope and
  // inherit the court entrance, stair, planting and pool cut-outs.
  const reclaimedSurface=new Float32Array([...(plazaSurface||[]),...Array.from(restored.bins.values()).flatMap(geos=>geos.flatMap(geo=>Array.from(geo.attributes.position.array)))]);
  const forecourt=outsideCoping(westPoolLandRegion.cut(plazaGardenPlan.cut(reclaimedSurface)));
  for(let v=-35;v<57;v+=6){const strip=planRegion([[-79,v-.09],[-23,v-.09],[-23,v+.09],[-79,v+.09]]),p=outsideCoping(strip.clip(forecourt));for(let i=1;i<p.length;i+=3)p[i]+=.004;const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(p,3));geo.computeVertexNormals();g.put(geo,inlay);}
 }else{
  const lines=new PhotoGeometry();for(let v=-35;v<57;v+=6)planFloor(lines,[[-79,v-.09],[-23,v-.09],[-23,v+.09],[-79,v+.09]],[],(u,v)=>ground(u,v)+.004,inlay,.2);
  for(const [m,geos]of lines.bins)for(const geo of geos){let p=westPoolLandRegion.cut(plazaGardenPlan.cut(parkPlan.clip(geo.attributes.position.array as Float32Array)));p=stepRegions.reduce((p,r)=>r.cut(p),poolEdgeRegion.cut(p));const clipped=new T.BufferGeometry();clipped.setAttribute('position',new T.BufferAttribute(p,3));clipped.computeVertexNormals();g.put(clipped,m);geo.dispose();}
 }
 return {flights:0,stepsPerFlight:0,levelWhiteBands:2,whiteInlays:16,plazaHeight:WEST_PLAZA_HEIGHT};
}
