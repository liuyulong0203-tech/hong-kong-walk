const fs=require('fs'),assert=require('assert'),path=require('path'),rootPath=path.resolve(__dirname,'..'),ts=require(rootPath+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),M=require('../app/court-mtr-entrance.ts'),root=M.buildCourtMtrEntrance(new T.Texture());root.updateMatrixWorld(true);
const meshes=[];root.traverse(o=>{if(o.isMesh)meshes.push(o);});const stone=meshes.filter(o=>o.material.name==='Court_MTR_granite_skirt_and_stairs'),glass=meshes.filter(o=>o.material.name==='Court_MTR_complete_green_glass_front'),ray=new T.Raycaster();
function cast(objects,u,y,v,du,dy,dv,far=30){const[x,z]=M.courtMtrWorld(u,v),[X,Z]=M.courtMtrWorld(u+du,v+dv);ray.set(new T.Vector3(x,M.COURT_MTR.base+y,z),new T.Vector3(X-x,dy,Z-z).normalize());ray.far=far;return ray.intersectObjects(objects,false)[0];}
let floorSamples=0,bodySamples=0,frontSamples=0;let previous=4.025;
// Walk continuously from the street through the right short side, down every
// step and back. The same body offsets are used by third-person.ts.
for(let u=-8.78;u<7.2;u+=.073){const[x,z]=M.courtMtrWorld(u,.25),floor=M.courtMtrHeight(x,z,previous);assert(floor!==undefined);assert(Math.abs(floor-previous)<.141);previous=floor;const hit=cast(stone,u,floor-4+.1,.25,0,-1,0,.2);assert(hit,JSON.stringify({missingFloor:u,floor}));assert(Math.abs(hit.point.y-floor)<2e-5);floorSamples++;for(const [dx,dz]of [[0,0],[.3,0],[-.3,0],[0,.3],[0,-.3]]){const q=M.courtMtrLocal(x+dx,z+dz);if(q.u< -8.86)assert.notEqual(M.courtMtrClear(x+dx,z+dz,floor+.85),false);else assert.equal(M.courtMtrClear(x+dx,z+dz,floor+.85),true,JSON.stringify({blockedEntry:u,dx,dz}));bodySamples++;}}
for(let u=-6.85;u<=6.85;u+=.29){assert(cast(glass,u,1.7,-3,0,0,1,2));const[x,z]=M.courtMtrWorld(u,-1.55);assert(M.courtMtrBlocked(x,z,5.7));frontSamples++;}
// The old screen-left front entry has closed; the right end has no glass/slab
// at torso height. It has an actual downward floor, not stairs buried in land.
assert(cast(glass,5.75,1.7,-3,0,0,1,2));assert(!cast(meshes,-9,1,.25,1,0,0,1.8));
assert(cast(meshes,8.8,1.7,.25,-1,0,0,1));assert(cast(meshes,0,1.7,3,0,0,-1,2));
// Closed tread/riser faces must be visible from the entrance and from above.
for(let i=0;i<8;i++){const u=M.COURT_MTR_STAIR.start+i*.34,top=.025-(i+1)*.14;assert(cast(stone,u+.17,top+.05,0,0,-1,0,.1));assert(cast(stone,u+.12,top+.07,0,-1,0,0,.2),JSON.stringify({missingRiser:i}));}
const worldPlane=[];for(const[u,v]of [[-20,-8],[20,-8],[20,8],[-20,-8],[20,8],[-20,8]]){const[x,z]=M.courtMtrWorld(u,v);worldPlane.push(x,3.85,z);}
const clipped=M.cutCourtMtrEntrance(new Float32Array(worldPlane)),terrainGeometry=new T.BufferGeometry();terrainGeometry.setAttribute('position',new T.BufferAttribute(clipped,3));const terrain=new T.Mesh(terrainGeometry,new T.MeshBasicMaterial({side:T.DoubleSide}));terrain.updateMatrixWorld(true);
for(let u=-7.9;u<7.9;u+=.4)for(const v of [-1.2,0,1.2])assert(!cast([terrain],u,1,v,0,-1,0,5));assert(cast([terrain],-9.3,1,0,0,-1,0,5));
// Real surveyed terrain and all landscaped/pavement layers are opened under
// the stairwell, while the adjacent asphalt stays outside its excavation.
const read=f=>JSON.parse(fs.readFileSync(rootPath+'/public/city/'+f)),floats=f=>{const b=fs.readFileSync(rootPath+'/public/city/'+f);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4);};
const roads=read('road-surfaces.json'),street=read('streetscape.json'),layers=[{name:'land',p:floats('terrain-surface.bin')},...street.grassFiles.map(f=>({name:'land',p:floats(f)})),...roads.layers.filter(l=>['sidewalk','curb'].includes(l.name)).map(l=>({name:'land',p:floats(l.file)}))].map(l=>({...l,p:M.cutCourtMtrEntrance(l.p)}));
const {createRenderedRoadSurface}=require('../app/road-surface.ts'),land=createRenderedRoadSurface(layers,25,['land']),asphalt=createRenderedRoadSurface(roads.layers.filter(l=>l.name==='asphalt').map(l=>({...l,p:floats(l.file)})));
let surveyedSamples=0;for(let u=-7.9;u<7.9;u+=.4)for(const v of [-1.2,0,1.2]){const[x,z]=M.courtMtrWorld(u,v);assert.equal(land.height(x,z,4),undefined,JSON.stringify({buriedFloor:u,v}));assert.equal(asphalt.height(x,z,4),undefined,JSON.stringify({roadIntrusion:u,v}));surveyedSamples++;}
// The retaining cheeks close the narrow strips between stair and facade.
for(const v of [-1.42,1.42])for(const u of [-5.5,0,6]){const[x,z]=M.courtMtrWorld(u,v),h=M.courtMtrHeight(x,z,4),hit=cast(stone,u,.2,v,0,-1,0,.3);assert(hit);assert(Math.abs(hit.point.y-h)<1e-5);}
// Smooth oval pier section and thin rounded roof: avoid reinstating box piers.
const pier=meshes.find(o=>o.material.name==='Court_MTR_satin_oval_piers'),p=pier.geometry.attributes.position,n=pier.geometry.attributes.normal;let curvedNormals=0;for(let i=0;i<p.count;i++)if(Math.abs(n.getX(i))>.15&&Math.abs(n.getZ(i))>.15)curvedNormals++;assert(curvedNormals>300);
assert.equal(meshes.length,7);console.log(JSON.stringify({courtMtrEntrance:'passed',floorSamples,bodySamples,frontSamples,surveyedSamples,curvedNormals,meshCount:meshes.length,lowestFloor:M.COURT_MTR.base+.025-8*.14}));
