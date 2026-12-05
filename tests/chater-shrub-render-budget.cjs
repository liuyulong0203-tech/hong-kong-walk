const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createChaterGarden}=require('../app/chater-garden.ts'),{terrainHeight}=require('../app/city-model.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json'));
const garden=createChaterGarden((x,z)=>terrainHeight(environment,x,z)),plants=garden.root.userData.hedgePlants;
const nearCores=[],farCores=[],leaves=[];garden.root.traverse(o=>{if(o.name==='Chater_clipped_hedges')nearCores.push(o);else if(o.name==='Chater_clipped_hedges_distant')farCores.push(o);else if(o.name.startsWith('Chater_shrub_leaf_geometry_LOD_'))leaves.push(o);});
const triangles=o=>(o.geometry.index?.count??o.geometry.attributes.position.count)/3,count=list=>list.reduce((n,o)=>n+o.count,0),submitted=()=>[...nearCores,...farCores,...leaves].reduce((n,o)=>n+triangles(o)*o.count,0);
const original=nearCores.map(o=>({geometry:o.geometry,count:o.count,matrices:o.instanceMatrix.array.slice()})),leafGeometry=leaves.map(o=>o.geometry);
assert(plants>1600);assert.equal(count(nearCores),plants);
const oldCoreTriangles=triangles(nearCores[0]),oldFarLeaves=triangles(leaves.find(o=>o.name.endsWith('_2'))),beforeOverview=plants*(oldCoreTriangles+oldFarLeaves);
const camera=new T.PerspectiveCamera(48,16/9,.3,22000);camera.position.set(-469,676,1260);camera.lookAt(205,100,390);camera.updateMatrixWorld();garden.update(1,camera);
assert.equal(count(nearCores),0);assert.equal(count(farCores),plants,'aerial LOD preserves every shrub placement');assert.equal(count(leaves),0);
const afterOverview=submitted();assert(afterOverview<beforeOverview*.1,'real opening view must remove at least 90% of shrub triangles');
// Street view retains the existing detailed core and full leaf geometry nearby.
camera.position.set(170,8,530);camera.updateMatrixWorld();garden.update(2,camera);
assert(count(nearCores)>0);assert(count(leaves.filter(o=>o.name.endsWith('_0')))>0);assert.equal(count(nearCores)+count(farCores),plants);
const streetTriangles=submitted();
// A zoomed inspection must restore the original buffers exactly, not rebuild
// approximations or permanently discard leaves after an aerial camera move.
camera.fov=5;camera.position.set(206,10,535);camera.updateProjectionMatrix();camera.updateMatrixWorld();garden.update(3,camera);
nearCores.forEach((o,i)=>{assert.equal(o.geometry,original[i].geometry);assert.equal(o.count,original[i].count);assert.deepEqual(o.instanceMatrix.array,original[i].matrices);});
leaves.forEach((o,i)=>assert.equal(o.geometry,leafGeometry[i]));assert.equal(count(farCores),0);assert.equal(count(leaves.filter(o=>o.name.endsWith('_0'))),plants);
// Architectural orthographic views keep their established middle leaf detail.
const ortho=new T.OrthographicCamera(-100,100,100,-100,.1,2000);ortho.position.copy(camera.position);ortho.updateMatrixWorld();garden.update(4,ortho);
assert.equal(count(nearCores),plants);assert.equal(count(farCores),0);assert.equal(count(leaves.filter(o=>o.name.endsWith('_1'))),plants);
console.log(JSON.stringify({status:'passed',plants,beforeOverviewTriangles:beforeOverview,afterOverviewTriangles:afterOverview,reduction:1-afterOverview/beforeOverview,streetTriangles,scenarios:['real terrain and garden placements','all distant plants retained','street detail retained','zoom restores original geometry and transforms','architectural orthographic detail']}));
