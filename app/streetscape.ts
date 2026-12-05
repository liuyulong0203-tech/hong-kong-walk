import * as T from 'three';
import {partitionSurfaceTriangles} from './spatial-surfaces';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeStreetTree,makeLightStreetTree,makeDistantStreetTree,makeShrub,makeBusStop,makeWirePole} from './street-assets';
import {createChaterTrianglePlanting,removeMarkedTriangleTrees} from './chater-triangle-planting';
import {removePhotoMarkedTrees} from './configure-photo-cleanup';
import {createStreetPointIndex} from './streetscape-index';
export type StreetPoint=[number,number,number,number,number,...(number|string)[]];
export type StreetscapeData={trees:StreetPoint[];shrubs:StreetPoint[];stops:StreetPoint[];grates:StreetPoint[];poles:StreetPoint[];grassFiles:string[];grassArea:number;streetTreeCount:number;crossings:{p:number[][];kind:string}[];crossingBases:number[][];beacons:StreetPoint[];wireSpans:number[][][];};
export function surfaceMesh(p:Float32Array,name:string,map?:T.Texture,color=0xffffff,scale=1.2){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));const uv=new Float32Array(p.length/3*2);for(let i=0;i<p.length/3;i++){uv[i*2]=p[i*3]/scale;uv[i*2+1]=p[i*3+2]/scale;}g.setAttribute('uv',new T.BufferAttribute(uv,2));g.computeVertexNormals();g.computeBoundingSphere();const m=new T.MeshStandardMaterial({color,map:map||null,bumpMap:map||null,bumpScale:.006,roughness:.94,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});const mesh=new T.Mesh(g,m);mesh.name=name;return mesh;
}
type Batch={rows:StreetPoint[];meshes:T.InstancedMesh[];near:number;far:number;transforms:Float32Array;selected:number[];radius:number;center:T.Vector3;centers:Float32Array;index:ReturnType<typeof createStreetPointIndex>;modelRadius:number};
export function createStreetscape(data:StreetscapeData,grass:Float32Array[],grassTexture?:T.Texture,asphaltTexture?:T.Texture,ground?:(x:number,z:number)=>number){
 const root=new T.Group();root.name='Hong_Kong_streetscape';const batches:Batch[]=[],matrix=new T.Matrix4(),q=new T.Quaternion(),pos=new T.Vector3(),scale=new T.Vector3(),axis=new T.Vector3(0,1,0),indexes=new Map<StreetPoint[],ReturnType<typeof createStreetPointIndex>>();let exporting=false,last=0;const view=new T.Vector3();
 // Preserve every surviving tree's old appearance when marked rows leave.
 const treeVariants=new Map(data.trees.map((p,i)=>[p,i%3])),removedTrees=removeMarkedTriangleTrees(data),photoTreeCleanup=removePhotoMarkedTrees(data),markedPlanting=createChaterTrianglePlanting(ground);root.add(markedPlanting.root);
 // A real tree-pit identifies roadside planting. Do not simplify park interior
 // trees or the separate botanical models around Chater Garden and Henderson.
 const treeKey=(p:StreetPoint)=>Math.round(p[0]*100)+'/'+Math.round(p[2]*100),pitKeys=new Set(data.grates.map(treeKey));
 const roadTrees=data.trees.filter(p=>pitKeys.has(treeKey(p))),parkTrees=data.trees.filter(p=>!pitKeys.has(treeKey(p)));
 function batch(name:string,model:T.Group,rows:StreetPoint[],near=0,far=900){
  if(!rows.length)return;model.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();model.traverse(o=>{if(o instanceof T.Mesh&&!Array.isArray(o.material)){const g=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);const list=bins.get(o.material)||[];list.push(g);bins.set(o.material,list);}});
  const transforms=new Float32Array(rows.length*16);
  rows.forEach((p,i)=>{pos.set(p[0],p[1],p[2]);q.setFromAxisAngle(axis,p[3]);scale.setScalar(p[4]);matrix.compose(pos,q,scale).toArray(transforms,i*16);});
  const meshes:T.InstancedMesh[]=[];for(const [material,list]of bins){const g=mergeGeometries(list,false)!;list.forEach(a=>a.dispose());const mesh=new T.InstancedMesh(g,material,rows.length);mesh.name=name;mesh.castShadow=near===0&&name.startsWith('Fine_');mesh.receiveShadow=near===0&&name.startsWith('Fine_');mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);meshes.push(mesh);}const bounds=new T.Box3().setFromObject(model),sphere=bounds.getBoundingSphere(new T.Sphere()),centers=new Float32Array(rows.length*3);let modelRadius=0;
  rows.forEach((p,i)=>{pos.copy(sphere.center).applyMatrix4(matrix.fromArray(transforms,i*16)).toArray(centers,i*3);modelRadius=Math.max(modelRadius,(sphere.radius+sphere.center.length())*Math.abs(p[4]));});
  let index=indexes.get(rows);if(!index){index=createStreetPointIndex(rows);indexes.set(rows,index);}batches.push({rows,meshes,near,far,transforms,selected:[],radius:sphere.radius,center:sphere.center,centers,index,modelRadius});
 }
 for(let v=0;v<3;v++){
  const rows=parkTrees.filter(p=>treeVariants.get(p)===v);
  // Rounded clusters retain the crown silhouette without thousands of individual leaf quads.
  batch('Fine_leaf_trees_'+v,makeStreetTree(v),rows,0,110);
  batch('Broadleaf_trees_'+v,makeStreetTree(v,true),rows,110,270);
 }
 // One shared roadside model per LOD avoids multiplying batches by the three
 // old crown variants. All original placements, yaw and scale remain unchanged.
 batch('Fine_leaf_trees_roadside',makeLightStreetTree(),roadTrees,0,110);
 batch('Broadleaf_trees_roadside',makeLightStreetTree(true),roadTrees,110,270);

 batch('Distant_tree_canopies',makeDistantStreetTree(),data.trees,270,10000);
 batch('Low_green_shrubs',makeShrub(),data.shrubs,0,850);batch('Reference_bus_stop_signs',makeBusStop(),data.stops.filter(p=>Math.hypot(p[0]-296.583,p[2]-657.277)>1),0,1000);
 const grate=new T.Group(),iron=new T.MeshStandardMaterial({color:0x4c5550,metalness:.65,roughness:.8}),soil=new T.MeshStandardMaterial({color:0x5c5141,roughness:1});
 const inset=new T.Mesh(new T.BoxGeometry(.92,.025,.92),soil);inset.position.y=.012;grate.add(inset);for(let i=0;i<9;i++){const m=new T.Mesh(new T.BoxGeometry(.045,.034,.94),iron);m.position.set(-.4+i*.1,.025,0);grate.add(m);}batch('Tree_pit_grilles',grate,data.grates,0,250);
 const pole=makeWirePole();pole.scale.set(2.1/2.63,5.64/6.43,1);batch('Tram_electric_wire_supports',pole,data.poles,0,2300);
 if(data.wireSpans?.length){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data.wireSpans.flat(2),3));const wires=new T.LineSegments(g,new T.LineBasicMaterial({color:0x3d4947}));wires.name='Pole_to_tram_contact_wire';root.add(wires);}
 let grassMaterial:T.MeshStandardMaterial|undefined;for(const p of partitionSurfaceTriangles(grass)){const mesh=surfaceMesh(p,'Reference_green_ground',grassTexture,grassTexture?0xffffff:0x4c713b,3);if(grassMaterial){(mesh.material as T.Material).dispose();mesh.material=grassMaterial;}else grassMaterial=mesh.material;root.add(mesh);}
 // Official crossing points; extents and oblique direction inferred from the modeled road.
 if(data.crossingBases?.length)root.add(surfaceMesh(new Float32Array(data.crossingBases.flat()),'Crossing_underlay',asphaltTexture,asphaltTexture?0xffffff:0x3f4649,4));
 const beacon=new T.Group();for(let i=0;i<6;i++){const mesh=new T.Mesh(new T.CylinderGeometry(.055,.055,.38,8),new T.MeshStandardMaterial({color:i%2?0xe4e5d9:0x343c3c,roughness:.6}));mesh.position.y=.19+i*.38;beacon.add(mesh);}const globe=new T.Mesh(new T.SphereGeometry(.16,12,8),new T.MeshStandardMaterial({color:0xffbf33,emissive:0xffae00,emissiveIntensity:.25,roughness:.5}));globe.position.y=2.45;beacon.add(globe);batch('Zebra_crossing_beacons',beacon,data.beacons||[],0,1400);
 const buffers:{[key:string]:number[]}={zebra:[],signal:[]};for(const c of data.crossings)buffers[c.kind==='zebra'?'zebra':'signal'].push(...c.p.flat());
 for(const [kind,p]of Object.entries(buffers))if(p.length)root.add(surfaceMesh(new Float32Array(p),'Pedestrian_crossing_'+kind,undefined,kind==='zebra'?0xf4f0df:0xf0c13f));
 // Small contact shadows under crowns, exported with the scene.
 const shadows=new T.Group(),shadowMaterial=new T.MeshBasicMaterial({color:0x203526,transparent:true,opacity:.16,depthWrite:false});const shade=new T.Mesh(new T.CircleGeometry(1.5,16),shadowMaterial);shade.rotation.x=-Math.PI/2;shade.position.y=.014;shadows.add(shade);batch('Tree_contact_shadows',shadows,data.trees,0,450);
 let cursor=0,pending=false,cellCursor=0,rowCursor=0;const selectionView=new T.Vector3(Infinity,Infinity,Infinity),selectionDirection=new T.Vector3(),direction=new T.Vector3(),frustum=new T.Frustum(),projection=new T.Matrix4(),selectionProjection=new T.Matrix4(),sphere=new T.Sphere();let viewCamera:T.Camera|undefined,candidates:readonly number[][]|null=null;
 const staged:number[][]=[],selectionStats={cycles:0,forcedCycles:0,candidateRows:0,testedRows:0,lastUpdateRows:0};
 let drivingView=false,illustrationView=false;
 function update(camera:T.Vector3,force=false,renderCamera?:T.Camera,driving=false,illustration=false){if(driving!==drivingView||illustration!==illustrationView){drivingView=driving;illustrationView=illustration;force=true;}view.copy(camera);if(renderCamera)viewCamera=renderCamera;const t=performance.now();
  if(viewCamera){viewCamera.updateMatrixWorld();viewCamera.getWorldDirection(direction);}
  const alignment=selectionDirection.dot(direction),turned=!!viewCamera&&alignment<.999,viewJump=!!viewCamera&&alignment<.5,projectionChanged=!!viewCamera&&(Math.abs(selectionProjection.elements[0]/viewCamera.projectionMatrix.elements[0]-1)>.01||Math.abs(selectionProjection.elements[5]/viewCamera.projectionMatrix.elements[5]-1)>.01);
  // Teleports/large view jumps/zoom must be correct immediately. Ordinary turns keep
  // working on one immutable snapshot instead of restarting a whole-city scan.
  if(viewJump||projectionChanged||selectionView.distanceToSquared(camera)>2500)force=true;
  selectionStats.lastUpdateRows=0;
  if(force||!pending){
   if(!force&&!turned&&(t-last<180||selectionView.distanceToSquared(camera)<4))return;
   cursor=0;last=t;selectionView.copy(camera);selectionDirection.copy(direction);
   candidates=null;cellCursor=rowCursor=0;staged.length=0;pending=true;selectionStats.candidateRows=selectionStats.testedRows=0;if(force)selectionStats.forcedCycles++;
   if(viewCamera){selectionProjection.copy(viewCamera.projectionMatrix);frustum.setFromProjectionMatrix(projection.multiplyMatrices(viewCamera.projectionMatrix,viewCamera.matrixWorldInverse),viewCamera.coordinateSystem,viewCamera.reversedDepth);}
  }
  // Budget both batches and candidate rows: one large distant-tree batch cannot
  // consume the whole frame. Keep the previous complete selection until commit.
  const end=force?batches.length:Math.min(batches.length,cursor+Math.ceil(batches.length/6)),budget=force?Infinity:2048;
  for(;cursor<end;cursor++){const b=batches[cursor],selected:number[]=[],name=b.meshes[0].name,far=driving?Math.min(b.far,name.startsWith('Distant_')?1800:name==='Low_green_shrubs'?300:name==='Tram_electric_wire_supports'?800:name==='Reference_bus_stop_signs'?500:b.far):b.far;
   if(!candidates){staged[cursor]=selected;candidates=illustration&&/^(Fine_leaf_trees|Broadleaf_trees|Distant_tree_canopies)/.test(name)||exporting&&b.near>0?[]:b.index.query(selectionView,illustration||exporting?Infinity:far,viewCamera&&!exporting?frustum:undefined,b.modelRadius);cellCursor=rowCursor=0;for(const cell of candidates)selectionStats.candidateRows+=cell.length;}
   for(;cellCursor<candidates.length;cellCursor++,rowCursor=0)for(;rowCursor<candidates[cellCursor].length;rowCursor++){
    if(selectionStats.lastUpdateRows>=budget)return;
    const i=candidates[cellCursor][rowCursor],p=b.rows[i],distance=(p[0]-selectionView.x)**2+(p[1]-selectionView.y)**2+(p[2]-selectionView.z)**2;selectionStats.lastUpdateRows++;selectionStats.testedRows++;
    if(!illustration&&(exporting?b.near>0:distance<b.near*b.near||distance>=far*far))continue;
    // Nearby foliage stays resident. The wider distant margin covers ordinary
    // mouse turns while the next selection is prepared over several frames.
    if(!exporting&&viewCamera&&distance>320*320){sphere.center.fromArray(b.centers,i*3);sphere.radius=b.radius*Math.abs(p[4])+55+Math.sqrt(distance)*.4;if(!frustum.intersectsSphere(sphere))continue;}
    staged[cursor].push(i);}
   candidates=null;
  }
  if(cursor!==batches.length)return;
  // Atomic LOD commit: a tree changes fine/coarse/distant representations in the
  // same render, including when it crosses the 110 m or 270 m boundary.
  for(let i=0;i<batches.length;i++){const b=batches[i],selected=staged[i];selected.sort((a,b)=>a-b);
   if(selected.length===b.selected.length&&selected.every((id,i)=>id===b.selected[i]))continue;
   b.selected=selected;for(const m of b.meshes){m.count=selected.length;m.visible=m.count>0;if(!m.count)continue;
    const array=m.instanceMatrix.array as Float32Array;selected.forEach((id,i)=>array.set(b.transforms.subarray(id*16,id*16+16),i*16));
    m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;}
  }
  cursor=0;pending=false;selectionStats.cycles++;
 }
 update(new T.Vector3(2800,1700,-3200),true);
 return{root,update,canWalk:markedPlanting.canWalk,setExporting(value:boolean){exporting=value;update(view,true);},stats(){
  let treeDraws=0,treeTriangles=0;for(const b of batches)if(/^(Fine_leaf_trees|Broadleaf_trees|Distant_tree_canopies)/.test(b.meshes[0].name))for(const m of b.meshes)if(m.visible&&m.count){treeDraws++;treeTriangles+=m.count*(m.geometry.index?.count??m.geometry.getAttribute('position').count)/3;}
  return{trees:data.trees.length+markedPlanting.placements.length,treeRendering:{roadsideTrees:roadTrees.length,parkTrees:parkTrees.length,roadsideNearTriangles:384,roadsideMiddleTriangles:88,distantTriangles:14,visibleDrawCalls:treeDraws,visibleTriangles:treeTriangles},markedTreeChanges:{removed:removedTrees,added:markedPlanting.placements},galleryTreeCleanup:photoTreeCleanup,shrubs:data.shrubs.length,busStops:data.stops.length,poles:data.poles.length,crossings:data.crossings.length,grassSquareMeters:data.grassArea,selection:{...selectionStats,pending}};}};
}
