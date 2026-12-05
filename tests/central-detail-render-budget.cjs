const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCentralDetail}=require('../app/central-detail.ts'),{buildingsMesh}=require('../app/city-model.ts'),{auditSceneRender}=require('../app/render-audit.ts');
// Canvas rasterisation only is mocked. Buildings, street layout, merged cells,
// camera projection and all draw/triangle counts use the real city builders.
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}}),measureText:()=>({width:20})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
global.document={createElement:()=>({width:1,height:1,getContext:()=>ctx})};
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),manifest=read('manifest.json'),rows=manifest.tiles.flatMap(t=>read(t.key+'.json'));
const detail=createCentralDetail(read('central-detail.json'),read('environment.json'),read('streetscape.json'),read('activity-paths.json'),new T.Texture());
detail.ingest(manifest.landmarks);detail.ingest(rows);detail.addBuildings(rows);detail.finish();
const scene=new T.Scene(),city=new T.Group();city.name='Central_5000m_reference_reconstruction';city.add(detail.root);scene.add(city);scene.updateMatrixWorld();
const camera=new T.PerspectiveCamera(48,16/9,.3,22000);camera.position.set(-469,676,1260);camera.lookAt(205,100,390);camera.updateMatrixWorld();
const skins=[],persistent=[],paving=[];detail.root.traverse(o=>{if(!o.isMesh)return;if(o.userData.commercialPaving){paving.push(o);return;}if(o.name!=='Central_street_relief_LOD'){(o.userData.buildingRanges?.length?skins:persistent).push({mesh:o,geometry:o.geometry});}});
function originalAerialVisibility(){for(const cell of detail.root.children){cell.visible=true;for(const mesh of cell.children)mesh.visible=mesh.name!=='Central_street_relief_LOD';}}
const budgetFrustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
function skinBudget(){let drawCalls=0,triangles=0;for(const {mesh,geometry}of skins){let visible=true;for(let p=mesh;p;p=p.parent)if(!p.visible){visible=false;break;}if(visible&&budgetFrustum.intersectsObject(mesh)){drawCalls++;triangles+=(geometry.index?.count??geometry.attributes.position.count)/3;}}return {drawCalls,triangles};}
originalAerialVisibility();const before=auditSceneRender(scene,camera),beforeSkins=skinBudget();detail.update(camera.position,true,camera);const after=auditSceneRender(scene,camera),afterSkins=skinBudget();
assert(rows.length>30000);assert(detail.stats().buildings>11000);assert(before.drawCalls<=700,'Shared atlas must remain below the former 700+ unculled draw baseline');assert(detail.stats().facadeAtlasCount===1&&detail.stats().facadeMaterials===2);assert(paving.length>0,'Real commercial frontage paving must participate in the budget');assert(beforeSkins.drawCalls>0&&beforeSkins.triangles>0);assert(afterSkins.drawCalls<beforeSkins.drawCalls*.5,'aerial extra facade draws must be substantially reduced');assert(afterSkins.triangles<beforeSkins.triangles*.65,'aerial extra facade triangles remain culled');assert(after.drawCalls<before.drawCalls&&after.triangles<before.triangles,'Shared atlas plus culling reduces total submissions while preserving fixed bridge geometry');
assert(persistent.every(({mesh})=>mesh.visible),'bridge decks, structural columns and context remain resident');
// The official solid buildings remain independently visible when their extra
// skins are culled. They use the same atlas/metric cells as the near facades.
const sampleRows=rows.filter(b=>!b.modelled&&!b.kind&&Math.hypot(b.x-205,b.z-390)<500).slice(0,100),solids=buildingsMesh(sampleRows,[detail.facadeMaterial],detail.styleFootprint);city.add(solids);
assert(solids.children.every(o=>o.material===detail.facadeMaterial&&o.geometry.hasAttribute('hkFacadeTile')));const solidGeometry=solids.children.map(o=>o.geometry);detail.update(camera.position,true,camera);solids.children.forEach((o,i)=>{assert(o.visible);assert.equal(o.geometry,solidGeometry[i]);});
// Walking near the original facades restores their real geometry, including
// street-level skins in front of this representative Statue Square camera.
camera.position.set(45,8,449);camera.lookAt(85,35,575);camera.updateMatrixWorld();detail.update(camera.position,true,camera);
const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));let checked=0;
for(const {mesh,geometry} of skins){const s=geometry.boundingSphere;if(!s||Math.hypot(s.center.x-camera.position.x,s.center.z-camera.position.z)>500||!frustum.intersectsObject(mesh))continue;assert(mesh.visible&&mesh.parent.visible);assert.equal(mesh.geometry,geometry);checked++;}assert(checked>0,'Walking view intersects the shared facade batches');
let relief=0;detail.root.traverseVisible(o=>{if(o.name==='Central_street_relief_LOD'&&o.isMesh)relief++;});assert(relief>0,'walking retains detailed entrances and shopfronts');
// Long lens inspection from above restores the visible high-detail skins.
camera.position.set(-469,676,1260);camera.lookAt(205,100,390);camera.fov=6;camera.updateProjectionMatrix();camera.updateMatrixWorld();detail.update(camera.position,true,camera);
let zoomSkins=0;detail.root.traverseVisible(o=>{if(o.isMesh&&o.userData.buildingRanges?.length&&o.name!=='Central_street_relief_LOD')zoomSkins++;});assert(zoomSkins>0);
const ortho=new T.OrthographicCamera(-3500,3500,3500,-3500,.1,15000);ortho.position.set(0,6000,0);ortho.lookAt(0,0,0);ortho.updateMatrixWorld();detail.update(ortho.position,true,ortho);
assert(skins.every(({mesh,geometry})=>mesh.visible&&mesh.geometry===geometry),'architecture views retain every original skin');
detail.setExporting(true);detail.root.traverse(o=>assert(o.visible,'export restores all original detail'));
console.log(JSON.stringify({status:'passed',sourceRows:rows.length,ordinaryBuildings:detail.stats().buildings,before:{drawCalls:before.drawCalls,triangles:before.triangles},after:{drawCalls:after.drawCalls,triangles:after.triangles},nearSkinsChecked:checked,streetRelief:relief,commercialPavingBatches:paving.length,beforeSkins,afterSkins,sharedFacadeMaterials:detail.stats().facadeMaterials,scenarios:['all city tiles','shared atlas overview draw budget','matching atlas solids preserved','bridge structures preserved','near walking detail','long lens restoration','orthographic and export preservation']}));
