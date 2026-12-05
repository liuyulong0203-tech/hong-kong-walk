const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true},transformers:{before:[context=>source=>{
 const visit=node=>ts.isFunctionDeclaration(node)&&node.name?.text==='bridgeStructure'?ts.factory.updateFunctionDeclaration(node,node.modifiers,node.asteriskToken,node.name,node.typeParameters,node.parameters,node.type,ts.factory.createBlock([])):ts.visitEachChild(node,visit,context);
 return ts.visitNode(source,visit);
}]}}).outputText,f);
const T=require('three'),{createCentralDetail}=require('../app/central-detail.ts'),{terrainHeight}=require('../app/city-model.ts'),{createStreetLampLighting}=require('../app/street-lamp-lighting.ts');
const read=name=>JSON.parse(fs.readFileSync(root+'/public/city/'+name,'utf8'));
const manifest=read('manifest.json'),environment=read('environment.json'),street=read('streetscape.json'),activity=read('activity-paths.json'),source=read('central-detail.json');
// Use all real occupied footprints and walking paths. Only unrelated bridge
// generation is omitted by the AST transform: real bridge records still reach
// the fixture-clearance checks, and the merged lamp geometry remains real.
const detail=createCentralDetail(source,environment,street,activity);
detail.ingest(manifest.landmarks);
for(const tile of manifest.tiles)detail.ingest(read(tile.key+'.json'));
detail.finish();
assert.equal(detail.lampPlacements.length,detail.stats().lamps);
assert(detail.lampPlacements.length>143,'Central coverage must improve on the sparse itinerary-only fixtures');
const districtCoverage={};
for(const [name,x,z] of [['Henderson',180,620],['Bank of China',305,660],['Exchange Square',-140,280]]){
 const count=detail.lampPlacements.filter(p=>Math.hypot(p.x-x,p.z-z)<150).length;
 assert(count>=3,name+' must have lit street fixtures nearby instead of a 150 m unlit gap');districtCoverage[name]=count;
}
// The first 143 fixtures are preserved legacy furniture. New poles must avoid
// tree trunks and lower bridges at both their base and overhanging lamp head.
let overheadChecks=0;
for(const p of detail.lampPlacements.slice(143)){
 const x=p.x-Math.sin(p.yaw)*1.6,z=p.z-Math.cos(p.yaw)*1.6,y=p.groundY-.15;
 assert(!street.trees.some(t=>Math.hypot(x-t[0],z-t[2])<1.5999),'new lamp intersects a tree trunk');
 for(const [px,pz] of [[x,z],[p.x,p.z]])for(const bridge of source.bridges)for(let i=1;i<bridge.p.length;i++){
  const a=bridge.p[i-1],b=bridge.p[i],dx=b[0]-a[0],dz=b[2]-a[2],l2=dx*dx+dz*dz,t=l2?Math.max(0,Math.min(1,((px-a[0])*dx+(pz-a[2])*dz)/l2)):0;
  const d=Math.hypot(px-a[0]-dx*t,pz-a[2]-dz*t),deck=a[1]+(b[1]-a[1])*t;
  assert(!(d<bridge.width/2+.349&&deck>y+.25&&deck<y+7),'new pole/head crosses a lower bridge');overheadChecks++;
 }
}
const diffuserCenters=[];
detail.root.traverse(o=>{
 if(!o.isMesh||o.material.name!=='Worn_white_paint')return;
 const a=o.geometry.getAttribute('position');
 for(let i=0;i<a.count;i+=6){
  const yy=a.getY(i);if(!Array.from({length:6},(_,j)=>a.getY(i+j)).every(y=>Math.abs(y-yy)<.001))continue;
  let x=0,z=0;for(let j=0;j<6;j++){x+=a.getX(i+j)/6;z+=a.getZ(i+j)/6;}
  diffuserCenters.push([x,yy,z]);
 }
});
for(const p of detail.lampPlacements){
 const poleX=p.x-Math.sin(p.yaw)*1.6,poleZ=p.z-Math.cos(p.yaw)*1.6;
 assert(Math.abs(p.groundY-(terrainHeight(environment,poleX,poleZ)+.15))<1e-8);
 assert(diffuserCenters.some(q=>Math.hypot(q[0]-p.x,q[1]-p.y-.0055,q[2]-p.z)<.001),'night emitter must coincide with a real merged lamp diffuser');
}
const actual=createStreetLampLighting(detail.lampPlacements,(x,z)=>terrainHeight(environment,x,z)+.15);
assert.equal(actual.stats().batches,3);assert.equal(actual.stats().drawCalls,0);
actual.update(1,new T.Vector3(200,8,600));assert.equal(actual.stats().drawCalls,3);
const bounds={minX:Infinity,maxX:-Infinity,minZ:Infinity,maxZ:-Infinity};
for(const p of detail.lampPlacements){bounds.minX=Math.min(bounds.minX,p.x);bounds.maxX=Math.max(bounds.maxX,p.x);bounds.minZ=Math.min(bounds.minZ,p.z);bounds.maxZ=Math.max(bounds.maxZ,p.z);}
assert(bounds.maxX-bounds.minX>1000&&bounds.maxZ-bounds.minZ>1000,'existing fixtures cover multiple city districts');
const fixtures=Array.from({length:1000},(_,i)=>({x:i%40*18-350,y:10,z:Math.floor(i/40)*21-250,yaw:i*.71,groundY:3.6}));
const surface=(x,z)=>3.6+x*.02+z*.01,lighting=createStreetLampLighting(fixtures,surface),meshes=lighting.root.children.slice();
assert.equal(lighting.stats().batches,3,'lamp count must not scale draw calls');
// Three renders transparent DoubleSide materials twice unless explicitly told
// these flat overlays need only one pass. Count the actual renderer branch.
const rendererPasses=meshes.reduce((n,m)=>n+(m.material.transparent&&m.material.side===T.DoubleSide&&!m.material.forceSinglePass?2:1),0);
assert.equal(rendererPasses,3,'double-sided transparency must not silently double the reported draw budget');
assert(lighting.stats().triangles<=76000&&lighting.stats().vertices<=57000);
let lights=0;lighting.root.traverse(o=>{if(o.isLight)lights++;});assert.equal(lights,0);
const pool=meshes.find(m=>m.name==='Street_lamp_ground_pools'),positions=pool.geometry.getAttribute('position');
for(let i=0;i<positions.count;i++)assert(Math.abs(positions.getY(i)-surface(positions.getX(i),positions.getZ(i))-.035)<.00001,'pool must follow slope samples rather than a floating flat plane');
const versions=meshes.map(m=>Object.values(m.geometry.attributes).map(a=>a.version));
const uniforms=meshes[0].material.uniforms;
assert(meshes.every(m=>m.material.uniforms.lampNight===uniforms.lampNight));
lighting.root.traverse=()=>{throw Error('night update must not traverse scene objects');};
for(let i=0;i<240;i++)lighting.update(i/239,new T.Vector3(i*.1,4,-3));
assert.deepEqual(meshes.map(m=>Object.values(m.geometry.attributes).map(a=>a.version)),versions,'clock/camera changes must not upload static vertex buffers');
assert.equal(uniforms.lampNight.value,1);assert.equal(lighting.stats().drawCalls,3);
lighting.update(.5);assert.equal(uniforms.lampNight.value,.5,'twilight should fade rather than switch abruptly');
lighting.update(0);assert.equal(lighting.stats().drawCalls,0);assert.equal(lighting.root.visible,false);
lighting.update(3);assert.equal(uniforms.lampNight.value,1);
lighting.update(NaN);assert.equal(lighting.stats().drawCalls,0);
for(const mesh of meshes){
 assert.equal(mesh.castShadow,false);assert.equal(mesh.receiveShadow,false);
 assert.equal(mesh.material.depthTest,true,'walls must occlude halos and pools');
 assert.equal(mesh.material.depthWrite,false);
 assert.equal(mesh.material.blending,T.AdditiveBlending);
 assert(mesh.material.vertexShader.includes('logdepthbuf_vertex'),'support renderer logarithmic depth fallback');
 assert(mesh.material.fragmentShader.includes('logdepthbuf_fragment'));
 assert(mesh.material.vertexShader.includes('if(lampVisibility<.001)gl_Position=vec4(2.,2.,2.,1.)'),'distant quads must be culled before fragment shading');
}
let geometryDisposals=0,materialDisposals=0;
meshes.forEach(m=>{m.geometry.addEventListener('dispose',()=>geometryDisposals++);m.material.addEventListener('dispose',()=>materialDisposals++);});
const scene=new T.Group();scene.add(lighting.root);
lighting.dispose();lighting.dispose();lighting.update(1);
assert.equal(geometryDisposals,3);assert.equal(materialDisposals,3);
assert.equal(scene.children.length,0);assert.equal(lighting.stats().drawCalls,0);
const empty=createStreetLampLighting([{x:NaN,y:0,z:0,yaw:0,groundY:0}]);empty.update(1);assert.equal(empty.stats().batches,0);assert.equal(empty.stats().drawCalls,0);empty.dispose();
const actualStats=actual.stats();actual.dispose();detail.root.traverse(o=>o.geometry?.dispose());detail.dispose();
console.log(JSON.stringify({status:'passed',actual:actualStats,coverage:bounds,districtCoverage,overheadChecks,stress:{lamps:1000,maxDrawCalls:3,triangles:76000,vertices:57000,bufferUploadsDuringUpdates:0},scenarios:['real lamp geometry alignment','actual city coverage','tree and bridge clearance','night and twilight','terrain-conforming pools','1000-lamp draw budget','no per-frame scene traversal or vertex upload','depth occlusion and log-depth support','idempotent cleanup']}));
