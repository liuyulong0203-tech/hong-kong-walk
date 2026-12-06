const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{mergeGeometries}=require('three/addons/utils/BufferGeometryUtils.js'),{landmarkModel,buildingsMesh,palette}=require('../app/city-model.ts'),{createCityGlazing}=require('../app/city-glazing.ts'),{createCentralDetail,inCentral}=require('../app/central-detail.ts'),{createNightLighting}=require('../app/night-lighting.ts');
const {HK_FACADE_CATALOG,hkFacadeVariant}=require('../app/hk-facades.ts');
// Only sign/texture rasterisation is mocked; all building geometry, material
// selection, PBR upgrades and both onBeforeCompile hooks are the real builders.
const ctx=new Proxy({measureText:t=>({width:t.length*10}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
global.document={createElement:()=>({width:1,height:1,getContext:()=>ctx})};
function collapse(source){source.updateMatrixWorld(true);const bins=new Map();source.traverse(o=>{if(!o.isMesh)return;const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));let list=bins.get(o.material);if(!list)bins.set(o.material,list=[]);list.push(g);});const model=new T.Group();for(const [mat,list]of bins){const geometry=mergeGeometries(list,false);list.forEach(g=>g.dispose());const mesh=new T.Mesh(geometry,mat);mesh.name=mat.name;model.add(mesh);}source.traverse(o=>o.geometry?.dispose());return model;}
function shader(mat){const s={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}};mat.onBeforeCompile(s,{});return s;}
function lit(mat){return /\/city-night-windows-v\d+\//.test(mat.customProgramCacheKey());}
function release(model){const mats=new Set();model.traverse(o=>{o.geometry?.dispose();if(o.material)mats.add(o.material);});mats.forEach(m=>m.dispose());}
const read=name=>JSON.parse(fs.readFileSync(root+'/public/city/'+name)),manifest=read('manifest.json');let buildingCount=0,materialCount=0,litMaterials=0;
for(const b of manifest.landmarks){
 const model=collapse(landmarkModel(b));model.name=b.en;model.userData.cityBuilding=true;model.traverse(o=>{if(o.isMesh)o.userData.sourceBuildingId=b.id;});
 const city=new T.Group();city.add(model);const glazing=createCityGlazing({},new T.Scene(),city);glazing.upgrade(city);const night=createNightLighting(city);let selected=0;
 model.traverse(o=>{if(!o.isMesh)return;materialCount++;assert(o.matrixWorld.equals(new T.Matrix4()),'collapsed vertices already contain the model/world transform');
  if(!lit(o.material))return;selected++;litMaterials++;const s=shader(o.material);assert(s.uniforms.cityNightFactor);assert.equal((s.fragmentShader.match(/uniform float cityNightFactor;/g)||[]).length,1);
  if(o.material.userData.cityGlazing){assert(s.uniforms.glazingTint);assert(s.fragmentShader.includes('float localGlass='));assert(o.material.customProgramCacheKey().startsWith('city-glazing-v1-'));}
  if(o.material.userData.bocPaneGrid){assert(s.vertexShader.includes('cityNightCell=uv;'));const grid=s.fragmentShader.indexOf('float bocGrid='),pane=s.fragmentShader.indexOf('float pane=1.-bocGrid;');assert(grid>=0&&pane>grid,'real BOC PBR hook must define bocGrid before using it');}
  if(o.material.name==='Architectural_Glass_Henderson_Local_PBR'){assert(s.vertexShader.includes('uv*vec2(78.,76.)'));assert(o.geometry.attributes.uv.array.some(v=>v>.5));}
  if(o.material.userData.officeWindowFinish==='lippo'){assert(s.fragmentShader.includes('float occupied=step(.54,floorKey)')&&!s.fragmentShader.includes('float nightRoom='),'both Lippo towers light by storey');}
  else if(o.material.userData.officeWindowFinish){assert(s.vertexShader.includes('cityNightCell=uv;'));assert(o.geometry.attributes.uv.array.some(v=>v>2),'office bays survive mesh batching');assert(s.fragmentShader.includes('float occupied=step(')&&!s.fragmentShader.includes('vec2 nightBlend='),'office lights stay on their assigned floors');}
  if(o.material.userData.architecturalPaneGrid){assert(o.geometry.attributes.uv.array.some(v=>Math.abs(v)>.5),'actual pane coordinates survive collapse');assert(s.vertexShader.includes('cityNightCell=uv;'),'physical frame emission uses its own local pane coordinates');}
  if(o.material.customProgramCacheKey().endsWith('/glass')){assert(s.fragmentShader.includes('float nightPane=1.;'));assert(s.fragmentShader.includes('cityNightRegionOccupied'),'unparameterised glass uses stable soft room regions');assert(!s.fragmentShader.includes('float nightPane=cityNightRectangle'),'physical windows cannot receive a second world rectangle grid');}
  if((b.kind==='ifc'||b.kind==='oneifc')&&!/Crown/.test(o.material.name))assert(o.material.userData.architecturalPaneGrid,'IFC tower has explicit 9-bay side UVs');
 });
 if(!['wheel','cenotaph'].includes(b.kind)){assert(selected>0,b.en+' has no night windows');buildingCount++;}else assert.equal(selected,0,'non-window monuments do not acquire office grids');
 if(b.kind==='henderson')for(const name of ['Henderson_glass_head_recessed_black_metal','Henderson_Podium_clear_Glass','Architectural_Glass_Henderson_lobby']){const mesh=model.getObjectByName(name);assert(mesh,name+' should be constructed by the real Henderson builder');assert(!lit(mesh.material),name+' is trim/turnstile/gallery guard, not a window');}
 if(b.kind==='icc'){const materials=model.children.map(o=>o.material);assert.equal(materials.filter(lit).length,1);assert.equal(materials.find(lit).color.getHex(),0xabc9d5,'only the ICC facade, not its metal ribs, should light');}
 night.dispose();glazing.dispose();release(model);
}
// Census every tile without building the entire 30k-mesh scene; construct one
// real row from each atlas finish, including its exact simplified LOD surface.
const rows=manifest.tiles.flatMap(t=>read(t.key+'.json')).filter(b=>!b.kind&&!b.modelled),samples=new Map();
for(const b of rows){const tile=hkFacadeVariant(b).tile;if(inCentral(b.x,b.z)&&b.h>4&&!samples.has(tile))samples.set(tile,b);}
assert.equal([...samples.keys()].filter(v=>v<12).length,HK_FACADE_CATALOG.length,'the actual city census contains all original street finishes');
const ordinaryCity=new T.Group();
const reflection=new T.Texture(),detail=createCentralDetail({bridges:[],sources:[],limitations:[],radius:3000,center:[0,0]},read('environment.json'),{stops:[],trees:[]},{walks:[]},reflection);detail.addBuildings([...samples.values()]);detail.finish();ordinaryCity.add(detail.root);
const footprints=buildingsMesh([...samples.values()],[detail.facadeMaterial],detail.styleFootprint);ordinaryCity.add(footprints);
const glazing=createCityGlazing({},new T.Scene(),ordinaryCity);glazing.upgrade(ordinaryCity);const night=createNightLighting(ordinaryCity),kinds=new Set();let footprintBins=0;
ordinaryCity.traverse(o=>{if(!o.isMesh||!o.material.userData.hkFacadeAtlas)return;assert(o.userData.buildingRanges.length);assert(lit(o.material));const tiles=o.geometry.attributes.hkFacadeTile;assert(tiles);for(const index of tiles.array)kinds.add(Math.floor(index+.1)%16);const s=shader(o.material);assert(!s.uniforms.glazingTint,'atlas colours must not be overwritten by the legacy blue-glass hook');assert(s.uniforms.cityNightFactor);assert(s.vertexShader.includes('cityNightCell=uv*vec2(2.,4.);'));assert(s.fragmentShader.includes('sampleHKFacade(vMapUv)'));assert(s.fragmentShader.includes('mod(hkFacadeIndex,32.)'),'residual wall strips remain dark');if(o.name==='Simplified_official_footprints'){assert.equal(o.material,detail.facadeMaterial);assert(o.material.customProgramCacheKey().endsWith('/hk-facade'),'LOD keeps the atlas mask, not the old footprint grid');footprintBins++;}});
assert.equal(footprintBins,1);for(const tile of samples.keys())assert(kinds.has(tile),'each selected finish appears on real geometry');
night.dispose();glazing.dispose();detail.dispose();reflection.dispose();release(ordinaryCity);
// A similarly coloured object elsewhere is never inferred to be ICC glass.
const other=new T.Group();other.userData.cityBuilding=true;const unrelated=new T.Mesh(new T.BoxGeometry(),new T.MeshStandardMaterial({color:0xabc9d5,metalness:.65}));other.add(unrelated);const unrelatedNight=createNightLighting(other);assert(!lit(unrelated.material));unrelatedNight.dispose();release(other);
console.log(JSON.stringify({status:'passed',landmarks:manifest.landmarks.length,buildingsWithWindows:buildingCount,materials:materialCount,litMaterials,tileBuildingsInCensus:rows.length,ordinaryFacadeTiles:[...kinds].sort((a,b)=>a-b),sharedFootprintMaterials:footprintBins,scenarios:['actual geometry collapse and PBR composition','Henderson UV grid and non-window exclusions','BOC real shader definition order','IFC actual pane grid','physical windows without invented rectangles','ICC unnamed facade only','all atlas finishes and matching LOD']}));
