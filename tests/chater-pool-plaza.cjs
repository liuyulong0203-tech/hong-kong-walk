const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createChaterGarden,chaterWorld}=require('../app/chater-garden.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{plazaLowering,poolEdgeHeight,buildPoolEdge,westPoolLandRegion}=require('../app/chater-pool-edge.ts'),{PhotoGeometry}=require('../app/photo-geometry.ts');
const garden=createChaterGarden(()=>4.035),materials=new Map();garden.root.traverse(o=>{if(o.isMesh)materials.set(o.name,o);});garden.root.updateMatrixWorld(true);
const paving=materials.get('Chater_plaza_200x100_running_bond'),white=materials.get('Chater_white_sloping_pool_shore'),inlays=materials.get('Chater_white_plaza_inlays');assert(paving&&white&&inlays);
const surfaces=createRenderedRoadSurface([{name:'paver',p:paving.geometry.attributes.position.array},{name:'shore',p:white.geometry.attributes.position.array}],2,['paver','shore']);
const paversOnly=createRenderedRoadSurface([{name:'paver',p:paving.geometry.attributes.position.array}],2,['paver']);
const whiteOnly=createRenderedRoadSurface([{name:'shore',p:white.geometry.attributes.position.array}],2,['shore']);
const ground=(u,v)=>5.65-plazaLowering(u,v),height=(u,v)=>{const[x,z]=chaterWorld(u,v);return garden.height(x,z,5.65);};let samples=0,maxError=0;
function visible(u,v){const expected=height(u,v),actual=surfaces.height(u,v,expected);assert(actual!==undefined,JSON.stringify({u,v,missingFloor:true}));const error=Math.abs(actual-expected);maxError=Math.max(maxError,error);assert(error<.008,JSON.stringify({u,v,actual,expected,error}));samples++;return actual;}
for(const[u,v]of [[-47,-20],[-48,-10],[-45.4,-15],[-45,-4],[-43,2]]){assert(Math.abs(height(u,v)-5.65)<.001);assert.equal(poolEdgeHeight(u,v,ground),undefined);assert.equal(whiteOnly.height(u,v,5.65),undefined);assert(paversOnly.height(u,v,5.65)!==undefined,'Removed shore was not replaced with plaza material');visible(u,v);}
// Both sides of the former diagonal have identical paving, including its
// northern blend and the old garden-plaza triangulation boundary.
for(const[a,b]of [[[-45.3,-37.5],[-51.4,-7.6]],[[-51.4,-7.6],[-37,9.7]],[[-43.8,-39.8],[-50.2,-7.6]]])for(let t=.03;t<.98;t+=.035){const u=a[0]+(b[0]-a[0])*t,v=a[1]+(b[1]-a[1])*t,dx=b[0]-a[0],dz=b[1]-a[1],d=Math.hypot(dx,dz);if(westPoolLandRegion.contains(u,v,.08))continue;const values=[-.025,.025].map(off=>visible(u-dz/d*off,v+dx/d*off));assert(Math.abs(values[0]-values[1])<.018,JSON.stringify({u,v,values,oldDiagonalSeam:true}));}
// The retained planting-side strip starts on the same level as the new plaza.
for(let t=.05;t<.95;t+=.1){const u=-37+.4*t,v=9.7-.9*t;if(westPoolLandRegion.contains(u,v,.12))continue;const a=visible(u-.025,v-.012),b=visible(u+.025,v+.012);assert(Math.abs(a-b)<.025);}
// The level platform now meets the original coping toe directly at 5.65 m.
let closures=0;for(const v of [-30,-23,-15,-8]){visible(-44.04,v);assert(Math.abs(height(-44.012,v)-5.65)<.008);closures++;}
// Test the newly emitted patch, independently of the older paving beneath the
// coping: no new triangle or extended white inlay may occupy the pool/coping.
const fixture=new PhotoGeometry(),mat=new T.MeshStandardMaterial();buildPoolEdge(fixture,ground,new Float32Array(),mat);let newTriangles=0,inlayChecks=0;
for(const geo of fixture.bins.get(mat)||[]){const p=geo.attributes.position.array;newTriangles+=p.length/9;for(let i=0;i<p.length;i+=9){const u=(p[i]+p[i+3]+p[i+6])/3,v=(p[i+2]+p[i+5]+p[i+8])/3;assert(!westPoolLandRegion.contains(u,v,-.002),JSON.stringify({issue:'New paving entered coping',u,v,distance:westPoolLandRegion.distance(u,v)}));}}
const p=inlays.geometry.attributes.position.array;for(let i=0;i<p.length;i+=9){const u=(p[i]+p[i+3]+p[i+6])/3,v=(p[i+2]+p[i+5]+p[i+8])/3;assert(!westPoolLandRegion.contains(u,v,-.002),'Extended inlay entered coping');inlayChecks++;}
assert(newTriangles<10000,'Local patch generated excessive geometry');assert.equal(materials.get('Chater_Garden_west_water').position.y,5.55);
console.log(JSON.stringify({renderedFloorChecks:samples,maximumFloorError:+maxError.toFixed(5),copingClosures:closures,newPatchTriangles:newTriangles,inlayChecks,poolLevel:5.55,plazaTriangles:paving.geometry.attributes.position.count/3}));
