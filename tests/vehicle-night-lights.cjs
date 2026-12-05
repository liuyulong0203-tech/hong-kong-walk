const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{buildVehicle}=require('../app/vehicle-models.ts'),{createLuxuryCar}=require('../app/luxury-cars.ts'),{createVehicleNightLights}=require('../app/vehicle-night-lights.ts');
const lighting=createVehicleNightLights(8),models=['sedan','taxi','suv','bus','tram'].map(k=>buildVehicle(k));
models.push(...['ferrari','porsche','lamborghini'].map(k=>createLuxuryCar(k)));
const layouts=models.map(m=>lighting.register(m));
for(let i=0;i<layouts.length;i++){
 const l=layouts[i];assert.equal(l.front.length,2,models[i].name+' front lenses');assert.equal(l.rear.length,models[i].name==='luxury-porsche'?1:2,models[i].name+' rear lenses');
 assert(l.front.every(p=>p.z>0&&p.y>0));assert(l.rear.every(p=>p.z<0&&p.y>0));
}
// Raycast the actual opaque car shell, not just lamp coordinates. A glowing
// material inside the rolled body is still invisible in WebGL. Sample a small
// grid across each main lens so both headlamps and rear haunches stay exposed.
let unobstructedLensSamples=0;
for(let i=0;i<3;i++){
 const model=models[i],layout=layouts[i];model.updateMatrixWorld(true);
 for(const side of ['front','rear'])for(const p of layout[side]){
  const direction=side==='front'?1:-1,expected=side==='front'?'vehicle-headlamp':'vehicle-taillamp';
  for(const dx of [-.10,0,.10])for(const dy of [-.015,0,.015]){
   const ray=new T.Raycaster(new T.Vector3(p.x+dx,p.y+dy,direction*20),new T.Vector3(0,0,-direction));
   const nearest=ray.intersectObject(model,true)[0];
   assert(nearest,model.name+' '+side+' lens must be present');
   assert.equal(nearest.object.material.name,expected,model.name+' '+side+' lamp face is hidden behind '+nearest.object.material.name);
   assert(direction*(p.z-nearest.point.z)>=-.001,model.name+' glow should sit outside its real lens');
   unobstructedLensSamples++;
  }
 }
}
assert(layouts[2].front.every(p=>p.y>.8),'SUV glow must follow upper main lamps, not average them with lower fog lamps');
const sourceMat=[];models[0].traverse(o=>{if(o.isMesh&&o.material.name==='vehicle-headlamp')sourceMat.push(o.material);});
const key=sourceMat[0].customProgramCacheKey(),version=sourceMat[0].version;
lighting.update(0);lighting.begin();lighting.add(new T.Matrix4(),layouts[0],4.7,1.9,10,new T.Vector3(),0,0);lighting.end();
assert.equal(lighting.root.visible,false);assert.equal(lighting.stats().drawCalls,0);
lighting.update(.5);const dusk=sourceMat[0].emissiveIntensity;lighting.update(1);assert(sourceMat[0].emissiveIntensity>dusk);
assert.equal(sourceMat[0].customProgramCacheKey(),key);assert.equal(sourceMat[0].version,version,'clock must not trigger shader compilation');
models.forEach(m=>m.traverse=()=>{throw Error('render-time scene traversal');});
const p=new T.Vector3(10,3,20),q=new T.Quaternion().setFromEuler(new T.Euler(.03,Math.PI/2,0,'YXZ')),body=new T.Matrix4().compose(p,q,new T.Vector3(1,1,1));
lighting.begin();for(let i=0;i<20;i++)lighting.add(body,layouts[i%layouts.length],4.7,1.9,10,p,Math.PI/2,.03);lighting.end();
assert.equal(lighting.stats().vehicles,8);assert.equal(lighting.stats().halos,layouts.reduce((n,l)=>n+l.front.length+l.rear.length,0));assert.equal(lighting.stats().drawCalls,2);assert.equal(lighting.stats().extraLights,0);
const halo=lighting.root.getObjectByName('Vehicle_head_and_tail_glows'),beam=lighting.root.getObjectByName('Vehicle_headlight_road_pools'),m=new T.Matrix4(),actual=new T.Vector3();
halo.getMatrixAt(0,m);actual.setFromMatrixPosition(m);assert(actual.distanceTo(layouts[0].front[0].clone().applyMatrix4(body))<1e-5,'head glow follows vehicle transform');
beam.getMatrixAt(0,m);actual.setFromMatrixPosition(m);assert(actual.x>p.x+2,'pool points forward when car turns east');assert(beam.material.depthTest&&!beam.material.depthWrite,'pool must be occluded by scenery');
assert(halo.instanceColor.getX(0)>halo.instanceColor.getX(2)||halo.instanceColor.getZ(0)>halo.instanceColor.getZ(2),'rear lamps use red, front lamps cool white');
lighting.begin();lighting.add(body,layouts[0],4.7,1.9,181,p,0,0);lighting.end();assert.equal(lighting.stats().drawCalls,0);
lighting.update(NaN);assert.equal(lighting.stats().factor,0);
lighting.dispose();lighting.dispose();assert.equal(sourceMat[0].emissiveIntensity,.35,'restore original cached material on teardown');
// Exercise the actual traffic/LOD instance loop, not a test-only stand-in.
const {createCityLife}=require('../app/city-life.ts');
const life=createCityLife({roads:[{name:'lamp-test',trafficTarget:2,p:[[1000,5,1000],[1120,5,1000]],loop:false}],walks:[],trams:[],tracks:[]},[]);
life.setNightFactor(1);life.update(0,new T.Vector3(1040,7,1008));
assert(life.nightLightStats().vehicles>0,'real traffic update submits nearby light instances');
assert(life.nightLightStats().halos>0);assert.equal(life.nightLightStats().drawCalls,2);
life.setNightFactor(0);life.update(0,new T.Vector3(1040,7,1008));assert.equal(life.nightLightStats().drawCalls,0);
life.setNightFactor(1);life.setExporting(true);assert.equal(life.nightLightStats().drawCalls,0,'transient glows are excluded from model export');
life.setExporting(false);assert.equal(life.nightLightStats().drawCalls,2);life.disposeNightLights();
console.log(JSON.stringify({status:'passed',vehicleTypes:models.length,capacity:8,dayDraws:0,nightDraws:2,lightObjects:0,unobstructedLensSamples,checks:['actual lens positions','main lens body occlusion','SUV main versus fog lamps','clock fade','no recompilation or traversal','instance capacity','heading and road pitch','front/rear colours','distance cull','dispose']})); 
