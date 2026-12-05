const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createRoadsterJetEffects,ROADSTER_JET_PORTS}=require('../app/roadster-jet-effects.ts');
const fx=createRoadsterJetEffects(),pose={position:{x:100,y:9,z:200},yaw:Math.PI/2,pitch:.12,roll:-.06};
assert.equal(fx.root.visible,false);assert.equal(fx.root.children.length,3);
assert(fx.root.children.every(m=>m.isInstancedMesh&&!m.castShadow&&!m.receiveShadow));
assert.equal(fx.root.children.filter(m=>m.isLight).length,0);
const [core,halo,steam]=fx.root.children;
fx.update(0,pose,true);assert(fx.root.visible);assert.equal(core.count,4);assert.equal(halo.count,4);assert.equal(steam.count,4);
const orientation=new T.Quaternion().setFromEuler(new T.Euler(pose.pitch,pose.yaw,pose.roll,'YXZ')),matrix=new T.Matrix4(),p=new T.Vector3();
for(let i=0;i<4;i++){
 core.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);
 const target=new T.Vector3(...ROADSTER_JET_PORTS[i]).applyQuaternion(orientation).add(new T.Vector3(100,9,200));
 assert(p.distanceTo(target)<1e-5,'all nozzles follow the complete vehicle pose');
 const axis=new T.Vector3(0,-1,0).transformDirection(matrix),expectedAxis=new T.Vector3(0,-1,0).applyQuaternion(orientation);assert(axis.distanceTo(expectedAxis)<1e-6,'exhaust points down from the chassis');
}
let maxTriangles=0,maxDrawCalls=0;
for(let i=0;i<1000;i++){
 fx.update(1/60,pose,true);let draw=0,triangles=0;
 for(const mesh of fx.root.children)if(mesh.count){const m=mesh.material,passes=m.transparent&&m.side===T.DoubleSide&&!m.forceSinglePass?2:1;draw+=passes;triangles+=(mesh.geometry.index?.count??mesh.geometry.attributes.position.count)/3*mesh.count*passes;}
 maxTriangles=Math.max(maxTriangles,triangles);maxDrawCalls=Math.max(maxDrawCalls,draw);
 assert(steam.count<=12,'particle storage remains bounded');
}
assert(maxDrawCalls<=3);assert(maxTriangles<=152);
const previousSteam=new T.Vector3();steam.getMatrixAt(0,matrix);previousSteam.setFromMatrixPosition(matrix);
// Flames stop immediately; the remaining steam fades in its emitted world position.
fx.update(0,{...pose,position:{x:150,y:15,z:250}},false);assert.equal(core.count,0);assert.equal(halo.count,0);assert(steam.count>0);
steam.getMatrixAt(0,matrix);assert(new T.Vector3().setFromMatrixPosition(matrix).distanceTo(previousSteam)<1e-6);
const initialOpacity=steam.geometry.attributes.puffOpacity.getX(0);fx.update(.02,pose,false);assert(steam.geometry.attributes.puffOpacity.getX(0)<initialOpacity);
for(let i=0;i<8;i++)fx.update(.1,pose,false);assert.equal(steam.count,0);assert.equal(fx.root.visible,false);
fx.update(.02,pose,true);fx.update(.02,null,false);assert.equal(fx.root.visible,false);assert(fx.root.children.every(m=>m.count===0));
const materials=new Set(fx.root.children.map(m=>m.material)),geometries=new Set(fx.root.children.map(m=>m.geometry));let materialDisposals=0,geometryDisposals=0;
materials.forEach(m=>m.addEventListener('dispose',()=>materialDisposals++));geometries.forEach(g=>g.addEventListener('dispose',()=>geometryDisposals++));
fx.dispose();fx.dispose();fx.update(.1,pose,true);assert.equal(fx.root.visible,false);assert.equal(materialDisposals,3);assert.equal(geometryDisposals,2);
console.log(JSON.stringify({roadsterJetEffects:'passed',ports:ROADSTER_JET_PORTS.length,drawCalls:maxDrawCalls,triangles:maxTriangles,realTimeLights:0,shadowPasses:0,particles:12,fadeSeconds:.48,geometryResources:geometries.size,materialResources:materials.size}));
