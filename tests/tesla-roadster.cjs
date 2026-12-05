const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
(async()=>{
 const T=await import(pathToFileURL(root+'/node_modules/three/build/three.module.js').href);
 const {GLTFLoader}=await import(pathToFileURL(root+'/node_modules/three/examples/jsm/loaders/GLTFLoader.js').href);
 require.extensions['.ts']=(m,f)=>{const old=m.require.bind(m);m.require=id=>id==='three'?T:old(id);m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);};
 const report=JSON.parse(fs.readFileSync(root+'/public/vehicles/tesla-roadster.json'));
 assert.equal(report.sourceTriangles,310174);assert(report.levels[0].triangles<71000);assert(report.levels[1].triangles<19000);
 assert.equal(report.levels[0].parts.reduce((s,p)=>s+p.sourceTriangles,0),report.sourceTriangles,'all source triangles assigned exactly once');
 const load=GLTFLoader.prototype.loadAsync,assets=new Map(),textures=[];
 for(const file of ['tesla-roadster','tesla-roadster-far']){
  const loader=new GLTFLoader();loader.register(parser=>{parser.loadTexture=async()=>{const t=new T.Texture();t.name='original-image';textures.push(t);return t;};return {name:'HEADLESS_IMAGE'};});
  const b=fs.readFileSync(root+'/public/vehicles/'+file+'.glb');assets.set('/vehicles/'+file+'.glb',await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),''));
 }
 GLTFLoader.prototype.loadAsync=async url=>{assert(assets.has(url));return assets.get(url);};
 try{
  const {loadTeslaRoadsterLODs}=require('../app/tesla-roadster.ts'),models=await loadTeslaRoadsterLODs(),finishes=new Set(),geometry=[];
  for(const [level,model] of Object.entries(models)){
   model.updateMatrixWorld(true);const box=new T.Box3().setFromObject(model),size=box.getSize(new T.Vector3());
   assert(Math.abs(size.z-4.7)<.04);assert(Math.abs(size.x-2.134)<.04);assert(Math.abs(size.y-1.154)<.04);assert(Math.abs(box.min.y)<.015);
   assert.equal(model.userData.forward,'+Z');let triangles=0;
   model.traverse(o=>{if(o.isMesh){assert(!o.material.map||o.geometry.attributes.uv);triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;finishes.add(o.material);}});
   geometry.push({level,triangles,bounds:size.toArray()});
   for(const key of ['lf','rf','lr','rr']){
    const pivot=model.getObjectByName('wheel-'+key);assert(pivot?.children.length);assert(pivot.userData.radius>.3&&pivot.userData.radius<.4);
    assert.equal(Math.sign(pivot.position.z),key.endsWith('f')?1:-1);assert.equal(Math.sign(pivot.position.x),key.startsWith('l')?-1:1);
   }
  }
  assert.equal(finishes.size,6,'LODs share all six finishes');
  const {createVehicleNightLights}=require('../app/vehicle-night-lights.ts'),lights=createVehicleNightLights(),layout=lights.register(models.near);
  assert.equal(layout.front.length,2);assert.equal(layout.rear.length,2);assert(layout.front.every(p=>p.z>1.8));assert(layout.rear.every(p=>p.z<-2));
  for(const rear of [false,true])for(const p of rear?layout.rear:layout.front){
   const direction=rear?-1:1,ray=new T.Raycaster(new T.Vector3(p.x,p.y,direction*4),new T.Vector3(0,0,-direction)),hit=ray.intersectObject(models.near,true)[0];
   assert(hit);assert.equal(hit.object.material.name,rear?'vehicle-taillamp':'vehicle-headlamp','lens visible outside shell');
  }
  lights.update(1);assert.equal(lights.stats().extraLights,0);lights.dispose();
  if(process.argv.includes('--preview')){
   const at=process.argv.indexOf('--preview'),meshes=[];for(const key of ['lf','rf','lr','rr'])models.near.getObjectByName('wheel-'+key).rotation.x=.6;models.near.updateMatrixWorld(true);
   models.near.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.clone().applyMatrix4(o.matrixWorld);meshes.push({p:Array.from(g.attributes.position.array),n:Array.from(g.attributes.normal.array),uv:g.attributes.uv?Array.from(g.attributes.uv.array):null,i:g.index?Array.from(g.index.array):null,color:o.material.color.clone().convertLinearToSRGB().toArray(),map:!!o.material.map});g.dispose();});
   fs.writeFileSync(process.argv[at+1],JSON.stringify(meshes));for(const key of ['lf','rf','lr','rr'])models.near.getObjectByName('wheel-'+key).rotation.x=0;models.near.updateMatrixWorld(true);
  }
  const {createCityLife}=require('../app/city-life.ts'),data={roads:[{p:[[80,0,-160],[80,0,160]],loop:false,trafficTarget:8}],walks:[],trams:[],tracks:[]};
  const before=createCityLife(data,[]),life=createCityLife(data,[],undefined,[],undefined,undefined,undefined,models),car=life.teslaRoadsterVehicle();
  assert(car);assert.equal(life.debugSnapshot().length,before.debugSnapshot().length,'replacement keeps traffic count');assert.equal(car.wheelbase,2.8294);
  const draws=()=>life.root.children.filter(m=>m.isInstancedMesh&&m.name.startsWith('tesla_roadster')&&m.visible&&m.count);
  car.dormant=true;assert.equal(life.teslaRoadsterVehicle(),car,'summon can find dormant singleton');
  const p=new T.Vector3(90,0,0);assert(life.parkVehicle(car.id,p,.3));assert.equal(car.dormant,false);assert.equal(car.speed,0);assert.equal(car.journey,undefined);
  life.update(0,p.clone().add(new T.Vector3(0,1,5)));assert(draws().length>0);assert(draws().every(m=>!m.name.includes('_far')));
  life.update(0,p.clone().add(new T.Vector3(0,1,30)));assert(draws().length>0);assert(draws().every(m=>m.name.includes('_far')));
  life.update(0,p.clone().add(new T.Vector3(0,1,51)));assert.equal(draws().length,0,'strict 50m cutoff');
  assert.equal(life.takeVehicle(car.id),car);car.s=1;car.steer=.2;life.update(0,p.clone().add(new T.Vector3(100,10,0)));assert(draws().length>0);assert(draws().every(m=>!m.name.includes('_far')),'controlled car holds near LOD');
  const front=draws().find(m=>m.name==='tesla_roadster_wheel-lf'),rear=front;assert(front&&rear);
  const frontMatrix=new T.Matrix4(),rearMatrix=new T.Matrix4();front.getMatrixAt(0,frontMatrix);rear.getMatrixAt(2,rearMatrix);assert(Math.abs(frontMatrix.elements[0]-rearMatrix.elements[0])>.02,'front axle steers independently');
  for(let i=0;i<3;i++){assert(life.parkVehicle(car.id,p.clone().add(new T.Vector3(i*2,0,0)),.3));assert.equal(life.teslaRoadsterVehicle().id,car.id);}
  assert.equal(life.debugSnapshot().filter(a=>a.kind==='teslaroadster').length,1,'repeat summon never duplicates');
  life.releaseVehicle();life.update(.05,p);assert(car.position.distanceTo(p.clone().add(new T.Vector3(4,0,0)))<.001,'summoned car stays parked');
  assert(draws().every(m=>m.count<=m.instanceMatrix.count));assert(life.storeTeslaRoadster());assert.equal(draws().length,0,'emergency storage hides only the singleton immediately');assert.equal(life.teslaRoadsterVehicle(),car);assert(car.dormant);assert.equal(life.takeVehicle(car.id),null);assert(life.parkVehicle(car.id,p,.3));assert.equal(life.takeVehicle(car.id),car,'stored singleton can be summoned again');life.releaseVehicle();life.disposeNightLights();before.disposeNightLights();
  console.log(JSON.stringify({status:'passed',geometry,sharedMaterials:finishes.size,textureCount:1,sourceTriangles:report.sourceTriangles,wheelbase:car.wheelbase,singleton:car.id}));
 }finally{GLTFLoader.prototype.loadAsync=load;}
})().catch(e=>{console.error(e);process.exit(1);});
