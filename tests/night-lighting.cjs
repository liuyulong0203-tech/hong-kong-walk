const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createNightLighting}=require('../app/night-lighting.ts'),{bocGlazingShader}=require('../app/boc-glazing.ts');
const city=new T.Group(),building=new T.Group();building.userData.cityBuilding=true;city.add(building);
function material(name){return new T.MeshPhysicalMaterial({name,color:0x7999aa,roughness:.2,metalness:.5});}
function add(mat,parent=building,name=''){const mesh=new T.Mesh(new T.BoxGeometry(8,20,8),mat);mesh.name=name;parent.add(mesh);return mesh;}
let baseCompiles=0;const hendersonMaterial=material('Architectural_Glass_Henderson_Local_PBR'),baseHook=function(shader){baseCompiles++;shader.uniforms.existingReflection={value:7};shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb*=.97;');};hendersonMaterial.onBeforeCompile=baseHook;hendersonMaterial.customProgramCacheKey=()=> 'existing-pbr-key';
const henderson=add(hendersonMaterial),bocMaterial=material('Architectural_Glass_Local_PBR');bocMaterial.userData.bocPaneGrid=true;bocMaterial.onBeforeCompile=bocGlazingShader;bocMaterial.customProgramCacheKey=()=> 'boc-16-row-grid-v1';const boc=add(bocMaterial);
const footprint=add(material(''),building,'Simplified_official_footprints');
const facadeMeshes=['glass','stone','old','porthole'].map(kind=>{const mesh=add(material('Central_facade_'+kind+'_0_Local_PBR'),city);mesh.userData.buildingRanges=[{id:1,start:0,count:24}];return mesh;});
const plain=add(material('Court_recessed_dark_timber_windows')),stone=add(material('Henderson_light_granite')),rail=add(material('Bridge_glass_balustrade')),pool=add(material('Henderson_vortex_clear_vessel'));
// One glass material is intentionally shared by a building and unrelated
// objects: only the building may acquire window emission.
const shared=material('Architectural_Glass'),sharedHook=shared.onBeforeCompile,sharedWindow=add(shared),road=add(shared,city,'Road_asphalt'),tree=add(shared,city,'Fine_leaf_trees'),actor=new T.SkinnedMesh(new T.BoxGeometry(),shared);city.add(actor);
const unlit=[stone,rail,pool,road,tree,actor],unlitHooks=unlit.map(m=>m.material.onBeforeCompile),originalMeshCount=[];city.traverse(o=>originalMeshCount.push(o));
const lighting=createNightLighting(city),stats=lighting.stats();assert.equal(stats.extraLights,0);assert.equal(stats.extraPasses,0);assert.equal(stats.materials,9);assert.equal(stats.isolatedMaterials,1);assert.equal(stats.factor,0);const afterMeshes=[];city.traverse(o=>afterMeshes.push(o));assert.deepEqual(afterMeshes,originalMeshCount,'lighting must not add geometry or Light objects');
assert.notEqual(sharedWindow.material,shared,'non-building consumers must be isolated');assert.equal(road.material,shared);assert.equal(shared.onBeforeCompile,sharedHook);unlit.forEach((mesh,i)=>assert.equal(mesh.material.onBeforeCompile,unlitHooks[i]));assert.equal(henderson.material,hendersonMaterial,'exclusive facade identity must survive so environment-probe updates still reach it');
function compile(mat){const shader={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}};mat.onBeforeCompile(shader,{});return shader;}
const lit=[henderson,boc,footprint,...facadeMeshes,plain,sharedWindow],shaders=lit.map(mesh=>compile(mesh.material)),uniform=shaders[0].uniforms.cityNightFactor;
for(const shader of shaders){
 assert.strictEqual(shader.uniforms.cityNightFactor,uniform,'all window materials share a single clock uniform');
 for(const varying of ['cityNightCell','cityNightWorld','cityNightNormal']){assert.equal((shader.vertexShader.match(new RegExp('varying vec[23] '+varying+';','g'))||[]).length,1);assert.equal((shader.fragmentShader.match(new RegExp('varying vec[23] '+varying+';','g'))||[]).length,1);}
 assert.equal((shader.fragmentShader.match(/uniform float cityNightFactor;/g)||[]).length,1);
 assert(shader.fragmentShader.indexOf('totalEmissiveRadiance+=cityNightFactor')>shader.fragmentShader.indexOf('#include <emissivemap_fragment>'));
 assert(shader.fragmentShader.indexOf('totalEmissiveRadiance+=cityNightFactor')<shader.fragmentShader.indexOf('#include <lights_physical_fragment>'));
 assert(shader.fragmentShader.includes('abs(normalize(cityNightNormal).y)'),'horizontal roofs must not become luminous walls');
 const expand=text=>text.replace(/#include <([\w\d_]+)>/g,(_,key)=>{assert(T.ShaderChunk[key]!==undefined,'unknown shader chunk '+key);return expand(T.ShaderChunk[key]);});
 // Three has mutually exclusive preprocessor branches with different braces;
 // compare with its unmodified program rather than counting both branches as GLSL.
 const balance=source=>{let depth=0;const code=source.replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,'');for(const c of code){if(c==='{')depth++;if(c==='}')depth--;assert(depth>=0,'unbalanced shader structure');}return depth;};
 for(const key of ['vertexShader','fragmentShader'])assert.equal(balance(expand(shader[key])),balance(expand(T.ShaderLib.physical[key])),'injection changed shader block structure');
}
assert.equal(baseCompiles,1);assert.equal(shaders[0].uniforms.existingReflection.value,7);assert(hendersonMaterial.customProgramCacheKey().startsWith('existing-pbr-key/'));assert(shaders[1].fragmentShader.includes('float bocGrid='),'BOC mullion shader must be preserved');
assert(shaders[0].vertexShader.includes('uv*vec2(78.,76.)'),'Henderson light cells follow the actual facade divisions');assert(shaders[1].vertexShader.includes('cityNightCell=uv;'));assert(shaders[2].vertexShader.includes('(position.x+position.z)/3.2,position.y/3.4'));
assert(shaders[3].fragmentShader.includes('smoothstep(.012,.025,abs(nightCell.x-.5))'),'window mullions stay dark');assert(shaders[6].fragmentShader.includes('length(nightCell-vec2(.5,.48))'),'round windows do not illuminate the surrounding stone');
const versions=lit.map(m=>m.material.version),keys=lit.map(m=>m.material.customProgramCacheKey()),traverse=city.traverse;city.traverse=()=>{throw Error('clock update must never traverse scene');};
for(const [input,expected] of [[.3,.3],[1,1],[2,1],[-1,0],[NaN,0],[Infinity,0]]){lighting.update(input);assert.equal(uniform.value,expected);}
lighting.update(1);lighting.reset();assert.equal(uniform.value,0);assert.deepEqual(lit.map(m=>m.material.version),versions,'day/night transitions must not recompile shaders');assert.deepEqual(lit.map(m=>m.material.customProgramCacheKey()),keys);city.traverse=traverse;
const rebuilt=new T.Group();rebuilt.userData.cityBuilding=true;const newWindow=add(material('Architectural_Glass'),rebuilt);city.add(rebuilt);lighting.refresh(rebuilt);assert.strictEqual(compile(newWindow.material).uniforms.cityNightFactor,uniform);const count=lighting.stats().materials;lighting.refresh();assert.equal(lighting.stats().materials,count,'refresh must not wrap an installed material twice');
const isolated=sharedWindow.material;let disposed=0;isolated.addEventListener('dispose',()=>disposed++);lighting.update(1);lighting.dispose();lighting.dispose();assert.equal(disposed,1);assert.equal(uniform.value,0);assert.strictEqual(sharedWindow.material,shared);assert.strictEqual(hendersonMaterial.onBeforeCompile,baseHook);assert.equal(hendersonMaterial.customProgramCacheKey(),'existing-pbr-key');lighting.update(1);assert.equal(uniform.value,0);
console.log(JSON.stringify({status:'passed',shaderVariants:shaders.length,sharedUniform:true,extraLights:0,extraPasses:0,scenarios:['building metadata selection','roads/trees/characters excluded','shared-material isolation','Henderson 78-column grid','BOC shader composition','ordinary facade UV masks','roof/mullion exclusion','stable day/night program keys','refresh rebuilt building','dispose/reset']}));
