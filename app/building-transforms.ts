import * as T from 'three';
import type {Building} from './city-model';

export type BuildingEdit={dx:number;dz:number;yaw:number};
export type BuildingEditChange={id:number;record:Building;edit:BuildingEdit;committed:boolean;meshes:T.Mesh[]};
type EditOptions={commit?:boolean;notify?:boolean};
type Range={id:number;start:number;count:number};
type Slice={mesh:T.Mesh;start:number;count:number;position:Float32Array;normal?:Float32Array;world:T.Matrix4;inverse:T.Matrix4};
type Snapshot={id:number;pivot:{x:number;z:number};records:{record:Building;source:Building}[];slices:Slice[];meshes:T.Mesh[]};
const EMPTY:BuildingEdit={dx:0,dz:0,yaw:0};
const STORAGE_KEY='hong-kong-central-building-layout-v1';

/** Edits the real shared geometry, so every camera and reflection copy sees one layout.
 * Call restore() once, after all building/detail meshes have finished loading.
 * A drag can use apply(id, edit, {commit:false}); pointer-up calls commit(id).
 */
export function createBuildingTransforms(city:T.Object3D,records:Building[],onChange:(change:BuildingEditChange)=>void=()=>{}){
 const landmarks=new Map(records.filter(b=>b.kind).map(b=>[b.kind!,b]));
 const snapshots=new Map<number,Snapshot>(),edits=new Map<number,BuildingEdit>(),committed=new Map<number,BuildingEdit>();
 let storageAvailable=true;
 function clean(value:unknown):BuildingEdit|null{
  if(!value||typeof value!=='object')return null;
  const v=value as BuildingEdit;
  if(![v.dx,v.dz,v.yaw].every(n=>typeof n==='number'&&Number.isFinite(n)))return null;
  return {dx:v.dx,dz:v.dz,yaw:((v.yaw%360)+540)%360-180};
 }
 function isZero(v:BuildingEdit){return Math.abs(v.dx)<1e-10&&Math.abs(v.dz)<1e-10&&Math.abs(v.yaw)<1e-10;}
 function get(id:number):BuildingEdit{return {...(edits.get(id)||EMPTY)};}
 function save(){
  if(typeof localStorage==='undefined')return false;
  try{if(committed.size)localStorage.setItem(STORAGE_KEY,JSON.stringify({version:1,edits:[...committed].map(([id,e])=>({id,...e}))}));else localStorage.removeItem(STORAGE_KEY);storageAvailable=true;return true;}
  catch{storageAvailable=false;return false;}
 }
 function capture(id:number):Snapshot|undefined{
  const existing=snapshots.get(id);if(existing)return existing;
  const matching=records.filter(b=>b.id===id);if(!matching.length)return;
  const first=matching[0],snapshot:Snapshot={id,pivot:{x:first.x,z:first.z},records:matching.map(record=>({record,source:JSON.parse(JSON.stringify(record)) as Building})),slices:[],meshes:[]};
  // Static scenery may have updateMatrixWorld replaced by a no-op. This method is
  // intentionally not needed: mesh.matrixWorld is the already baked world frame.
  city.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   const p=o.geometry.getAttribute('position');if(!p)return;
   const ranges:Range[]=o.userData.sourceBuildingId===id?[{id,start:0,count:p.count}]:((o.userData.buildingRanges as Range[]|undefined)||[]).filter(r=>r.id===id);
   if(!ranges.length)return;
   const n=o.geometry.getAttribute('normal');snapshot.meshes.push(o);
   for(const r of ranges){
    if(r.start<0||r.count<=0||r.start+r.count>p.count)continue;
    const position=new Float32Array(r.count*3),normal=n?new Float32Array(r.count*3):undefined;
    for(let i=0;i<r.count;i++){const j=r.start+i;position[i*3]=p.getX(j);position[i*3+1]=p.getY(j);position[i*3+2]=p.getZ(j);if(normal&&n){normal[i*3]=n.getX(j);normal[i*3+1]=n.getY(j);normal[i*3+2]=n.getZ(j);}}
    const world=o.matrixWorld.clone();snapshot.slices.push({mesh:o,start:r.start,count:r.count,position,normal,world,inverse:world.clone().invert()});
   }
  });
  if(!snapshot.slices.length)return;
  snapshots.set(id,snapshot);return snapshot;
 }
 function point(s:Snapshot,e:BuildingEdit,x:number,z:number,invert=false){
  const theta=e.yaw*Math.PI/180,c=Math.cos(theta),sn=Math.sin(theta);
  if(invert){const a=x-s.pivot.x-e.dx,b=z-s.pivot.z-e.dz;return{x:s.pivot.x+c*a-sn*b,z:s.pivot.z+sn*a+c*b};}
  const a=x-s.pivot.x,b=z-s.pivot.z;return{x:s.pivot.x+e.dx+c*a+sn*b,z:s.pivot.z+e.dz-sn*a+c*b};
 }
 function editRecord(s:Snapshot,e:BuildingEdit){
  for(const {record,source} of s.records){const p=point(s,e,source.x,source.z);record.x=p.x;record.z=p.z;
   record.r=source.r.map(polygon=>polygon.map(ring=>ring.map(([x,z,...tail])=>{const q=point(s,e,x,z);return[q.x,q.z,...tail];})));
   if(source.rect)record.rect=source.rect.map(([x,z,...tail])=>{const q=point(s,e,x,z);return[q.x,q.z,...tail];});
  }
 }
 function emit(s:Snapshot,e:BuildingEdit,isCommitted:boolean){onChange({id:s.id,record:s.records[0].record,edit:{...e},committed:isCommitted,meshes:s.meshes});}
 function apply(id:number,value:BuildingEdit,options:EditOptions={}){
  if(!Number.isSafeInteger(id))return false;
  const e=clean(value);if(!e)return false;
  const s=capture(id);if(!s)return false;
  const transform=new T.Matrix4().makeTranslation(s.pivot.x+e.dx,0,s.pivot.z+e.dz).multiply(new T.Matrix4().makeRotationY(e.yaw*Math.PI/180)).multiply(new T.Matrix4().makeTranslation(-s.pivot.x,0,-s.pivot.z));
  const v=new T.Vector3(),m=new T.Matrix4(),normalMatrix=new T.Matrix3();
  for(const slice of s.slices){
   const p=slice.mesh.geometry.getAttribute('position'),n=slice.mesh.geometry.getAttribute('normal');m.copy(slice.inverse).multiply(transform).multiply(slice.world);normalMatrix.getNormalMatrix(m);
   for(let i=0;i<slice.count;i++){v.fromArray(slice.position,i*3).applyMatrix4(m);p.setXYZ(slice.start+i,v.x,v.y,v.z);if(n&&slice.normal){v.fromArray(slice.normal,i*3).applyNormalMatrix(normalMatrix);n.setXYZ(slice.start+i,v.x,v.y,v.z);}}
   // Do not clear pre-existing update ranges: another edited building can share
   // this buffer and still be waiting for its GPU upload in the same frame.
   if(p instanceof T.BufferAttribute)p.addUpdateRange(slice.start*p.itemSize,slice.count*p.itemSize);p.needsUpdate=true;
   if(n&&slice.normal){if(n instanceof T.BufferAttribute)n.addUpdateRange(slice.start*n.itemSize,slice.count*n.itemSize);n.needsUpdate=true;}
  }
  for(const mesh of s.meshes){mesh.geometry.computeBoundingBox();mesh.geometry.computeBoundingSphere();}
  editRecord(s,e);if(isZero(e))edits.delete(id);else edits.set(id,e);
  const persist=options.commit!==false;if(persist){if(isZero(e))committed.delete(id);else committed.set(id,{...e});save();}
  if(options.notify!==false)emit(s,e,persist);return true;
 }
 function commit(id:number){const s=snapshots.get(id);if(!s)return false;const e=get(id);if(isZero(e))committed.delete(id);else committed.set(id,e);const saved=save();emit(s,e,true);return saved;}
 function kindPoint(kind:string,x:number,z:number,invert:boolean){const b=landmarks.get(kind),s=b&&snapshots.get(b.id);return s?point(s,get(s.id),x,z,invert):{x,z};}
 function reset(id?:number){if(id!==undefined)return apply(id,EMPTY);const ids=[...snapshots.keys()];for(const key of ids)apply(key,EMPTY,{commit:false});committed.clear();save();for(const key of ids)emit(snapshots.get(key)!,EMPTY,true);return true;}
 function restore(){
  // Reset an existing in-memory layout first, so repeated restores neither add
  // transforms nor retain IDs removed from storage. Original snapshots survive.
  let saved:unknown;try{saved=typeof localStorage==='undefined'?null:JSON.parse(localStorage.getItem(STORAGE_KEY)||'null');}catch{storageAvailable=false;return{restored:0,ignored:0};}
  for(const id of [...snapshots.keys()])apply(id,EMPTY,{commit:false});edits.clear();committed.clear();
  const data=saved as {version?:number;edits?:unknown[]}|null;if(!data||data.version!==1||!Array.isArray(data.edits))return{restored:0,ignored:0};
  let restored=0,ignored=0;
  for(const row of data.edits){const r=row as BuildingEdit&{id:number};if(!r||!Number.isSafeInteger(r.id)||!clean(r)||!apply(r.id,r,{commit:false})){ignored++;continue;}const e=get(r.id);if(!isZero(e))committed.set(r.id,e);restored++;}
  for(const id of committed.keys())emit(snapshots.get(id)!,get(id),true);
  return{restored,ignored};
 }
 /** Parametric model rebuilds need the original geometry again before capture.
  * Call reset(id), rebuild the model, then forget(id); a subsequent apply starts
  * a fresh snapshot. This avoids stale buffers and applying a transform twice.
  */
 function forget(id:number){if(!isZero(get(id)))return false;snapshots.delete(id);edits.delete(id);committed.delete(id);save();return true;}
 return{apply,get,commit,reset,restore,forget,inverse:(kind:string,x:number,z:number)=>kindPoint(kind,x,z,true),forward:(kind:string,x:number,z:number)=>kindPoint(kind,x,z,false),get storageAvailable(){return storageAvailable;},get editedIds(){return [...edits.keys()];}};
}
