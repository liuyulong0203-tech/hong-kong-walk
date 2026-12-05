const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {pavementInner,pavementLawnEdge,pavementPlan}=require('../app/chater-site-plan.ts');
const T=require('three'),{terrainHeight}=require('../app/city-model.ts'),{createChaterGarden,chaterWorld}=require('../app/chater-garden.ts'),{PLAZA_STAIR:E}=require('../app/chater-plaza-edge.ts'),environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json'));
const garden=createChaterGarden((x,z)=>terrainHeight(environment,x,z)),ray=new T.Raycaster(),ramp=[],sides=[];garden.root.updateMatrixWorld(true);
garden.root.traverse(o=>{if(o.isMesh){if(o.name==='Chater_south_ramp_grey_granite')ramp.push(o);if(o.name==='Chater_south_ramp_closed_sides')sides.push(o);}});
assert.equal(ramp.length,1);assert.equal(sides.length,1);assert.equal(ramp[0].material.side,T.FrontSide);assert.equal(sides[0].material.side,T.FrontSide);
assert.equal(ramp[0].material.color.getHex(),0x777c7d);assert.equal(ramp[0].material.map,null);
function height(u,v){const[x,z]=chaterWorld(u,v);return garden.height(x,z,5.65);}
function down(u,v){const[x,z]=chaterWorld(u,v);ray.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));return ray.intersectObjects(ramp,false)[0];}
let floorChecks=0,maxFloorError=0,sideChecks=0,upperGapChecks=0;
for(let u=E.left+.15;u<E.right-.1;u+=.29)for(let v=E.landing+.03;v<E.street;v+=.23){const hit=down(u,v);assert(hit,`Ramp hole at ${u},${v}`);const error=Math.abs(hit.point.y-height(u,v));maxFloorError=Math.max(maxFloorError,error);assert(error<.0015,JSON.stringify({u,v,error}));const[x,z]=chaterWorld(u,v);assert(garden.canWalk(x,z,height(u,v)+.85));floorChecks++;}
const C=Math.cos(.278),S=Math.sin(.278);
for(const[u,sign]of [[E.left,-1],[E.right,1]])for(let v=E.landing+.05;v<E.street-.05;v+=.18){
 const top=height(u-sign*.001,v),[x,z]=chaterWorld(u+sign*.8,v);ray.set(new T.Vector3(x,top-.08,z),new T.Vector3(-sign*C,0,-sign*S));const h=ray.intersectObjects(sides,false)[0];assert(h&&h.distance<1,`Side skirt hole at ${u},${v}`);sideChecks++;
 if(v>55&&v<57.1){const[x,z]=chaterWorld(u-sign*.8,v);ray.set(new T.Vector3(x,(5.65+top)/2,z),new T.Vector3(sign*C,0,sign*S));const h=ray.intersectObjects(sides,false)[0];assert(h&&h.distance<1,`Upper plaza retaining gap at ${u},${v}`);upperGapChecks++;}
}
for(const u of [E.left+.1,(E.left+E.right)/2,E.right-.1]){assert(Math.abs(height(u,E.landing)-height(u,E.landing-.005))<.002);assert(Math.abs(height(u,E.street)-height(u,E.street+.005))<.002);}
// The lawn tip becomes pavement. Cast against the assembled replacement mesh
// to ensure its new curved footprint contains no remaining grass cut-out holes.
const pavement=[];garden.root.traverse(o=>{if(o.isMesh&&o.name==='Chater_curved_sidewalk_pavers')pavement.push(o);});
function edgeV(line,u){for(let i=1;i<line.length;i++){const a=line[i-1],b=line[i];if(a[0]<=u&&u<=b[0])return a[1]+(b[1]-a[1])*(u-a[0])/(b[0]-a[0]);}}
let reclaimedCornerChecks=0;for(let u=-59.5;u<-35;u+=.65){const old=edgeV(pavementInner,u),next=edgeV(pavementLawnEdge,u);if(old-next<.05)continue;for(const f of [.2,.5,.8]){const v=next+(old-next)*f,[x,z]=chaterWorld(u,v);assert(pavementPlan.contains(u,v));ray.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));const hit=ray.intersectObjects(pavement,false)[0];assert(hit,`Reclaimed corner gap ${u},${v}`);assert(Math.abs(hit.point.y-height(u,v))<.007);assert(garden.canWalk(x,z,height(u,v)+.85));reclaimedCornerChecks++;}}
assert(reclaimedCornerChecks>80);
// Screen rays from the reported blue seams used to pass straight through the
// garden to the sea. Check the assembled single-sided geometry, not just the
// walking-height sampler or the ramp's own narrow cheeks.
const closedEdges=[];garden.root.traverse(o=>{if(o.isMesh&&['Chater_continuous_grounded_paving_edges','Chater_white_sloping_pool_shore','Chater_planter_tip_closed_soil_edges'].includes(o.name))closedEdges.push(o);});
let obliqueSeamChecks=0;const origin=new T.Vector3(158,8.5,593);
const seamSurfaces=closedEdges.slice();garden.root.traverse(o=>{if(o.isMesh&&o.name==='Chater_plaza_200x100_running_bond')seamSurfaces.push(o);});
for(const target of [[152.91119297406618,0,571.0396372817103],[172.71651677137112,0,572.7248066618722],[187.47590755133876,0,557.2275156371109]]){ray.set(origin,new T.Vector3(...target).sub(origin).normalize());const hit=ray.intersectObjects(seamSurfaces,false)[0];assert(hit&&hit.point.y>4.1,`Visible sea seam still open toward ${target}`);obliqueSeamChecks++;}
// The final oblique screenshot exposed another narrow slit at the planter's
// rounded end: its coarse soil triangles sat above the analytical edge grade.
for(const target of [[148.21677680554146,0,570.1871682895796],[150.17887757481427,0,569.7478021300898],[150.19982284767522,0,569.8189595367462],[151.24725550739265,0,569.5861836640735],[151.26551684672896,0,569.6592620083923],[152.34479907666784,0,569.3422714089379],[152.36022395499978,0,569.4178197848303],[152.37555713773128,0,569.4929190515926],[153.52063400303913,0,569.2422791954984]]){ray.set(origin,new T.Vector3(...target).sub(origin).normalize());const hit=ray.intersectObjects(closedEdges,false)[0];assert(hit&&hit.point.y>4.5,`Planter tip exposes sea toward ${target}`);obliqueSeamChecks++;}
assert(upperGapChecks>15);console.log(JSON.stringify({reclaimedCornerChecks,rampFloorChecks:floorChecks,maxFloorError,outwardSingleSidedWallChecks:sideChecks,upperPlazaGapChecks:upperGapChecks,top:height(-30.4,E.landing),base:height(-30.4,E.street),greyMaterial:ramp[0].material.name}));
console.log(JSON.stringify({obliqueSeamChecks,closedEdgeMeshes:closedEdges.length}));




