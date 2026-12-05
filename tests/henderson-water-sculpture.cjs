const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createHendersonWaterSculpture,HENDERSON_WATER_SCULPTURE:C,hendersonWaterSculptureBlocked:blocked}=require('../app/henderson-water-sculpture.ts');
const {HENDERSON_COLUMNS}=require('../app/henderson-podium.ts');
const sculpture=createHendersonWaterSculpture({x:0,z:0,base:0,yaw:0});
sculpture.root.updateMatrixWorld(true);
const mesh=n=>{const m=sculpture.root.children.find(m=>m.name===n);assert(m,`missing ${n}`);return m;};
const funnel=mesh('Henderson_vortex_water_funnel_surface'),p=funnel.geometry.attributes.position;
let low=Infinity,high=-Infinity;for(let i=0;i<p.count;i++){const r=Math.hypot(p.getX(i),p.getZ(i));if(r>.8)assert(p.getY(i)>3.18,'outer water annulus must remain near level');low=Math.min(low,p.getY(i));high=Math.max(high,p.getY(i));}
assert(low<1.1&&high>3.2,'visible deep vortex must extend down inside the clear cylinder');
assert.equal(sculpture.root.children.filter(m=>m.name==='Henderson_vortex_warm_uplight_lens').length,12);
assert.equal(mesh('Henderson_vortex_moss_cushions').userData.decorativeCount,440);
assert(!sculpture.root.children.some(m=>m.isInstancedMesh),'decorations must support the shared building-transform geometry path');
assert(blocked(C.x,C.z,.85));assert(blocked(C.x+1.9,C.z,.85));assert(!blocked(C.x+2.4,C.z,.85));assert(!blocked(C.x,C.z,6));
assert(C.z-C.radius>3.2+1.5,'keep a clear route between sculpture and curtain wall');
assert(C.x-C.radius>6.3,'keep the accessible main entrance clear');
for(const col of HENDERSON_COLUMNS)assert(Math.hypot(C.x-col.x,C.z-col.z)>C.radius+1.8,'sculpture intersects a column');
for(const m of sculpture.root.children){const p=m.geometry?.attributes.position;if(p)for(const v of p.array)assert(Number.isFinite(v));}
sculpture.update(12);assert.equal(mesh('Henderson_vortex_spinning_water_ribbons').material.uniforms.time.value,12);
const flow=mesh('Henderson_vortex_spinning_water_ribbons').material;
assert(flow.vertexShader.includes('logdepthbuf_vertex')&&flow.fragmentShader.includes('logdepthbuf_fragment'),'animated water must share the renderer depth convention');
const vessel=mesh('Henderson_vortex_thick_clear_cylindrical_vessel').material;
assert(vessel.transparent&&vessel.transmission===0&&!vessel.depthWrite,'vessel must reveal the transparent water inside');
console.log(JSON.stringify({sculpture:'passed',position:[C.x,C.z],basinDiameter:C.radius*2,height:C.height,clearEntrance:true,clearCurtainWall:true,uplights:12,vortex:[low,high],animated:true}));
