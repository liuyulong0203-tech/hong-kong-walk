const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{hendersonPlan}=require('../app/henderson-model.ts'),{buildHendersonPodium,hendersonPodiumSurface}=require('../app/henderson-podium.ts'),{hendersonFacadeBottomScale,buildHendersonFacadeSoffit}=require('../app/henderson-facade-soffit.ts');
const curve=hendersonPlan(),plan=u=>curve.getPointAt(((u%1)+1)%1),podium=buildHendersonPodium(plan);podium.updateMatrixWorld(true);
const lowPlate=podium.children.filter(m=>m.isMesh&&['Henderson_podium_floor_14','Henderson_curved_lobby_silver_underbelly','Henderson_curved_lobby_closed_edges','Henderson_curved_lobby_soffit_seam'].includes(m.name)&&new T.Box3().setFromObject(m).max.y<15);
assert(lowPlate.length>3,'retain the complete lower floor/underside/fascia assembly');
const ray=new T.Raycaster(),cast=(p,y,direction,objects)=>{ray.set(new T.Vector3(p.x,y,p.z),new T.Vector3(0,direction,0));ray.far=20;return ray.intersectObjects(objects,false);};
let removedRingRays=0;
const walking=hendersonPodiumSurface({x:0,z:0,base:0,yaw:0},curve.getSpacedPoints(180));
for(const u of[.12,.25,.37,.55,.8]){const p=plan(u),k=hendersonFacadeBottomScale(p),outside=p.clone().multiplyScalar((.8+k)/2);assert.equal(cast(outside,4,1,lowPlate).length,0,'old broad white slab rim remains outside the glass');assert.equal(walking.height(outside.x,outside.z,14),undefined,'removed rim cannot retain an invisible walkable floor');removedRingRays++;}
for(const p of[{x:0,z:0},{x:8,z:0},{x:-8,z:0}]){const hit=cast(p,15,-1,lowPlate);assert(hit.length&&Math.abs(hit[0].point.y-14)<1e-5,'interior upper lobby floor must stay at 14 m');assert.equal(walking.height(p.x,p.z,14),14);}
const top=podium.children.find(m=>m.name==='Henderson_podium_floor_25.2');assert(top);const b=new T.Box3().setFromObject(top);assert(b.max.x-b.min.x>41,'upper ceiling outline must remain untouched');
const soffit=buildHendersonFacadeSoffit(plan,new T.MeshStandardMaterial({side:T.DoubleSide}),new T.MeshStandardMaterial());assert(soffit.children.some(m=>m.name==='Henderson_facade_glass_return_to_ground_curtain'));assert(soffit.children.some(m=>m.name==='Henderson_black_metal_glass_head_channel'));assert(soffit.children.some(m=>m.name==='Henderson_warm_yellow_strip_inside_black_glass_head'));
console.log(JSON.stringify({lowerWhiteRing:'removed',removedRingRays,interiorFloor:14,upperCeiling:25.2,closedSlab:true,walkingBoundary:'matches new slab',glassCeilingAndHead:'retained'}));
