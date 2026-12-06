import {buildOldBOC,OLD_BOC} from './old-boc-model';
import {buildPhotoBuilding,PHOTO_BUILDINGS} from './central-photo-buildings';
import {buildPlaTower,buildPlaPodium} from './pla-model';
import {buildAdmiraltyNeighbour} from './admiralty-neighbours';
import {buildCourt,COURT} from './court-model';
import {buildCenotaph,CENOTAPH} from './cenotaph-model';
import {buildHenderson,HENDERSON} from './henderson-model';
import {buildFairmont} from './fairmont-model';
import {buildLippo,buildLippoPodium} from './lippo-model';
import {buildFarEastFinance,FAR_EAST_FINANCE} from './far-east-finance-model';
import {buildBankOfAmerica,ADMIRALTY_TOWERS} from './admiralty-towers';
import {buildCKC2,CKC2} from './ckc2-photo-model';
import {buildHongKongClub} from './hong-kong-club-model';
import * as T from 'three';
import {surfaceMesh} from './streetscape';
import {partitionSurfaceTriangles} from './spatial-surfaces';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildIFC,defaults} from './ifc-model';
import {buildBOC} from './boc-model';
import {bocSiteYaw} from './boc-base';
import {buildHSBC} from './hsbc-model';
import {buildHKCEC} from './hkcec-model';
import {buildCKC} from './ckc-model';
import {buildCentralPlaza} from './plaza-model';
import {buildObservationWheel} from './wheel-model';
export type Building={id:number;n:string;en:string;x:number;z:number;b:number;h:number;q:string;r:number[][][][];kind?:string;modelled?:boolean;rect?:number[][]};
export type Manifest={radius:number;buildings:number;stats:Record<string,number>;landmarks:Building[];tiles:{key:string;x:number;z:number;count:number}[];roadSegments:number};
export type Environment={n:number;step:number;heights:number[];land:number[][][][];roads:{t:string;p:number[][];name?:string;width?:number;nodeSnapTolerance?:number;oneWay?:boolean}[]};
export const palette=[0xd2ccc0,0xb9c4c5,0xc8c6bd,0xaebec6,0xd4d7d2,0xb3b4ac];
export function terrainHeight(e:Environment,x:number,z:number){const half=(e.n-1)*e.step/2,u=T.MathUtils.clamp((x+half)/e.step,0,e.n-1.001),v=T.MathUtils.clamp((z+half)/e.step,0,e.n-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,n=e.n,h=e.heights,h00=Math.max(2,h[j*n+i]),h01=Math.max(2,h[j*n+i+1]),h10=Math.max(2,h[(j+1)*n+i]),h11=Math.max(2,h[(j+1)*n+i+1]);return a+b<=1?h00*(1-a-b)+h01*a+h10*b:h11*(a+b-1)+h10*(1-a)+h01*(1-b);}
export function makeShape(rings:number[][][]){
const clean=(r:number[][])=>r.filter((p,i)=>!i||Math.hypot(p[0]-r[i-1][0],p[1]-r[i-1][1])>.0001).map(p=>new T.Vector2(p[0],-p[1]));
const s=new T.Shape(clean(rings[0]));for(const hole of rings.slice(1)){const points=clean(hole);if(points.length>=3&&Math.abs(T.ShapeUtils.area(points))>.001)s.holes.push(new T.Path(points));}return s;}
export function footprintGeometry(b:Building){return b.r.map(r=>{const g=new T.ExtrudeGeometry(makeShape(r),{depth:Math.max(.5,b.h),bevelEnabled:false,steps:1,curveSegments:1});g.rotateX(-Math.PI/2);g.translate(0,b.b,0);return g;});}
export function buildingsMesh(rows:Building[],materials:T.Material[],decorate?:(b:Building,geometry:T.BufferGeometry,polygonIndex:number)=>T.BufferGeometry){
 const group=new T.Group(),buckets:{geometry:T.BufferGeometry;id:number}[][]=materials.map(()=>[]);
 for(const b of rows){if(b.modelled)continue;footprintGeometry(b).forEach((source,index)=>{const geometry=decorate?decorate(b,source,index):source;if(geometry!==source)source.dispose();buckets[Math.abs(b.id)%materials.length].push({geometry,id:b.id});});}
 buckets.forEach((list,i)=>{if(!list.length)return;let offset=0;const ranges=list.map(({geometry,id})=>{const count=geometry.getAttribute('position').count;geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(count).fill(id),1));const range={id,start:offset,count};offset+=count;return range;});const g=mergeGeometries(list.map(x=>x.geometry),false)!;list.forEach(x=>x.geometry.dispose());g.computeBoundingSphere();const mesh=new T.Mesh(g,materials[i]);mesh.name='Simplified_official_footprints';mesh.userData.buildingRanges=ranges;group.add(mesh);});return group;
}
export type TerrainSurface={p:Float32Array;edge:Float32Array};
export function makeTerrain(e:Environment,surface:TerrainSurface,grass?:T.Texture){
const group=new T.Group(),g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(surface.p,3));const colors=[];
for(let i=1;i<surface.p.length;i+=3){const h=surface.p[i],c=new T.Color(h>65?0x799475:h>25?0x91a782:0xa1b58d);colors.push(c.r,c.g,c.b);}
const uv=new Float32Array(surface.p.length/3*2);for(let i=0,j=0;i<surface.p.length;i+=3){uv[j++]=surface.p[i]/3;uv[j++]=surface.p[i+2]/3;}g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();const mesh=new T.Mesh(g,new T.MeshStandardMaterial({name:'City_ground_grass',map:grass??null,bumpMap:grass??null,bumpScale:.016,vertexColors:true,roughness:1,side:T.DoubleSide}));mesh.userData.groundGrass=true;mesh.name='Terrain_clipped_to_vector_coastline';group.add(mesh);
const sea=new T.Mesh(new T.PlaneGeometry(20000,20000),new T.MeshStandardMaterial({color:0x377f94,roughness:.3,metalness:.3}));sea.rotation.x=-Math.PI/2;sea.position.y=0;sea.name='Victoria_Harbour';group.add(sea);
const edge=new T.BufferGeometry();edge.setAttribute('position',new T.BufferAttribute(surface.edge,3));edge.computeVertexNormals();const wall=new T.Mesh(edge,new T.MeshStandardMaterial({color:0x889594,roughness:.9,side:T.DoubleSide}));wall.name='Vector_coast_vertical_edge';group.add(wall);return group;}
export type RoadSurfaces={layers:{name:string;color:number;file:string;p:Float32Array}[];junctions:number;roadArea:number;sidewalkArea:number};
export function makeRoads(e:Environment,surfaces?:RoadSurfaces,textures?:{paving:T.Texture;asphalt:T.Texture}){
 const group=new T.Group();group.name='Continuous_road_surfaces';if(!surfaces)return group;
 const layers=new Map<string,{name:string;color:number;p:Float32Array[]}>();
 for(const layer of surfaces.layers){const key=layer.name+'/'+layer.color;let bin=layers.get(key);if(!bin){bin={name:layer.name,color:layer.color,p:[]};layers.set(key,bin);}bin.p.push(layer.p);}
 for(const layer of layers.values()){
  const map=layer.name==='sidewalk'?textures?.paving:layer.name==='asphalt'?textures?.asphalt:undefined;let material:T.MeshStandardMaterial|undefined;
  for(const p of partitionSurfaceTriangles(layer.p)){
   const mesh=surfaceMesh(p,'Road_'+layer.name,map,map?0xffffff:layer.color,layer.name==='asphalt'?4:1.2);
   if(material){(mesh.material as T.Material).dispose();mesh.material=material;}else material=mesh.material;
   group.add(mesh);
  }
 }
 return group;
}
export function landmarkModel(b:Building){const group=new T.Group();group.name=b.en;const metal=new T.MeshStandardMaterial({color:0xc2d0d5,metalness:.7,roughness:.3}),glass=new T.MeshStandardMaterial({name:'Architectural_Glass',color:0x598293,metalness:.6,roughness:.28});
function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material=glass){const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y+h/2,z);group.add(q);return q;}
function beam(a:T.Vector3,b:T.Vector3,r:number){const m=new T.Mesh(new T.CylinderGeometry(r,r,a.distanceTo(b),6),metal);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.clone().sub(a).normalize());group.add(m);}
function photoModel(model:T.Group,yaw?:number){
 model.position.set(b.x,b.b,b.z);if(yaw!==undefined)model.rotation.y=yaw;
 model.userData.sourceBuildingId=b.id;
 model.traverse(o=>{if(!(o instanceof T.Mesh))return;for(const m of (Array.isArray(o.material)?o.material:[o.material]))if(/glass/i.test(m.name)){m.userData.preserveOptics=true;m.userData.photoGlazing=true;}});
 return model;
}
if(PHOTO_BUILDINGS[b.id])return photoModel(buildPhotoBuilding(b));
if(b.kind==='pla')return photoModel(buildPlaTower(b));
if(b.kind==='pla-base')return photoModel(buildPlaPodium(b));
if(b.kind==='lippo-base')return photoModel(buildLippoPodium(),-.67);
if(['admiralty-one','admiralty-two','united','pacific-one','conrad','admiralty-base','united-base','pacific-base','conrad-base'].includes(b.kind||''))return photoModel(buildAdmiraltyNeighbour(b));
if(b.kind==='old-boc')return photoModel(buildOldBOC(),OLD_BOC.yaw);
if(b.kind==='court')return photoModel(buildCourt(),COURT.yaw);
if(b.kind==='cenotaph')return photoModel(buildCenotaph(),CENOTAPH.yaw);
if(b.kind==='fareast')return photoModel(buildFarEastFinance(),FAR_EAST_FINANCE.yaw);
if(b.kind==='bankamerica')return photoModel(buildBankOfAmerica(),ADMIRALTY_TOWERS.bankAmerica.yaw);
// Keep the saved place key while replacing the historical placeholder on its original site.
if(b.kind==='hutchison')return photoModel(buildCKC2(),CKC2.yaw);
// The Club builder already contains its site yaw.
if(b.kind==='hongkongclub')return photoModel(buildHongKongClub(b.h));
if(b.kind==='henderson'){const model=buildHenderson();model.position.set(b.x,b.b,b.z);model.rotation.y=HENDERSON.yaw;return model;}
if(b.kind==='fairmont'){const model=buildFairmont();model.position.set(b.x,b.b,b.z);return model;}
if(b.kind?.startsWith('lippo-'))return photoModel(buildLippo(b.h,b.b),-.67);
if(b.kind==='ifc'){const model=buildIFC(defaults);model.position.set(b.x,5.8,b.z);return model;}
if(b.kind==='oneifc'){const model=buildIFC({...defaults,height:b.h,width:45,depth:45,floors:39});model.position.set(b.x,b.b,b.z);return model;}
const rect=b.rect||[[0,0],[45,0],[45,45],[0,45]];const w=Math.hypot(rect[1][0]-rect[0][0],rect[1][1]-rect[0][1]),d=Math.hypot(rect[2][0]-rect[1][0],rect[2][1]-rect[1][1]);
if(b.kind==='boc'){const model=buildBOC();model.position.set(b.x,b.b,b.z);model.rotation.y=bocSiteYaw(rect);return model;}
else if(b.kind==='wheel'){const model=buildObservationWheel();model.position.set(b.x,b.b,b.z);model.rotation.y=-33*Math.PI/180;model.userData.orientation='Harbour-facing observation wheel';return model;}
else if(b.kind==='ckc'){const model=buildCKC();model.position.set(b.x,b.b,b.z);model.rotation.y=-Math.atan2(rect[1][1]-rect[0][1],rect[1][0]-rect[0][0]);return model;}
else if(b.kind==='hsbc'){const model=buildHSBC();model.position.set(b.x,b.b,b.z);model.rotation.y=-Math.atan2(rect[1][1]-rect[0][1],rect[1][0]-rect[0][0])+Math.PI/2;return model;}
else if(b.kind==='hkcec'){const model=buildHKCEC();const angle=Math.atan2(rect[0][0]-rect[1][0],rect[0][1]-rect[1][1]);model.rotation.y=angle;model.position.set(b.x-60*Math.sin(angle),b.b,b.z-60*Math.cos(angle));return model;}
else if(b.kind==='icc'){
const sections=[[0,1],[b.h*.82,1],[b.h*.93,.96],[b.h*.985,.90],[b.h,.90]];const positions:number[]=[];
function ring(y:number,s:number){const x=w*.5*s,z=d*.5*s,c=Math.min(w,d)*.065;return [[-x+c,y,-z],[x-c,y,-z],[x,y,-z+c],[x,y,z-c],[x-c,y,z],[-x+c,y,z],[-x,y,z-c],[-x,y,-z+c]];}
for(let j=0;j<sections.length-1;j++){const a=ring(...sections[j] as [number,number]),b=ring(...sections[j+1] as [number,number]);for(let i=0;i<8;i++){const k=(i+1)%8;positions.push(...a[i],...b[i],...a[k],...a[k],...b[i],...b[k]);}}
const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.computeVertexNormals();group.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:0xabc9d5,metalness:.65,roughness:.3,side:T.DoubleSide})));
box(w*.85,1,d*.85,0,b.h,0,metal);for(const z of [-d*.5,d*.5])for(let x=-w*.4;x<=w*.4;x+=3.2)box(.32,b.h*.92,.3,x,0,z,metal);
for(const x of [-w*.5,w*.5])for(let z=-d*.4;z<=d*.4;z+=3.2)box(.3,b.h*.92,.32,x,0,z,metal);
for(let y=5;y<b.h*.92;y+=4)box(w+.06,.13,d+.06,0,y,0,metal);
}
else if(b.kind==='plaza'){const model=buildCentralPlaza();model.position.set(b.x,b.b,b.z);model.rotation.y=Math.atan2(rect[1][0]-rect[0][0],rect[1][1]-rect[0][1]);return model;}
else box(w,b.h,d,0,0,0);
if(!['hkcec','icc','plaza'].includes(b.kind||''))for(let y=7;y<b.h;y+=4){const q=box(w+.2,.25,d+.2,0,y,0,metal);q.name='Facade_band_approximate';}
group.position.set(b.x,b.b,b.z);if(b.kind!=='hkcec')group.rotation.y=-Math.atan2(rect[1][1]-rect[0][1],rect[1][0]-rect[0][0]);group.userData={sourceBuildingId:b.id,detail:'Reference-guided landmark approximation'};return group;}


