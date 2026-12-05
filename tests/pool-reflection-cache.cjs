// Historical test name retained for local verification scripts. Pools no longer
// capture a reflection: exercise the real water installation and render hooks.
const fs=require('fs'),path=require('path'),assert=require('assert');
const project=path.resolve(__dirname,'..'),ts=require(project+'/node_modules/typescript'),T=require(project+'/node_modules/three');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createPoolReflection}=require(project+'/app/pool-reflection.ts');
const scene=new T.Scene(),city=new T.Group(),sun=new T.DirectionalLight(0xffeedd,2),ambient=new T.HemisphereLight(0xffffff,0x557788,1.5);
scene.add(city,sun,sun.target,ambient);city.position.set(5,2,6);city.rotation.y=.32;sun.position.set(40,60,30);
const pond=new T.Mesh(new T.PlaneGeometry(15,10),new T.MeshBasicMaterial());pond.name='Test_pool';pond.position.set(8,3,-4);pond.rotation.x=-Math.PI/2;city.add(pond);
const parent=new T.Group();parent.position.set(15,0,-18);parent.rotation.y=.7;city.add(parent);
const extra=new T.Mesh(new T.PlaneGeometry(5,8).toNonIndexed(),new T.MeshBasicMaterial());extra.geometry.deleteAttribute('normal');extra.name='Extra_pool';extra.position.y=3;extra.rotation.x=-Math.PI/2;parent.add(extra);
const building=new T.Group();building.userData.cityBuilding=true;building.position.set(15,0,0);const wall=new T.Mesh(new T.BoxGeometry(10,20,10),new T.MeshStandardMaterial());building.add(wall);city.add(building);
let buildingDisposals=0,buildingClones=0;wall.geometry.addEventListener('dispose',()=>buildingDisposals++);wall.material.addEventListener('dispose',()=>buildingDisposals++);
building.clone=wall.clone=()=>{buildingClones++;throw new Error('Water must not clone city buildings');};scene.updateMatrixWorld(true);
function vertices(mesh){const result=[],p=mesh.geometry.getAttribute('position'),index=mesh.geometry.index;for(let i=0;i<(index?.count??p.count);i++){const v=new T.Vector3().fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(mesh.matrixWorld);result.push(v);}return result;}
const originalVertices=[...vertices(pond),...vertices(extra)],matrix=pond.matrixWorld.clone(),oldGeometry=pond.geometry,oldMaterials=[pond.material,extra.material];let oldGeometryDisposals=0,oldMaterialDisposals=0;
oldGeometry.addEventListener('dispose',()=>oldGeometryDisposals++);for(const m of oldMaterials)m.addEventListener('dispose',()=>oldMaterialDisposals++);
const water=createPoolReflection(scene,city,'Test_pool',['Extra_pool','Extra_pool','Test_pool','Missing_pool']),material=pond.material;
assert.strictEqual(city.getObjectByName('Test_pool'),pond);assert.equal(pond.visible,true);assert(pond.matrixWorld.equals(matrix));assert(material.isShaderMaterial);assert.equal(material.transparent,true);assert.equal(material.depthWrite,false);assert.equal(city.getObjectByName('Extra_pool'),undefined);assert.equal(oldGeometryDisposals,1);assert.equal(oldMaterialDisposals,2);
const mergedVertices=vertices(pond);assert.equal(mergedVertices.length,originalVertices.length);for(let i=0;i<mergedVertices.length;i++)assert(mergedVertices[i].distanceTo(originalVertices[i])<1e-5,'merged basin must retain its original world-space outline');
assert.equal(buildingClones,0);assert.deepEqual(city.children,[pond,parent,building]);assert.equal(pond.getRenderTarget,undefined);assert.equal(Object.values(material.uniforms).filter(u=>u.value?.isTexture).length,1);assert.equal(material.uniforms.waterRipples.value.isDataTexture,true);
for(const name of['tDiffuse','textureMatrix','reflectionTexel','reflectionHeightRange'])assert.equal(material.uniforms[name],undefined);
assert(!/samplerCube|texture2DProj|textureLod/.test(material.fragmentShader));assert(material.fragmentShader.includes('waterTime'));assert(material.fragmentShader.includes('waterSunIntensity'));
let camera=new T.PerspectiveCamera(50,1.3,.3,2000);camera.position.set(35,25,50);camera.lookAt(13,5,2);camera.updateMatrixWorld(true);
let now=100,rendererCalls=0;const renderer=new Proxy({},{get(){rendererCalls++;throw new Error('Water callback must not request an extra render or target');}}),nativePerformance=globalThis.performance;globalThis.performance={now:()=>now};
function draw(){scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);pond.onBeforeRender(renderer,scene,camera);assert.equal(material.uniforms.waterTime.value,now/1000);}
try{
 for(let i=0;i<1000;i++){
  now+=1000/60;camera.position.x+=.001;camera.rotation.y+=.00001;sun.position.x+=.01;sun.intensity=2+Math.sin(i*.01);sun.color.setRGB(.9,.8+i*.0001,.7);ambient.intensity=1.5+i*.0001;building.position.x+=.001;
  draw();assert.equal(material.uniforms.waterSunIntensity.value,sun.intensity);assert(material.uniforms.waterSunColor.value.equals(sun.color));assert.equal(material.uniforms.waterAmbient.value,ambient.intensity);assert(material.uniforms.waterSunDirection.value.distanceTo(sun.position.clone().sub(sun.target.position).normalize())<1e-12);
 }
 const ortho=new T.OrthographicCamera(-25,25,20,-20,.3,2000);ortho.position.copy(camera.position);ortho.quaternion.copy(camera.quaternion);camera=ortho;draw();assert.equal(material.uniforms.waterOrtho.value,1);assert(material.uniforms.waterViewDirection.value.distanceTo(camera.getWorldDirection(new T.Vector3()).negate())<1e-12);
 scene.remove(sun,ambient);draw();assert.equal(material.uniforms.waterSunIntensity.value,0);assert.equal(material.uniforms.waterAmbient.value,0);
 for(const quality of['low','medium','balanced','auto','high','ultra']){water.setQuality(quality);assert.strictEqual(pond.material,material);draw();}
 assert.equal(rendererCalls,0);assert.equal(buildingClones,0);assert.deepEqual(water.stats(),{captures:0,cacheHits:0,resolution:0,waterUpdates:1008});
 const missing=createPoolReflection(scene,city,'Missing_pool');missing.setQuality('low');missing.dispose();assert.deepEqual(missing.stats(),{captures:0,cacheHits:0,resolution:0,waterUpdates:0});
 let rippleDisposals=0,materialDisposals=0,geometryDisposals=0;material.uniforms.waterRipples.value.addEventListener('dispose',()=>rippleDisposals++);material.addEventListener('dispose',()=>materialDisposals++);pond.geometry.addEventListener('dispose',()=>geometryDisposals++);
 water.dispose();water.dispose();assert.equal(rippleDisposals,1);assert.equal(materialDisposals,1);assert.equal(geometryDisposals,1);assert.equal(buildingDisposals,0);assert.strictEqual(city.getObjectById(wall.id),wall);assert.equal(pond.parent,null);
 console.log(JSON.stringify({frames:1008,extraRendererCalls:rendererCalls,buildingClones,reflectionTargets:0,animatedWaterPreserved:true,worldSpaceBasinVerticesVerified:mergedVertices.length,perspectiveAndOrthographic:true,disposalOwnedAndIdempotent:true,stats:water.stats()}));
}finally{globalThis.performance=nativePerformance;water.dispose();wall.geometry.dispose();wall.material.dispose();}
