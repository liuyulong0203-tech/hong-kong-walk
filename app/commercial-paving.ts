import * as T from 'three';
import {terrainHeight,type Building,type Environment} from './city-model';
import {createRenderedRoadSurface,type RoadHeightLayer} from './road-surface';

import type {createFlyoverClearance} from './flyover-clearance';

type V=[number,number];
type Polygon=V[];
type Bounds={minX:number;maxX:number;minZ:number;maxZ:number};
type Edge={a:V;b:V;bounds:Bounds};
type Road={a:number[];b:number[];width:number;bounds:Bounds};
type Mask={p:Polygon;bounds:Bounds};
/** Only call addFront for bays that were actually placed, using their complete
 * frontage interval (including the narrow jamb joints), in map coordinates. */
export type CommercialFront={buildingId:number;a:V;b:V;outward:V};
export type CommercialPavingOptions={flyoverClearance?:ReturnType<typeof createFlyoverClearance>;roadLayers?:readonly RoadHeightLayer[];ground?:(x:number,z:number)=>number};
const CELL=32,TILE_METRES=.225,TEXTURE_METRES=TILE_METRES*8,EPS=1e-7;
const bounds=(p:readonly V[]):Bounds=>({minX:Math.min(...p.map(q=>q[0])),maxX:Math.max(...p.map(q=>q[0])),minZ:Math.min(...p.map(q=>q[1])),maxZ:Math.max(...p.map(q=>q[1]))});
const overlap=(a:Bounds,b:Bounds)=>a.minX<=b.maxX+EPS&&a.maxX+EPS>=b.minX&&a.minZ<=b.maxZ+EPS&&a.maxZ+EPS>=b.minZ;
function projectedArea(p:ArrayLike<number>){
 let sum=0;for(let i=0;i<p.length;i+=9)sum+=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+5]-p[i+2])*(p[i+6]-p[i]))*.5;
 return sum;
}
function area(p:Polygon){let s=0;for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length];s+=a[0]*b[1]-b[0]*a[1];}return s*.5;}
function contains(x:number,z:number,p:readonly number[][]){let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[i],b=p[j];if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return inside;}
function center(p:Polygon):V{return [p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];}
function clean(p:Polygon){const result=p.filter((q,i)=>!i||Math.hypot(q[0]-p[i-1][0],q[1]-p[i-1][1])>1e-6);if(result.length>2&&Math.hypot(result[0][0]-result.at(-1)![0],result[0][1]-result.at(-1)![1])<1e-6)result.pop();return result.length>2&&Math.abs(area(result))>1e-6?result:[];}
function side(a:V,b:V,p:V){return (b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);}
function half(p:Polygon,a:V,b:V,positive:boolean){const result:Polygon=[];for(let i=0;i<p.length;i++){const q=p[i],r=p[(i+1)%p.length],s=side(a,b,q)*(positive?1:-1),t=side(a,b,r)*(positive?1:-1),inside=s>=-EPS,next=t>=-EPS;if(inside)result.push(q);if(inside!==next){const k=s/(s-t);result.push([q[0]+(r[0]-q[0])*k,q[1]+(r[1]-q[1])*k]);}}return clean(result);}
/** Subtract one convex mask without requiring a polygon boolean dependency. */
function subtract(p:Polygon,mask:Polygon){let inner=p;const result:Polygon[]=[],positive=area(mask)>0;for(let i=0;i<mask.length&&inner.length;i++){const a=mask[i],b=mask[(i+1)%mask.length],outside=half(inner,a,b,!positive);if(outside.length)result.push(outside);inner=half(inner,a,b,positive);}return result;}
class Grid<A extends {bounds:Bounds}>{
 cells=new Map<string,A[]>();
 add(a:A){const b=a.bounds;for(let x=Math.floor(b.minX/CELL);x<=Math.floor(b.maxX/CELL);x++)for(let z=Math.floor(b.minZ/CELL);z<=Math.floor(b.maxZ/CELL);z++){const key=x+'_'+z;let list=this.cells.get(key);if(!list)this.cells.set(key,list=[]);list.push(a);}}
 query(b:Bounds){const result=new Set<A>();for(let x=Math.floor(b.minX/CELL);x<=Math.floor(b.maxX/CELL);x++)for(let z=Math.floor(b.minZ/CELL);z<=Math.floor(b.maxZ/CELL);z++)for(const a of this.cells.get(x+'_'+z)||[])if(overlap(a.bounds,b))result.add(a);return [...result];}
 at(x:number,z:number){return this.cells.get(Math.floor(x/CELL)+'_'+Math.floor(z/CELL))||[];}
 clear(){this.cells.clear();}
}
function edges(p:Polygon){return p.map((a,i)=>{const b=p[(i+1)%p.length];return {a,b,bounds:bounds([a,b])};});}
function projection(x:number,z:number,r:Road){const dx=r.b[0]-r.a[0],dz=r.b[2]-r.a[2],t=T.MathUtils.clamp(((x-r.a[0])*dx+(z-r.a[2])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(x-r.a[0]-dx*t,z-r.a[2]-dz*t);}

export function createCommercialPaving(environment:Environment,options:CommercialPavingOptions={}){
 const root=new T.Group();root.name='Commercial_small_square_paving';
 // 64 small square tiles repeat over 1.8 metres. They are pixels, not meshes.
 let texture:T.CanvasTexture|undefined;
 if(typeof document!=='undefined'){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const c=canvas.getContext('2d');
  if(c){c.fillStyle='#817f76';c.fillRect(0,0,512,512);for(let z=0;z<8;z++)for(let x=0;x<8;x++){
   const k=(x*29+z*13+x*z*3)%11,shade=166+k*2;c.fillStyle=`rgb(${shade+8},${shade+6},${shade-1})`;c.fillRect(x*64+2,z*64+2,60,60);
   c.fillStyle='rgba(244,241,226,.28)';c.fillRect(x*64+3,z*64+3,58,1);c.fillRect(x*64+3,z*64+3,1,58);c.fillStyle='rgba(60,57,49,.16)';c.fillRect(x*64+3,z*64+60,58,1);c.fillRect(x*64+60,z*64+3,1,58);
   for(let n=0;n<15;n++){const px=x*64+6+(n*17+k*7)%51,pz=z*64+6+(n*23+k*11)%51;c.fillStyle=n%2?'rgba(75,71,62,.10)':'rgba(240,235,217,.15)';c.fillRect(px,pz,1,1);}
  }texture=new T.CanvasTexture(canvas);texture.name='Commercial_225mm_square_tile_texture';texture.wrapS=texture.wrapT=T.RepeatWrapping;texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;}
 }
 const material=new T.MeshStandardMaterial({name:'Commercial_225mm_square_paving',color:texture?0xffffff:0xb7b5a8,map:texture??null,roughness:.96,metalness:0,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const ground=options.ground||((x:number,z:number)=>terrainHeight(environment,x,z)),fronts:CommercialFront[]=[];
 const roads=new Grid<Road>(),landEdges=new Grid<Edge>(),buildings=new Grid<{id:number;p:Polygon;bounds:Bounds}>(),asphalt=new Grid<Mask>(),used=new Grid<Mask>();
 // Ray crossings only visit coastline edges in this latitude band, rather
 // than scanning Hong Kong's complete coast at every 24 cm frontage probe.
 const land=environment.land.map(p=>({rings:p.map(r=>{const rows=new Map<number,Edge[]>();for(const edge of edges(clean(r as Polygon)))for(let z=Math.floor(edge.bounds.minZ/CELL);z<=Math.floor(edge.bounds.maxZ/CELL);z++){let list=rows.get(z);if(!list)rows.set(z,list=[]);list.push(edge);}return {rows,bounds:bounds(r as Polygon)};}),bounds:bounds(p[0] as Polygon)}));
 for(const p of environment.land)for(const r of p)for(const edge of edges(clean(r as Polygon)))landEdges.add(edge);
 for(const road of environment.roads)for(let i=1;i<road.p.length;i++){const a=road.p[i-1],b=road.p[i],width=road.width||6,box=bounds([[a[0],a[2]],[b[0],b[2]]]);roads.add({a,b,width,bounds:{minX:box.minX-width/2-22,maxX:box.maxX+width/2+22,minZ:box.minZ-width/2-22,maxZ:box.maxZ+width/2+22}});}
 let roadSampler:ReturnType<typeof createRenderedRoadSurface>|undefined,pavementSampler:ReturnType<typeof createRenderedRoadSurface>|undefined,sampler:ReturnType<typeof createRenderedRoadSurface>|undefined,surfacePositions=new Float32Array(),finished=false;
 let attempted=0,accepted=0,areaM2=0,rejected=0,triangles=0,frontageCount=0;
 const ids=new Set<number>(),chunks:{mesh:T.Mesh;x:number;z:number;r:number}[]=[];
 function isLand(x:number,z:number){const inside=(r:typeof land[number]['rings'][number])=>{let hit=false;for(const {a,b}of r.rows.get(Math.floor(z/CELL))||[])if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])hit=!hit;return hit;};return land.some(q=>x>=q.bounds.minX&&x<=q.bounds.maxX&&z>=q.bounds.minZ&&z<=q.bounds.maxZ&&inside(q.rings[0])&&!q.rings.slice(1).some(inside));}
 function occupied(x:number,z:number){return buildings.at(x,z).some(b=>x>b.bounds.minX+EPS&&x<b.bounds.maxX-EPS&&z>b.bounds.minZ+EPS&&z<b.bounds.maxZ-EPS&&contains(x,z,b.p));}
 function setRoadLayers(layers:readonly RoadHeightLayer[]){if(finished)throw new Error('Set paving road layers before finish');asphalt.clear();roadSampler=createRenderedRoadSurface(layers);pavementSampler=createRenderedRoadSurface(layers,25,['sidewalk','curb']);for(const layer of layers)if(layer.name==='asphalt')for(let i=0;i+8<layer.p.length;i+=9){const p:Polygon=[[layer.p[i],layer.p[i+2]],[layer.p[i+3],layer.p[i+5]],[layer.p[i+6],layer.p[i+8]]];if(Math.abs(area(p))>1e-7)asphalt.add({p,bounds:bounds(p)});}}
 if(options.roadLayers)setRoadLayers(options.roadLayers);
 function ingest(rows:readonly Building[]){if(finished)throw new Error('Ingest all paving obstacles before finish');for(const b of rows){if(ids.has(b.id))continue;ids.add(b.id);for(const r of b.r){const p=clean(r[0] as Polygon);if(p.length)buildings.add({id:b.id,p,bounds:bounds(p)});}}}
 function addFront(front:CommercialFront){if(finished)throw new Error('Cannot add commercial frontage after finish');const n=Math.hypot(...front.outward);if(n<.001||Math.hypot(front.a[0]-front.b[0],front.a[1]-front.b[1])<.05)return;fronts.push({...front,a:[...front.a],b:[...front.b],outward:[front.outward[0]/n,front.outward[1]/n]});}
 function roadAt(x:number,z:number){let distance=Infinity,result:Road|undefined;for(const road of roads.at(x,z)){const d=projection(x,z,road)-road.width/2;if(d<distance){distance=d;result=road;}}return {distance,road:result};}
 function targetDepth(x:number,z:number,nx:number,nz:number){
  const initial=roadAt(x+nx*.3,z+nz*.3);if(!initial.road||initial.distance>16)return;
  // Follow each part of the curved frontage independently. A foreground wall,
  // water edge, or courtyard blocks the connection instead of being bridged.
  for(let d=.08;d<=18;d+=.24){const px=x+nx*d,pz=z+nz*d,g=ground(px,pz)+.17;if(!isLand(px,pz)||occupied(px,pz))return;
   const p=pavementSampler?.height(px,pz,g);if(d>=.32&&p!==undefined&&Math.abs(p-g)<.65)return d+.16;
   const actual=roadSampler?.height(px,pz,g),distance=projection(px,pz,initial.road)-initial.road.width/2;if(actual!==undefined&&Math.abs(actual-g)<1.5||distance<.14)return Math.max(.08,d-.10);
  }
 }
 // Split only where a real coastline/building edge crosses this little ribbon.
 // This retains exact corners and holes instead of rejecting a whole rectangle.
 function cutBoundary(polygons:Polygon[],edge:Edge){const result:Polygon[]=[];for(const p of polygons){if(!overlap(bounds(p),edge.bounds)){result.push(p);continue;}const signs=p.map(q=>side(edge.a,edge.b,q));if(Math.min(...signs)>=-EPS||Math.max(...signs)<=EPS){result.push(p);continue;}for(const q of [half(p,edge.a,edge.b,true),half(p,edge.a,edge.b,false)])if(q.length)result.push(q);}return result;}
 function finish(){if(finished)return;finished=true;frontageCount=fronts.length;
  const bins=new Map<string,{p:number[];uv:number[]}>();
  function emit(p:Polygon){for(let i=1;i<p.length-1;i++){const q=(area(p)>0?[p[0],p[i+1],p[i]]:[p[0],p[i],p[i+1]]) as Polygon,c=center(q),key=Math.floor(c[0]/125)+'_'+Math.floor(c[1]/125);let bin=bins.get(key);if(!bin)bins.set(key,bin={p:[],uv:[]});const triArea=Math.abs(area(q));if(triArea<1e-6)continue;
    // The vertex heights are also the collision heights, with no hidden raised
    // slab. At the old pavement seam its surveyed level takes precedence.
    for(const [x,z]of q){const g=ground(x,z)+.17,pave=pavementSampler?.height(x,z,g),y=pave!==undefined&&Math.abs(pave-g)<.65?pave:g;bin.p.push(x,y+.008,z);bin.uv.push(x/TEXTURE_METRES,z/TEXTURE_METRES);}areaM2+=triArea;triangles++;
   }}
  for(const front of fronts){let frontAccepted=false;const dx=front.b[0]-front.a[0],dz=front.b[1]-front.a[1],length=Math.hypot(dx,dz),segments=Math.max(1,Math.ceil(length/2.4)),[nx,nz]=front.outward;
   for(let k=0;k<segments;k++){attempted++;const a:V=[front.a[0]+dx*k/segments,front.a[1]+dz*k/segments],b:V=[front.a[0]+dx*(k+1)/segments,front.a[1]+dz*(k+1)/segments],da=targetDepth(a[0]+dx/length*.025,a[1]+dz/length*.025,nx,nz),db=targetDepth(b[0]-dx/length*.025,b[1]-dz/length*.025,nx,nz);
    if(da===undefined&&db===undefined){rejected++;continue;}const depthA=da??db!,depthB=db??da!,steps=Math.max(1,Math.ceil(Math.max(depthA,depthB)/2.4));
    for(let j=0;j<steps;j++){const near=j/steps,far=(j+1)/steps,point=(p:V,d:number,t:number):V=>[p[0]+nx*(.035+(d-.035)*t),p[1]+nz*(.035+(d-.035)*t)];const quad=clean([point(a,depthA,near),point(b,depthB,near),point(b,depthB,far),point(a,depthA,far)]);if(!quad.length)continue;const box=bounds(quad);let pieces=[quad];
     for(const edge of landEdges.query(box))pieces=cutBoundary(pieces,edge);
     const nearby=buildings.query(box);for(const building of nearby)for(const edge of edges(building.p))if(overlap(box,edge.bounds))pieces=cutBoundary(pieces,edge);
     pieces=pieces.filter(p=>{const [x,z]=center(p);return isLand(x,z)&&!occupied(x,z);});
     const masks=[...asphalt.query(box),...used.query(box)];
     // Without rendered road triangles (small test scenes), exclude conservative
     // polyline road rectangles. Production always supplies the exact surface.
     if(!roadSampler)for(const r of roads.query(box)){const vx=r.b[0]-r.a[0],vz=r.b[2]-r.a[2],len=Math.hypot(vx,vz);if(!len)continue;const ox=vz/len*(r.width/2+.04),oz=-vx/len*(r.width/2+.04),p:Polygon=[[r.a[0]+ox,r.a[2]+oz],[r.b[0]+ox,r.b[2]+oz],[r.b[0]-ox,r.b[2]-oz],[r.a[0]-ox,r.a[2]-oz]];if(overlap(box,bounds(p)))masks.push({p,bounds:bounds(p)});}
     for(const mask of masks){pieces=pieces.flatMap(p=>overlap(bounds(p),mask.bounds)?subtract(p,mask.p):[p]);if(!pieces.length)break;}
     if(pieces.length){for(const p of pieces)emit(p);used.add({p:quad,bounds:box});frontAccepted=true;}
    }
   }if(frontAccepted)accepted++;
  }
  if(options.flyoverClearance)for(const [key,bin] of bins){
   const positions=new Float32Array(bin.p),trimmed=options.flyoverClearance.cut(positions);
   if(trimmed===positions)continue;
   areaM2+=projectedArea(trimmed)-projectedArea(positions);triangles+=(trimmed.length-positions.length)/9;
   if(!trimmed.length){bins.delete(key);continue;}
   bin.p=Array.from(trimmed);bin.uv=[];for(let i=0;i<trimmed.length;i+=3)bin.uv.push(trimmed[i]/TEXTURE_METRES,trimmed[i+2]/TEXTURE_METRES);
  }
  const total=Array.from(bins.values()).reduce((n,b)=>n+b.p.length,0);surfacePositions=new Float32Array(total);let offset=0;
  for(const [key,bin]of bins){surfacePositions.set(bin.p,offset);offset+=bin.p.length;const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(bin.p,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(bin.uv,2));geometry.computeVertexNormals();geometry.computeBoundingSphere();const mesh=new T.Mesh(geometry,material);mesh.name='Commercial_paving_cell_'+key;mesh.castShadow=false;mesh.receiveShadow=true;mesh.userData.commercialPaving=true;root.add(mesh);const sphere=geometry.boundingSphere!;chunks.push({mesh,x:sphere.center.x,z:sphere.center.z,r:sphere.radius});}
  sampler=createRenderedRoadSurface([{name:'sidewalk',p:surfacePositions}],25,['sidewalk']);
  // All expensive polygon work is one-off, never part of the frame/wheel loop.
  used.clear();asphalt.clear();roads.clear();buildings.clear();landEdges.clear();fronts.length=0;roadSampler=undefined;pavementSampler=undefined;
 }
 return {root,material,texture,ingest,addFront,setRoadLayers,finish,
  get surfacePositions(){return surfacePositions;},
  height:(x:number,z:number,previousY:number)=>sampler?.height(x,z,previousY),
  update(view:T.Vector3,exporting=false){for(const q of chunks)q.mesh.visible=exporting||(view.x-q.x)**2+(view.z-q.z)**2<(500+q.r)**2;},
  stats:()=>({frontages:finished?frontageCount:fronts.length,acceptedFrontages:accepted,attemptedStrips:attempted,rejectedStrips:rejected,triangles,areaM2:Math.round(areaM2*100)/100,chunks:chunks.length,tileMetres:TILE_METRES,materials:1,textures:texture?1:0,realTimeLights:0}),
  dispose(){for(const q of chunks)q.mesh.geometry.dispose();texture?.dispose();material.dispose();sampler=undefined;surfacePositions=new Float32Array();root.clear();}
 };
}
