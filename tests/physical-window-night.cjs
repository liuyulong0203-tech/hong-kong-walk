const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{buildIFC,defaults}=require('../app/ifc-model.ts'),{buildHenderson}=require('../app/henderson-model.ts'),{HENDERSON_GLASS_SOFFIT_Y}=require('../app/henderson-lower-lobby.ts'),{buildAdmiraltyNeighbour}=require('../app/admiralty-neighbours.ts'),{buildFairmont}=require('../app/fairmont-model.ts');
const ctx=new Proxy({measureText:t=>({width:t.length*10}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:()=>{}});global.document={createElement:()=>({width:1,height:1,getContext:()=>ctx})};
const meshes=(root,fn)=>{const out=[];root.traverse(o=>{if(o.isMesh&&fn(o))out.push(o);});return out;};
const release=root=>{const mats=new Set();root.traverse(o=>{o.geometry?.dispose();if(o.material)mats.add(o.material);});mats.forEach(m=>m.dispose());};
let raySamples=0,curveSamples=0;
for(const p of [defaults,{...defaults,height:396,width:52,depth:62,floors:79,rotation:17}]){
 const model=buildIFC(p);model.updateMatrixWorld(true);const glass=meshes(model,o=>o.material.userData.architecturalPaneGrid),ray=new T.Raycaster(),point=new T.Vector3(),direction=new T.Vector3();let vertical=0,horizontal=0;
 for(const bar of meshes(model,o=>o.name==='Vertical_mullion'||/^Facade_band_/.test(o.name))){
  bar.getWorldPosition(point);direction.set(-point.x,0,-point.z).normalize();ray.set(point.clone().addScaledVector(direction,-.5),direction);ray.far=2;const first=ray.intersectObjects(glass,false)[0];if(!first)continue;
  direction.copy(first.face.normal).transformDirection(first.object.matrixWorld);if(direction.dot(point)>0)direction.negate();ray.set(point.clone().addScaledVector(direction,-.5),direction);const hit=ray.intersectObjects(glass,false)[0];if(!hit)continue;
  const value=bar.name==='Vertical_mullion'?hit.uv.x:hit.uv.y;assert(Math.abs(value-Math.round(value))<.001,'IFC emission boundary must hit the real metal bar: '+bar.name+' '+value+' at '+point.toArray());bar.name==='Vertical_mullion'?vertical++:horizontal++;raySamples++;
 }
 assert(vertical>200&&horizontal>500,'test real IFC bars across the stepped envelope');assert(meshes(model,o=>o.material.name.includes('Crown')).every(o=>!o.material.userData.architecturalPaneGrid),'crown has no invented floor rows');release(model);
}
// Sample an integer UV line inside each real glass triangle, then raycast
// outward into the actual separately modelled frames. This detects phase,
// scale and facade-axis mistakes rather than comparing two shader strings.
function framesMatch(model,label){
 model.updateMatrixWorld(true);const glass=meshes(model,o=>o.material.userData.architecturalPaneGrid),frames=meshes(model,o=>/metal_frames|light_cladding|bronze_black_mullions/.test(o.material.name)),ray=new T.Raycaster(),bary=new T.Vector3(),p=new T.Vector3(),n=new T.Vector3();let checked=0,matched=0;
 for(const mesh of glass){const geometry=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry,pos=geometry.attributes.position,uv=geometry.attributes.uv;for(let i=0;i<pos.count;i+=3){const a=new T.Vector3(uv.getX(i),uv.getY(i),0),b=new T.Vector3(uv.getX(i+1),uv.getY(i+1),0),c=new T.Vector3(uv.getX(i+2),uv.getY(i+2),0);if(Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))<1)continue;const lo=Math.ceil(Math.min(a.x,b.x,c.x)+.1),hi=Math.floor(Math.max(a.x,b.x,c.x)-.1);for(let x=lo;x<=hi;x+=3){const target=new T.Vector3(x,(a.y+b.y+c.y)/3,0);T.Triangle.getBarycoord(target,a,b,c,bary);if(Math.min(bary.x,bary.y,bary.z)<0)continue;const pa=new T.Vector3().fromBufferAttribute(pos,i),pb=new T.Vector3().fromBufferAttribute(pos,i+1),pc=new T.Vector3().fromBufferAttribute(pos,i+2);p.copy(pa).multiplyScalar(bary.x).addScaledVector(pb,bary.y).addScaledVector(pc,bary.z).applyMatrix4(mesh.matrixWorld);n.subVectors(pb,pa).cross(pc.clone().sub(pa)).normalize().transformDirection(mesh.matrixWorld);ray.set(p.clone().addScaledVector(n,-.6),n);ray.far=1.2;checked++;if(ray.intersectObjects(frames,false).length)matched++;else{ray.set(p.clone().addScaledVector(n,.6),n.clone().negate());if(ray.intersectObjects(frames,false).length)matched++;}}}
 if(geometry!==mesh.geometry)geometry.dispose();}
 assert(checked>12,label+' has enough physical frame samples');assert(matched/checked>.96,label+' UV grid must coincide with actual frames: '+matched+'/'+checked);raySamples+=checked;release(model);
}
const manifest=JSON.parse(fs.readFileSync(root+'/public/city/manifest.json','utf8'));
const neighbours=['admiralty-one','admiralty-two','united','pacific-one','conrad','admiralty-base','united-base','pacific-base','conrad-base'];
for(const kind of neighbours)framesMatch(buildAdmiraltyNeighbour(manifest.landmarks.find(b=>b.kind===kind)),kind);
framesMatch(buildFairmont(),'fairmont');
const henderson=buildHenderson(),g=henderson.children.find(o=>o.isMesh&&o.name==='Architectural_Glass_Henderson').geometry,p=g.attributes.position,uv=g.attributes.uv;
// The first merged surface is the 240 by 48 curved lower wall. Every sixth
// angle row is an actual transom; the upper straight-wall UV remains separate.
for(let i=0;i<240*48*6;i+=113){const theta=Math.acos(T.MathUtils.clamp((22-p.getY(i))/(22-HENDERSON_GLASS_SOFFIT_Y),0,1));assert(Math.abs(uv.getY(i)*76-theta/(Math.PI/2)*8)<.001,"curve "+i+" y="+p.getY(i)+" uv="+uv.getY(i)+" expected="+(theta/(Math.PI/2)*8/76));curveSamples++;}
const auxiliary=meshes(henderson,o=>o.material.name==='Architectural_Glass_Henderson_Auxiliary');assert(auxiliary.length>=2,'service windows and art lift both use auxiliary glazing');assert.equal(new Set(auxiliary.map(o=>o.material)).size,1,'all auxiliary windows share a single cloned material');
const {createNightLighting}=require('../app/night-lighting.ts');henderson.userData.cityBuilding=true;const night=createNightLighting(henderson),s={vertexShader:T.ShaderLib.physical.vertexShader,fragmentShader:T.ShaderLib.physical.fragmentShader,uniforms:{}};auxiliary[0].material.onBeforeCompile(s,{});assert(auxiliary[0].material.customProgramCacheKey().endsWith('/glass'));assert(s.fragmentShader.includes('float nightPane=1.;'));assert(!s.vertexShader.includes('uv*vec2(78.,76.)'),'auxiliary glazing must not inherit the 78-column tower grid');night.dispose();release(henderson);
console.log(JSON.stringify({status:'passed',actualFrameRaySamples:raySamples,curvedBaseSamples:curveSamples,neighbourKinds:neighbours.length,scenarios:['stepped IFC columns and floors','Admiralty and Fairmont frames','Henderson eight curved transom rows','ungridded IFC crown']}));
