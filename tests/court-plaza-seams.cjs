const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{terrainHeight}=require('../app/city-model.ts'),{createChaterGarden,chaterWorld}=require('../app/chater-garden.ts'),environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json'));
// Inspect the fully assembled garden, including clipping, replacement floors
// and decoration. Testing only either height function missed this actual seam.
const garden=createChaterGarden((x,z)=>terrainHeight(environment,x,z)),ray=new T.Raycaster(),paving=[],inlays=[];garden.root.updateMatrixWorld(true);
garden.root.traverse(o=>{if(!o.isMesh)return;if(o.material?.name==='Chater_plaza_200x100_running_bond')paving.push(o);if(o.material?.name==='Chater_white_plaza_inlays')inlays.push(o);});assert(paving.length&&inlays.length);
function hit(objects,u,v){const[x,z]=chaterWorld(u,v);ray.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));return ray.intersectObjects(objects,false)[0];}
let seamSamples=0,maxSeam=0,maxFloorError=0;for(const v of [26.1,27,28,30,31.5,33,35,36.9]){
 const a=hit(paving,-61.501,v),b=hit(paving,-61.499,v);assert(a&&b);const seam=Math.abs(a.point.y-b.point.y);maxSeam=Math.max(maxSeam,seam);assert(seam<.001,JSON.stringify({v,seam,left:a.point.y,right:b.point.y}));seamSamples++;
 for(const u of [-61.499,-61.3,-61,-60.5]){const p=hit(paving,u,v);assert(p);const[x,z]=chaterWorld(u,v),error=Math.abs(p.point.y-garden.height(x,z,5.65));maxFloorError=Math.max(maxFloorError,error);assert(error<.002,JSON.stringify({u,v,error}));}
}
let inlaySamples=0,clearOpeningSamples=0;for(const v of [25,31,37])for(const u of [-61.49,-61,-60.5,-59,-55]){const floor=hit(paving,u,v),line=hit(inlays,u,v);assert(floor&&line,JSON.stringify({u,v,floor:!!floor,line:!!line}));assert(Math.abs(line.point.y-floor.point.y-.004)<.00001,JSON.stringify({u,v,inlayOffset:line.point.y-floor.point.y}));inlaySamples++;}
for(const v of [31,36.99])for(const u of [-64,-63,-62,-61.6]){assert(!hit(inlays,u,v),JSON.stringify({floatingInlayAcrossCourtLanding:{u,v}}));clearOpeningSamples++;}
const refinement=garden.root.userData.plazaRefinement;assert(refinement.outputTriangles-refinement.nondegenerateTriangles<10000,JSON.stringify({excessiveCourtRefinement:refinement}));
console.log(JSON.stringify({assembledGardenCourtSeams:seamSamples,maxSeam,maxFloorError,inlaysShareRenderedTriangles:inlaySamples,noInlaysAcrossCourtLanding:clearOpeningSamples,pavingTriangles:paving.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0),refinement}));
