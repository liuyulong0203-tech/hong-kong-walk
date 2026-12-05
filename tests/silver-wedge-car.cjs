const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createSilverWedgeCar}=require('../app/silver-wedge-car.ts');
const optimized=createSilverWedgeCar(),editable=createSilverWedgeCar({optimized:false}),lowered=createSilverWedgeCar({spoiler:false});
function stats(model){let triangles=0,meshes=0;model.traverse(o=>{if(o.isMesh){meshes++;const p=o.geometry.getAttribute('position');triangles+=(o.geometry.index?.count??p.count)/3;for(let i=0;i<p.array.length;i++)assert(Number.isFinite(p.array[i]),o.name+' invalid vertex');}});return{triangles,meshes};}
const high=stats(optimized),edit=stats(editable),box=new T.Box3().setFromObject(optimized,true),size=box.getSize(new T.Vector3());
assert(high.triangles<20000,JSON.stringify(high));assert(high.meshes<=45,JSON.stringify(high));assert.equal(high.triangles,edit.triangles);assert(edit.meshes>high.meshes);
assert(size.z>=4.7&&size.z<4.9);assert(size.x>=1.98&&size.x<2.1);assert(size.y>1.2&&size.y<1.35);assert(Math.abs(box.min.y)<.002);
const wheels=optimized.children.filter(o=>o.name.startsWith('wheel-'));assert.equal(wheels.length,4);for(const w of wheels){assert.equal(w.userData.rotationAxis,'X');assert(w.userData.radius>.35&&w.userData.radius<.38);assert.equal(w.parent,optimized);}
assert.deepEqual(wheels.map(w=>w.name).sort(),['wheel-lf','wheel-lr','wheel-rf','wheel-rr']);
const body=editable.getObjectByName('silver-wedge-body');body.updateMatrixWorld(true);
// The wheel voids are physically open: the centre of either axle cannot hit a painted side panel.
for(const z of [-1.45,1.45])for(const side of [-1,1]){const ray=new T.Raycaster(new T.Vector3(side*3,.365,z),new T.Vector3(-side,0,0),0,2.2);const hits=ray.intersectObject(body,true);assert(!hits.some(h=>h.object.material.name==='silver-wedge-brushed-silver'),'wheel opening covered');}
const {createVehicleNightLights}=require('../app/vehicle-night-lights.ts'),lights=createVehicleNightLights(2),layout=lights.register(optimized);assert(layout.front.length>0);assert(layout.rear.length>0);assert(layout.front.every(p=>p.z>1.9));assert(layout.rear.every(p=>p.z<0));lights.dispose();
const lowWing=new T.Box3().setFromObject(lowered.getObjectByName('active-rear-wing'));assert(lowWing.max.y<1.1);
// The optional hero replaces one ordinary car, without changing any pedestrian or bus.
const {createCityLife}=require('../app/city-life.ts'),hero=()=>{const g=new T.Group();g.add(new T.Mesh(new T.BoxGeometry(1,1,2),new T.MeshStandardMaterial()));return g;};
const data={roads:[{p:[[80,0,-160],[80,0,160]],loop:false,trafficTarget:8,busSafe:true}],walks:[{p:[[95,0,-160],[95,0,160]],loop:false}],trams:[],tracks:[]};
const fleet=(wedge)=>{const p1=hero();return createCityLife(data,[],undefined,[],hero(),{near:p1,drive:p1,far:p1},wedge);};
const baseline=fleet(),life=fleet(createSilverWedgeCar()),before=baseline.debugSnapshot(),after=life.debugSnapshot();
assert.equal(after.length,before.length);assert.equal(after.filter(a=>a.kind==='silverwedge').length,1);
for(const k of ['bus','harbourgt','mclaren','person'])assert.deepEqual(after.filter(a=>a.kind===k),before.filter(a=>a.kind===k),k+' changed');
const car=life.drivableVehicles().find(a=>a.kind==='silverwedge');assert(car);assert.equal(car.batch.capacity,1);assert.equal(car.speed,0);assert(after.find(a=>a.id===car.id).parked);assert.equal(life.nearestVehicle({...car.position,radius:.45}).id,car.id);
const draws=()=>life.root.children.filter(o=>o.isInstancedMesh&&o.visible&&o.count>0&&o.name.startsWith('silver_wedge'));
life.update(0,car.position.clone());const nearDraws=draws().length;assert(nearDraws>0&&nearDraws<=33);
life.update(0,car.position.clone().add(new T.Vector3(150,0,0)));const farDraws=draws().length;assert(farDraws>0&&farDraws<nearDraws);assert(draws().every(o=>o.name.startsWith('silver_wedge_distant')));
life.update(0,car.position.clone().add(new T.Vector3(250,0,0)));assert.equal(draws().length,0);
assert.equal(life.takeVehicle(car.id),car);car.steer=.32;car.s=0;life.update(0,car.position.clone().add(new T.Vector3(250,0,0)));assert.equal(draws().length,nearDraws,'driven car must retain articulated near geometry');
const front=car.batch.parts.find(p=>p.name==='wheel-lf'),rear=car.batch.parts.find(p=>p.name==='wheel-lr'),actual=new T.Matrix4(),expected=new T.Matrix4();
for(const [part,steering]of[[front,.32],[rear,0]]){part.meshes[0].getMatrixAt(part.slot,actual);expected.copy(car.roofMatrix).multiply(part.bind).multiply(new T.Matrix4().makeRotationY(steering));assert(actual.elements.every((n,i)=>Math.abs(n-expected.elements[i])<1e-4),part.name+' steering pivot');}
life.releaseVehicle();assert.equal(car.speed,0);baseline.disposeNightLights();life.disposeNightLights();
const result={status:'passed',optimized:high,editable:edit,size:size.toArray(),wheelGroups:4,lights:{front:layout.front.length,rear:layout.rear.length},integration:{actors:after.length,nearDraws,farDraws,parked:true,drivable:true},checks:['finite geometry','20k triangle budget','45 draw budget','metre dimensions','four independent rolling wheels','real arch holes','night lamp registration','lowered wing option','single parked replacement preserves buses and pedestrians','near/far/cull budgets','front steering and rear fixed axle']};
console.log(JSON.stringify(result,null,2));
if(process.argv.includes('--export')){
  global.FileReader=class{readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend?.({target:this});});}readAsDataURL(blob){blob.arrayBuffer().then(b=>{this.result='data:'+blob.type+';base64,'+Buffer.from(b).toString('base64');this.onloadend?.({target:this});});}};
  const out=require('node:path').join(require('node:os').tmpdir(),'hong-kong-silver-wedge');fs.mkdirSync(out,{recursive:true});
  import('three/addons/exporters/GLTFExporter.js').then(async({GLTFExporter})=>{
    for(const [name,model]of[['silver-wedge-car-game.glb',optimized],['silver-wedge-car-editable.glb',editable]]){const binary=await new GLTFExporter().parseAsync(model,{binary:true,onlyVisible:true});fs.writeFileSync(path.join(out,name),Buffer.from(binary));}
    fs.writeFileSync(path.join(out,'model-checks.json'),JSON.stringify(result,null,2));console.log('GLB exported to '+out);
  }).catch(e=>{console.error(e);process.exitCode=1;});
}
