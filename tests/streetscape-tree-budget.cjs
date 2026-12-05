const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{makeStreetTree,makeLightStreetTree,makeDistantStreetTree}=require('../app/street-assets.ts'),{createStreetscape}=require('../app/streetscape.ts');
function triangles(object){let n=0;object.traverse(o=>{if(o.isMesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;});return n;}
const oldNear=triangles(makeStreetTree()),oldMiddle=triangles(makeStreetTree(0,true)),near=triangles(makeLightStreetTree()),middle=triangles(makeLightStreetTree(true));
const distant=makeDistantStreetTree();assert.equal(triangles(distant),14);let canopy;
distant.traverse(o=>{if(o.isMesh&&o.material.name==='street-distant-canopy')canopy=o.material;});
assert(canopy instanceof T.MeshStandardMaterial,'far foliage must respond to day/night lighting');assert.equal(canopy.transparent,false,'cutout foliage must not introduce sorting or blending passes');assert.equal(canopy.map,null,'far foliage adds no texture memory');
const shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};canopy.onBeforeCompile(shader,{});assert(shader.fragmentShader.includes('crownTop'));assert(shader.fragmentShader.includes('#include <alphatest_fragment>'));
assert.equal(near,384);assert.equal(middle,88);assert(near<oldNear*.21&&middle<oldMiddle*.10,'roadside geometry must materially reduce the submitted vertex cost');
const source=JSON.parse(fs.readFileSync(root+'/public/city/streetscape.json')),street=createStreetscape(source,[]),stats=street.stats().treeRendering;
assert(stats.roadsideTrees>20000);assert(stats.parkTrees>2900,'park interiors must retain detailed tree models');
const rows=[['Henderson',180,8,620],['Statue Square',40,8,450],['Exchange Square',-140,8,280]],views=[];
for(const [name,x,y,z] of rows){
 street.update(new T.Vector3(x,y,z),true,undefined,true);
 let before=0,after=0,draws=0;
 for(const mesh of street.root.children){if(!mesh.isInstancedMesh||!mesh.visible||!(/^(Fine_leaf_trees|Broadleaf_trees|Distant_tree_canopies)/.test(mesh.name)))continue;
  draws++;const actual=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*mesh.count;after+=actual;
  // Each model has four material batches; account for the legacy entire model
  // only once by attaching its count to the bark material.
  if(mesh.name.endsWith('_roadside')){if(mesh.material.name==='street-bark')before+=mesh.count*(mesh.name.startsWith('Fine_')?oldNear:oldMiddle);}
  else if(mesh.name==='Distant_tree_canopies'){if(mesh.material.name==='street-distant-bark')before+=mesh.count*80;}
  else before+=actual;
 }
 assert.equal(after,street.stats().treeRendering.visibleTriangles);assert.equal(draws,street.stats().treeRendering.visibleDrawCalls);
 assert(after<before*.35,name+' must benefit in a real city view, including all far trees');
 views.push({name,beforeTriangles:before,afterTriangles:after,reduction:1-after/before,drawCalls:draws});
}
const names=new Set(street.root.children.filter(o=>o.isInstancedMesh&&o.name.endsWith('_roadside')).map(o=>o.name));assert.equal(names.size,2,'use one shared model per roadside LOD');
console.log(JSON.stringify({status:'passed',sourceTrees:source.trees.length,roadsideTrees:stats.roadsideTrees,parkTrees:stats.parkTrees,trianglesPerTree:{before:[oldNear,oldMiddle,80],after:[near,middle,14]},views,scenarios:['real tree-pit classification','park preservation','instanced roadside LODs','lit opaque far cutouts without textures','actual per-view triangle accounting']}));
