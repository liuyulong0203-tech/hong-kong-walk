import * as T from 'three';
import type {RoadSurfaces} from './city-model';
import {createRenderedRoadSurface} from './road-surface';
import {planRegion,pavementOuter,pavementInner} from './chater-site-plan';
import {chaterRoadRepairRing} from './chater-street-corner';
import type {Ring} from './photo-geometry';

const C=Math.cos(.278),S=Math.sin(.278),world=(u:number,v:number):[number,number]=>[206+u*C-v*S,535+u*S+v*C];
const ring:Ring=chaterRoadRepairRing.map(p=>world(...p)),region=planRegion(ring);
const bounds=[Math.min(...ring.map(p=>p[0])),Math.max(...ring.map(p=>p[0])),Math.min(...ring.map(p=>p[1])),Math.max(...ring.map(p=>p[1]))];
const PATCH_FILE='generated-chater-road-edge',PAINT_FILE='generated-chater-road-edge-markings';

/** Replace the obsolete separate patch with the same asphalt/paint layers used
 * by makeRoads and createRenderedRoadSurface. Heights come from existing road
 * triangles, including a short planar extension across the old sidewalk gap. */
export function repairChaterRoadEdge(layers:RoadSurfaces['layers'],ground:(x:number,z:number)=>number){
 if(layers.some(l=>l.file===PATCH_FILE))return {repaired:false,asphaltTriangles:0,whiteEdgeSegments:0};
 const asphalt=layers.find(l=>l.name==='asphalt');if(!asphalt)return {repaired:false,asphaltTriangles:0,whiteEdgeSegments:0};
 const original=createRenderedRoadSurface(layers);
 type Triangle={a:[number,number];b:[number,number];c:[number,number];y:number;gx:number;gz:number;minX:number;maxX:number;minZ:number;maxZ:number};
 const triangles:Triangle[]=[];
 for(const layer of layers){if(layer.name!=='asphalt')continue;const p=layer.p;
  for(let i=0;i<p.length;i+=9){const xs=[p[i],p[i+3],p[i+6]],zs=[p[i+2],p[i+5],p[i+8]],minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);if(maxX<bounds[0]-10||minX>bounds[1]+10||maxZ<bounds[2]-10||minZ>bounds[3]+10)continue;
   const a:[number,number]=[p[i],p[i+2]],b:[number,number]=[p[i+3],p[i+5]],c:[number,number]=[p[i+6],p[i+8]],dx=b[0]-a[0],dz=b[1]-a[1],ex=c[0]-a[0],ez=c[1]-a[1],dy=p[i+4]-p[i+1],ey=p[i+7]-p[i+1],det=dx*ez-dz*ex;if(Math.abs(det)<1e-8)continue;
   if(Math.abs((p[i+1]+p[i+4]+p[i+7])/3-ground((a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3))>2)continue;
   triangles.push({a,b,c,y:p[i+1],gx:(dy*ez-dz*ey)/det,gz:(dx*ey-dy*ex)/det,minX,maxX,minZ,maxZ});
  }
 }
 function segmentDistanceSq(x:number,z:number,a:number[],b:number[]){const dx=b[0]-a[0],dz=b[1]-a[1],t=T.MathUtils.clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz),0,1);return (x-a[0]-dx*t)**2+(z-a[1]-dz*t)**2;}
 function height(x:number,z:number){const g=ground(x,z),h=original.height(x,z,g);if(h!==undefined&&Math.abs(h-g)<2)return h;
  let distance=144,result:number|undefined;
  for(const t of triangles){const dx=Math.max(t.minX-x,0,x-t.maxX),dz=Math.max(t.minZ-z,0,z-t.maxZ);if(dx*dx+dz*dz>distance)continue;
   const d=Math.min(segmentDistanceSq(x,z,t.a,t.b),segmentDistanceSq(x,z,t.b,t.c),segmentDistanceSq(x,z,t.c,t.a)),y=t.y+t.gx*(x-t.a[0])+t.gz*(z-t.a[1]);if(d<distance&&Math.abs(y-g)<2){distance=d;result=y;}
  }
  if(result===undefined)throw new Error('Chater road edge has no nearby surveyed road surface');return result;
 }
 // Clip only triangles touching this small strip. Preserve all unrelated city
 // geometry byte-for-byte, rather than repeatedly clipping million-vertex layers.
 function cut(p:Float32Array){const touched:number[]=[],parts:number[]=[];for(let i=0;i<p.length;i+=9){if(Math.max(p[i],p[i+3],p[i+6])<bounds[0]||Math.min(p[i],p[i+3],p[i+6])>bounds[1]||Math.max(p[i+2],p[i+5],p[i+8])<bounds[2]||Math.min(p[i+2],p[i+5],p[i+8])>bounds[3])continue;touched.push(i);for(let j=0;j<9;j++)parts.push(p[i+j]);}if(!touched.length)return p;
  const remainder=region.cut(new Float32Array(parts)),out=new Float32Array(p.length-parts.length+remainder.length);let start=0,cursor=0;for(const i of touched){out.set(p.subarray(start,i),cursor);cursor+=i-start;start=i+9;}out.set(p.subarray(start),cursor);cursor+=p.length-start;out.set(remainder,cursor);return out;
 }
 const patch:number[]=[],inside=pavementOuter.map(p=>world(...p)),outside=ring.slice(0,pavementOuter.length);
 function triangle(a:number[],b:number[],c:number[]){const points=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0?[a,c,b]:[a,b,c];for(const p of points)patch.push(p[0],height(p[0],p[1]),p[1]);}
 // Subdivide along/across the strip instead of isotropically splitting long,
 // narrow polygon triangles; this keeps the local repair to a few thousand faces.
 for(let i=1;i<inside.length;i++){const a=inside[i-1],b=inside[i],A=outside[i-1],B=outside[i],along=Math.ceil(Math.max(Math.hypot(b[0]-a[0],b[1]-a[1]),Math.hypot(B[0]-A[0],B[1]-A[1]))/.75),across=Math.ceil(Math.max(Math.hypot(A[0]-a[0],A[1]-a[1]),Math.hypot(B[0]-b[0],B[1]-b[1]))/.75),at=(s:number,t:number)=>[T.MathUtils.lerp(T.MathUtils.lerp(a[0],b[0],s),T.MathUtils.lerp(A[0],B[0],s),t),T.MathUtils.lerp(T.MathUtils.lerp(a[1],b[1],s),T.MathUtils.lerp(A[1],B[1],s),t)];
  for(let s=0;s<along;s++)for(let t=0;t<across;t++){const p=at(s/along,t/across),q=at((s+1)/along,t/across),r=at((s+1)/along,(t+1)/across),w=at(s/along,(t+1)/across);triangle(p,q,r);triangle(p,r,w);}
 }
 for(const layer of layers)if(['asphalt','sidewalk','curb','markings'].includes(layer.name))layer.p=cut(layer.p);
 layers.push({...asphalt,file:PATCH_FILE,p:new Float32Array(patch)});
 const surface=createRenderedRoadSurface(layers),paint:number[]=[],line=pavementOuter.map((p,i)=>{const a=pavementInner[i],length=Math.hypot(p[0]-a[0],p[1]-a[1]);return world(p[0]+.35*(p[0]-a[0])/length,p[1]+.35*(p[1]-a[1])/length);});let whiteEdgeSegments=0;
 for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length*.075,nz=-dx/length*.075,n=Math.ceil(length/.5);for(let j=0;j<n;j++){
  const x=a[0]+dx*j/n,z=a[1]+dz*j/n,X=a[0]+dx*(j+1)/n,Z=a[1]+dz*(j+1)/n,points=[[x-nx,z-nz],[X-nx,Z-nz],[X+nx,Z+nz],[x+nx,z+nz]],heights=points.map(p=>surface.height(p[0],p[1],ground(p[0],p[1])));if(heights.some(y=>y===undefined))continue;
  for(const k of [0,2,1,0,3,2])paint.push(points[k][0],heights[k]!+.025,points[k][1]);whiteEdgeSegments++;
 }}
 const marking=layers.find(l=>l.name==='markings');layers.push({name:'markings',color:marking?.color??0xefeedd,file:PAINT_FILE,p:new Float32Array(paint)});
 return {repaired:true,asphaltTriangles:patch.length/9,whiteEdgeSegments};
}
