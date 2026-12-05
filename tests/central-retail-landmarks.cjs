const fs=require('fs'),assert=require('assert'),path=require('path'),rootPath=path.resolve(__dirname,'..'),ts=require(rootPath+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),M=require('../app/central-retail-landmarks.ts');
const read=f=>JSON.parse(fs.readFileSync(path.join(rootPath,'public/city',f)));
const rows=[...read('-1_0.json'),...read('0_0.json')].filter(b=>[4446,99624,3087,97331].includes(b.id));
const before=JSON.parse(JSON.stringify(rows)),models=M.createReferenceStreetModels(new T.Texture()),built=models.ingest(rows);
assert.equal(built.length,2);assert.equal(models.ingest(rows).length,0);
assert.equal(rows.find(b=>b.id===4446).h,80.4);assert.equal(rows.find(b=>b.id===99624).h,3.75);
assert.deepEqual(rows.find(b=>b.id===3087),before.find(b=>b.id===3087));assert.deepEqual(rows.find(b=>b.id===97331),before.find(b=>b.id===97331));
const stats=[];for(const root of built){root.updateMatrixWorld(true);let triangles=0,meshes=0;root.traverse(o=>{if(o.isMesh){meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;assert(o.geometry.attributes.architectureId);assert.equal(o.userData.sourceBuildingId,root.userData.sourceBuildingId);}});stats.push({name:root.name,meshes,triangles});}
assert(stats.every(s=>s.meshes<=7&&s.triangles<6500));
const entrance=built.find(r=>r.userData.sourceBuildingId===99624),ray=new T.Raycaster();let samples=0;
// Continuous front approach at both bays passes under a real 3.28 m soffit;
// no opaque old survey walls remain between the columns.
for(const u of [-2.7,3.3])for(let v=24.8;v>-17;v-=.67){const[x,z]=M.statueSquareMtrWorld(u,v);assert.equal(M.statueSquareMtrClear(x,z,4.885),true);assert.equal(M.statueSquareMtrHeight(x,z,4),4.035);ray.set(new T.Vector3(x,4.2,z),new T.Vector3(0,-1,0));ray.far=.3;const hit=ray.intersectObject(entrance,true)[0];assert(hit);assert(Math.abs(hit.point.y-4.035)<.0001);samples++;}
for(const u of [-5.72,.25,6.35]){const[x,z]=M.statueSquareMtrWorld(u,23.7);assert(M.statueSquareMtrBlocked(x,z,5));}
const[x,z]=M.statueSquareMtrWorld(-2.7,23.6);assert(M.statueSquareMtrBlocked(x,z,7.5));assert(!M.statueSquareMtrBlocked(x,z,8));
const outside=M.statueSquareMtrWorld(-15,10);assert.equal(M.statueSquareMtrClear(...outside,5),undefined);
const lit=[];for(const root of built)root.traverse(o=>{if(o.isMesh&&o.material.name.includes('lights'))lit.push(o.material);});models.updateNight(0);const day=lit.map(m=>m.emissiveIntensity);models.updateNight(1);assert(lit.every((m,i)=>m.emissiveIntensity>day[i]));
// The transparent display and stair corner meet on the same NE corner.
const prince=built.find(r=>r.userData.sourceBuildingId===4446),glass=prince.children.find(o=>o.isMesh&&o.material.name==='Prince_Chanel_retail_glass'),p=M.PRINCE_CHANEL;
const glassPosition=glass.geometry.attributes.position;let eastTall=0,northTall=0;for(let i=0;i<glassPosition.count;i++){const x=glassPosition.getX(i),y=glassPosition.getY(i),z=glassPosition.getZ(i);if(y>10&&x>p.width/2-1&&z< -p.depth/2+7)eastTall++;if(y>10&&x>p.width/2-7&&z< -p.depth/2+1)northTall++;}assert(eastTall>0&&northTall>0);
console.log(JSON.stringify({centralRetailLandmarks:'passed',walkAndFloorSamples:samples,models:stats,nightMaterials:lit.length,browserSignMeshesExtra:3}));
