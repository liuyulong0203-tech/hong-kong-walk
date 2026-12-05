import * as T from 'three';
import {landscapeRegion} from './landscape-region';
import {PhotoGeometry,type Point,type Ring} from './photo-geometry';

// Four-line aerial markup, fitted in the garden's metre frame. Roadside points
// are constrained to the rendered kerb; image perspective is not a survey.
// Court-facing strip follows the actual long facade bearing, then bends toward
// the plaza before the gatehouse (local centre -74.57, 21.73). Keeping this same
// edge for plaza, planted strip and collision leaves the gate apron outside.
const courtSlope=.185/70.246;
const courtSide=(v:number):[number,number]=>[-78.2+(v+39.7)*courtSlope,v];
export const plazaWestEdge:Ring=[courtSide(-39.7),courtSide(6)];
function curveEdge(b:[number,number],c:[number,number],d:[number,number],segments:number){const a=plazaWestEdge.at(-1)!;for(let i=1;i<=segments;i++){const t=i/segments,s=1-t;plazaWestEdge.push([s*s*s*a[0]+3*s*s*t*b[0]+3*s*t*t*c[0]+t*t*t*d[0],s*s*s*a[1]+3*s*s*t*b[1]+3*s*t*t*c[1]+t*t*t*d[1]]);}}
curveEdge([-78.05,12],[-67.6,14],[-67.6,21.8],8);
curveEdge([-67.6,31],[-68.4,38],[-65.8,44],10);
curveEdge([-61,51],[-57,56],[-51,59],9);
curveEdge([-45,62.6],[-42,62.2],[-35.6,60.92],7);
export const parkBoundary:Ring=[courtSide(-43.4),[51.2,-43.8],[51.4,-30],[51,22],[50.4,44],[49,48.3],[22,52.5],[-5,56.3],[-27,59.2],...plazaWestEdge.slice().reverse()];
export const gardenBoundary:Ring=[[-43.8,-39.8],[-4,-39.7],[48.8,-41.5],[49.1,-30],[48.7,20],[48.2,43],[47.5,46.7],[21,50.8],[-5,54.5],[-24,57],[-27,54.7],[-24.5,45],[-23.2,32.3],[-24.3,19.1],[-35.8,9],[-50.2,-7.6]];
export const pavementOuter:Ring=[[-146,32.72],[-107.49,32.39],[-98.77,32.45],[-87.95,33.9],[-77.89,39.57],[-70.94,47.02],[-64.12,55.09],[-60.34,59.64],[-54.24,65.18],[-42.1,67.75],[-22.42,65.19],[16.25,60.11],[47.23,55.36],[50.2,54.6]];
const pavementInnerBase:Ring=[[-145.74,29.13],[-107.51,29.32],[-97.4,29.88],[-85.65,32.14],[-75.23,38.35],[-68.28,45.79],[-62.52,52.66],[-59.59,56.77],[-54.32,62.1],[-42.1,64.5],[-22.55,61.95],[16.03,56.86],[46.62,52.16],[49.6,51.4]];
// Keep the surveyed asphalt kerb fixed; widen the inside edge at curved pinches.
export const pavementInner:Ring=pavementInnerBase.map((p,i)=>{const a=pavementOuter[i],d=Math.hypot(p[0]-a[0],p[1]-a[1]);return[p[0]+.6*(p[0]-a[0])/d,p[1]+.6*(p[1]-a[1])/d];});
// Round the lawn-facing bus-stop corner without moving the surveyed road kerb.
// The former triangular tip at index 9 made the two shelters pinch the path.
// Keeping pavementInner as the survey correspondence preserves the road repair
// offsets; only this inner landscape edge and its pavement footprint are revised.
const roundedLawnControls:Ring=pavementInner.map(p=>[...p]);
roundedLawnControls[9][1]-=1.25;
export const pavementLawnEdge:Ring=[];
for(let i=0;i<roundedLawnControls.length;i++){
 const p=roundedLawnControls[i];
 if(i<6||i>11){pavementLawnEdge.push(p);continue;}
 const a=roundedLawnControls[i-1],b=roundedLawnControls[i+1],la=Math.hypot(p[0]-a[0],p[1]-a[1]),lb=Math.hypot(b[0]-p[0],b[1]-p[1]),da=Math.min(8,la*.45),db=Math.min(8,lb*.45),A:[number,number]=[p[0]+(a[0]-p[0])*da/la,p[1]+(a[1]-p[1])*da/la],B:[number,number]=[p[0]+(b[0]-p[0])*db/lb,p[1]+(b[1]-p[1])*db/lb];
 const n=Math.max(8,Math.ceil((da+db)/.35));for(let j=0;j<=n;j++){const t=j/n,w=1-t;pavementLawnEdge.push([w*w*A[0]+2*w*t*p[0]+t*t*B[0],w*w*A[1]+2*w*t*p[1]+t*t*B[1]]);}
}
export const pavementBoundary:Ring=[...pavementOuter,...pavementLawnEdge.slice().reverse()];

/** Concave polygon containment and clipping share the exact same outline. */
export function planRegion(ring:Ring){
 const minU=Math.min(...ring.map(p=>p[0])),maxU=Math.max(...ring.map(p=>p[0])),minV=Math.min(...ring.map(p=>p[1])),maxV=Math.max(...ring.map(p=>p[1]));
 const edges=ring.map((b,i)=>{const a=ring[(i+ring.length-1)%ring.length],du=b[0]-a[0],dv=b[1]-a[1];return{u:a[0],v:a[1],endV:b[1],du,dv,lengthSq:du*du+dv*dv};});
 const vertices=ring.map(p=>new T.Vector2(...p));
 const triangles=T.ShapeUtils.triangulateShape(vertices,[]).map(ids=>{const r=ids.map(i=>ring[i]) as Ring;if(T.ShapeUtils.isClockWise(r.map(p=>new T.Vector2(...p))))r.reverse();return r;});
 // Keep intermediate clipping vertices in double precision. Rounding after each
 // cutter repeatedly splits shared curved edges into numerical slivers.
 // Keep clipping vertices in double precision until all shared edges are cut.
 const cutters=triangles.map(landscapeRegion);
 // Most traffic queries are kilometres outside this small park. Reject by bounds
 // before checking edges; retain exact signed-distance semantics at every border.
 function inside(u:number,v:number){let result=false;for(const e of edges)if((e.v>v)!==(e.endV>v)&&u<e.du*(v-e.v)/e.dv+e.u)result=!result;return result;}
 function edgeDistanceSq(u:number,v:number){let min=Infinity;for(const e of edges){const t=e.lengthSq?Math.max(0,Math.min(1,((u-e.u)*e.du+(v-e.v)*e.dv)/e.lengthSq)):0,dx=u-e.u-e.du*t,dz=v-e.v-e.dv*t;min=Math.min(min,dx*dx+dz*dz);}return min;}
 function distance(u:number,v:number){const d=Math.sqrt(edgeDistanceSq(u,v));return inside(u,v)?d:-d;}
 function contains(u:number,v:number,margin=0){
  const pad=Math.max(0,margin);if(u<minU-pad||u>maxU+pad||v<minV-pad||v>maxV+pad)return false;
  const interior=inside(u,v);if(interior&&margin>=0)return true;if(!interior&&margin<0)return false;
  const d=edgeDistanceSq(u,v);return margin>=0?d<=margin*margin:d>=margin*margin;
 }
 function clip(p:Float32Array){const out:number[]=[];for(let i=0;i<p.length;i+=9)for(const tri of triangles){let poly:Point[]=[[p[i],p[i+1],p[i+2]],[p[i+3],p[i+4],p[i+5]],[p[i+6],p[i+7],p[i+8]]];for(let e=0;e<3&&poly.length;e++){const a=tri[e],b=tri[(e+1)%3],side=(p:Point)=>(b[0]-a[0])*(p[2]-a[1])-(b[1]-a[1])*(p[0]-a[0]),next:Point[]=[];for(let j=0;j<poly.length;j++){const A=poly[j],B=poly[(j+1)%poly.length],da=side(A),db=side(B);if(da>=0)next.push(A);if((da>=0)!==(db>=0)){const t=da/(da-db);next.push(A.map((v,k)=>v+(B[k]-v)*t) as Point);}}poly=next;}for(let j=1;j<poly.length-1;j++)out.push(...poly[0],...poly[j],...poly[j+1]);}return new Float32Array(out);}
 function cut(p:Float32Array){
  // Only triangles touching this parcel need its many curved-edge cutters.
  // Keep distant street/terrain triangles out of every subdivision pass.
  const outside:number[]=[],nearby:number[]=[];
  for(let i=0;i<p.length;i+=9){const xs=[p[i],p[i+3],p[i+6]],zs=[p[i+2],p[i+5],p[i+8]],target=Math.max(...xs)<minU||Math.min(...xs)>maxU||Math.max(...zs)<minV||Math.min(...zs)>maxV?outside:nearby;for(let j=0;j<9;j++)target.push(p[i+j]);}
  const clipped=cutters.reduce<ArrayLike<number>>((data,r)=>r.cutVertices(data),nearby),out=new Float32Array(outside.length+clipped.length);out.set(outside);out.set(clipped,outside.length);return out;
 }
 return{distance,contains,clip,cut};
}
export const parkPlan=planRegion(parkBoundary),gardenPlan=planRegion(gardenBoundary),pavementPlan=planRegion(pavementBoundary);

export function planFloor(g:PhotoGeometry,outline:Ring,holes:Ring[],height:(u:number,v:number)=>number,material:T.Material,maxEdge=4){
 const shape=new T.Shape(outline.map(([u,v])=>new T.Vector2(u,-v)));for(const ring of holes)shape.holes.push(new T.Path(ring.map(([u,v])=>new T.Vector2(u,-v))));
 const geometry=new T.ShapeGeometry(shape),p=geometry.attributes.position,index=geometry.index!;
 function triangle(a:T.Vector2,b:T.Vector2,c:T.Vector2,depth=0){if(depth<12&&Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))>maxEdge){const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1);return;}const at=(p:T.Vector2):Point=>[p.x,height(p.x,-p.y),-p.y];g.quad(at(a),at(b),at(c),at(c),material);}
 for(let i=0;i<index.count;i+=3){const at=(j:number)=>new T.Vector2(p.getX(index.getX(j)),p.getY(index.getX(j)));triangle(at(i),at(i+1),at(i+2));}geometry.dispose();
}

export function planBorder(g:PhotoGeometry,line:Ring,width:number,height:(u:number,v:number)=>number,material:T.Material,closed=true){
 for(let i=0;i<(closed?line.length:line.length-1);i++){const a=line[i],b=line[(i+1)%line.length],dx=b[0]-a[0],dv=b[1]-a[1],l=Math.hypot(dx,dv),n=Math.ceil(l/1.1),nu=dv/l*width/2,nv=-dx/l*width/2;for(let j=0;j<n;j++){const p:[number,number]=[a[0]+dx*j/n,a[1]+dv*j/n],q:[number,number]=[a[0]+dx*(j+1)/n,a[1]+dv*(j+1)/n],y=height(...p)+.018,Y=height(...q)+.018;g.quad([p[0]-nu,y,p[1]-nv],[q[0]-nu,Y,q[1]-nv],[q[0]+nu,Y,q[1]+nv],[p[0]+nu,y,p[1]+nv],material);}}
}
