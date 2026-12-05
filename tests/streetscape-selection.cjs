const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createStreetPointIndex}=require('../app/streetscape-index.ts'),{createStreetscape}=require('../app/streetscape.ts');
const camera=new T.PerspectiveCamera(55,1.6,.3,20000),frustum=new T.Frustum(),projection=new T.Matrix4();
function face(position,angle=0){camera.position.copy(position);camera.lookAt(position.x+Math.cos(angle)*100,position.y,position.z+Math.sin(angle)*100);camera.updateMatrixWorld(true);frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
// Compare conservative indexed candidates against direct checks, including cell
// edges, tall terrain, negative coordinates and every heading around the camera.
const rows=[];for(let x=-24;x<=24;x++)for(let z=-24;z<=24;z++)rows.push([x*73,z%7*12,z*71,0,1]);
rows.push([160,0,0,0,1],[-160,0,0,0,1],[0,0,160,0,1],[0,320,0,0,1]);
const index=createStreetPointIndex(rows),sphere=new T.Sphere();let conservativeChecks=0;
for(const position of [new T.Vector3(0,0,0),new T.Vector3(159.9,40,-160.1)])for(const far of [110,270,450,1800])for(let k=0;k<8;k++){
 face(position,k*Math.PI/4);const candidates=new Set(index.query(position,far,frustum,20).flat());
 rows.forEach((p,i)=>{const distance=Math.hypot(p[0]-position.x,p[1]-position.y,p[2]-position.z);if(distance>=far)return;sphere.center.set(p[0],p[1]+10,p[2]);sphere.radius=10+55+distance*.4;if(distance<=320||frustum.intersectsSphere(sphere)){assert(candidates.has(i),'grid rejected a point accepted by the exact instance test');conservativeChecks++;}});
}
const source=JSON.parse(fs.readFileSync(root+'/public/city/streetscape.json','utf8')),actual=createStreetPointIndex(source.trees),location=new T.Vector3(300,8,600);face(location,Math.PI);
const nearbyCandidates=actual.query(location,110,frustum,20).flat().length,distantCandidates=actual.query(location,1800,frustum,20).flat().length;
assert(nearbyCandidates<source.trees.length*.05,'nearby queries must avoid scanning all city trees');assert(distantCandidates<source.trees.length*.5,'street-level far LOD must reject distant blocks');

// Exercise the real streetscape with enough instances to require more than one
// row-budget slice. Old LODs must remain present until all replacements are ready.
const tracked=[[109,0,0,0,1],[269,0,0,0,1]],prefetched=[500,0,Math.sqrt(3)*500,0,1],trees=[...tracked.map(p=>p.slice()),prefetched];
for(let x=0;x<80;x++)for(let z=0;z<70;z++)trees.push([500+x*18,0,-630+z*18,0,1]);
const data={trees,shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:trees.length,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
let now=1000;const savedNow=Object.getOwnPropertyDescriptor(performance,'now');Object.defineProperty(performance,'now',{value:()=>now,configurable:true});
try{
 const street=createStreetscape(data,[]),position=new T.Vector3(0,0,0),matrix=new T.Matrix4(),point=new T.Vector3();
 function representation(row){const found=[];const seen=new Set();for(const mesh of street.root.children){if(!mesh.isInstancedMesh||!mesh.visible||!(/^(Fine_leaf_trees|Broadleaf_trees|Distant_tree_canopies)/).test(mesh.name)||seen.has(mesh.name))continue;seen.add(mesh.name);for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix);if(point.distanceTo(new T.Vector3(row[0],row[1],row[2]))<.01){found.push(mesh.name);break;}}}return found;}
 face(position);street.update(position,true,camera,true);
 assert(representation(tracked[0])[0].startsWith('Fine_'));assert(representation(tracked[1])[0].startsWith('Broadleaf_'));
 assert.equal(representation(prefetched).length,1,'tree outside the current view must already be prefetched for the next turn');
 const start=street.stats().selection,versions=street.root.children.filter(o=>o.isInstancedMesh).map(o=>o.instanceMatrix.version);
 now+=200;position.x=-3;face(position,.06);street.update(position,false,camera,true);
 assert(street.stats().selection.pending,'normal movement/rotation must prepare over several frames');assert.equal(street.stats().selection.forcedCycles,start.forcedCycles,'ordinary turn must not force a whole scan');
 assert.deepEqual(street.root.children.filter(o=>o.isInstancedMesh).map(o=>o.instanceMatrix.version),versions,'partial selections must not upload/hide one LOD before another');
 let slices=1,maxUpdateRows=street.stats().selection.lastUpdateRows;
 while(street.stats().selection.pending&&slices<30){now+=17;face(position,.06+slices*.006);street.update(position,false,camera,true);const s=street.stats().selection;assert(s.lastUpdateRows<=2048,'ordinary update exceeded the candidate budget');maxUpdateRows=Math.max(maxUpdateRows,s.lastUpdateRows);for(const row of tracked)assert.equal(representation(row).length,1,'LOD boundary produced missing or duplicate tree');slices++;}
 assert(slices<30,'continuous turns must not restart and starve the pending selection');assert.equal(street.stats().selection.forcedCycles,start.forcedCycles);
 assert(representation(tracked[0])[0].startsWith('Broadleaf_'));assert(representation(tracked[1])[0].startsWith('Distant_'));assert.equal(maxUpdateRows,2048,'large far batch should exercise the row budget');
 const beforeTurn=street.stats().selection;now+=17;face(position,.5);street.update(position,false,camera,true);assert(street.stats().selection.pending);assert.equal(street.stats().selection.forcedCycles,beforeTurn.forcedCycles,'rotation alone should remain incremental');assert.equal(representation(prefetched).length,1,'prefetched tree must be visible immediately during the incremental turn');
 face(position,Math.PI);street.update(position,false,camera,true);assert(!street.stats().selection.pending,'a sudden reverse view must bypass the ordinary-turn budget');
 position.set(6000,0,0);face(position);street.update(position,false,camera,true);assert(!street.stats().selection.pending,'teleport must finish immediately even while a cycle was pending');assert(street.stats().selection.forcedCycles>beforeTurn.forcedCycles);assert.equal(representation(tracked[0]).length,0);
 position.set(0,0,0);face(position);street.update(position,true,camera,true);assert.equal(representation(tracked[0]).length,1,'explicit force must restore visible trees in the same update');
 camera.fov=90;camera.updateProjectionMatrix();street.update(position,false,camera,true);assert(!street.stats().selection.pending,'zoom must not wait for the ordinary update budget');
 street.update(position,false,camera,true,true);assert.equal(representation(tracked[0]).length,0);street.update(position,false,camera,true,false);assert.equal(representation(tracked[0]).length,1,'returning from illustration restores instances');
 street.setExporting(true);for(const row of tracked)assert(representation(row)[0].startsWith('Fine_'),'export keeps full detail');street.setExporting(false);assert.equal(representation(tracked[0]).length,1);
 const cleanupRows=source.trees.filter(p=>p[0]>120&&p[0]<230&&p[2]>600&&p[2]<650).slice(0,12),cleanupData={...data,trees:cleanupRows.slice()},cleanupStreet=createStreetscape(cleanupData,[]);cleanupStreet.setExporting(true);
 for(const row of cleanupData.trees){const meshes=cleanupStreet.root.children.filter(o=>o.isInstancedMesh&&o.name==='Fine_leaf_trees_'+cleanupRows.indexOf(row)%3);assert(meshes.length);for(const mesh of meshes){let found=false;for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,matrix);point.setFromMatrixPosition(matrix);if(Math.hypot(point.x-row[0],point.z-row[2])<.0001){found=true;break;}}assert(found,'surviving photo-cleanup trees retain their original variant and transform');}}
 console.log(JSON.stringify({status:'passed',conservativeChecks,sourceTrees:source.trees.length,nearbyCandidates,distantCandidates,incrementalSlices:slices,maxUpdateRows,cleanupSurvivors:cleanupData.trees.length,scenarios:['conservative spatial grid','rotating/moving snapshot','atomic 110/270m LOD transitions','row budget','sudden reverse view','teleport during pending work','force','zoom','illustration restore','export restore','photo-cleanup survivors']}));
}finally{if(savedNow)Object.defineProperty(performance,'now',savedNow);else delete performance.now;}
