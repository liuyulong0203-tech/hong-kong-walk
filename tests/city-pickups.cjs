const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityPickups}=require('../app/city-pickups.ts');

let allow=false,wall=false;
const events=[];
const system=createCityPickups({
 seeds:[{x:0,y:0,z:0,kind:'health'},{x:5,y:0,z:0,kind:'star'},{x:10,y:0,z:0,kind:'pistol'},{x:0,y:0,z:.5,kind:'star'},{x:99,y:0,z:0,kind:'pistol'}],
 ground:()=>0,
 clear:(x,z,y)=>x<90&&!(wall&&Math.abs(x+.5)<.08),
 collect:(kind,amount)=>{if(!allow)return false;events.push({kind,amount});return true;}
});
const origin=new T.Vector3();
assert.equal(system.stats().staticCount,3);
assert.equal(system.stats().discardedSeeds,2,'duplicate and obstructed seeds must be discarded');
system.update(0,origin);
assert.equal(system.stats().byKind.health,1,'full health must not consume the heart');
assert.deepEqual(system.nearest(origin),{kind:'health',amount:35,distance:0,x:0,y:0,z:0});
assert.equal(system.nearest(new T.Vector3(2,0,0),.5),undefined,'HUD hints respect their search radius');
assert.equal(system.nearest(new T.Vector3(0,1.2,0)),undefined,'HUD hints must not select another floor');
allow=true;
system.update(0,new T.Vector3(0,2,0));
assert.equal(events.length,0,'must not collect from a different floor');
wall=true;system.update(0,new T.Vector3(-1,0,0));
assert.equal(events.length,0,'must not collect through a wall');
wall=false;system.update(0,origin,false);
assert.equal(events.length,0,'hidden system must not collect');
assert.equal(system.nearest(origin),undefined,'hidden pickups must not produce a HUD hint');
system.update(0,origin);
assert.deepEqual(events,[{kind:'health',amount:35}]);
assert.equal(system.stats().byKind.health,0);
assert.equal(system.nearest(origin).kind,'star','a consumed item must disappear from HUD hints');
system.update(59,null);assert.equal(system.stats().byKind.health,0);
system.update(1,null);assert.equal(system.stats().byKind.health,1,'heart respawns at 60 seconds');
system.dropMoney(new T.Vector3(20,0,0),73.3);
system.update(0,new T.Vector3(20,0,0));
assert.deepEqual(events.at(-1),{kind:'money',amount:73});
for(let i=0;i<65;i++)system.dropMoney(new T.Vector3(20+i*.01,0,0),i+1);
assert.equal(system.stats().byKind.money,48,'cash pool must stay bounded');
system.update(74,null);assert.equal(system.stats().byKind.money,48);
system.update(1,null);assert.equal(system.stats().byKind.money,0,'cash expires after 75 seconds');

system.update(0,null,true,new T.Vector3(25,0,0));
assert.equal(system.addSeed({x:25,y:0,z:0,kind:'pistol'}),true,'a clear new spawn accepts a starting pistol');
assert.equal(system.addSeed({x:25.5,y:0,z:0,kind:'pistol'}),false,'runtime seeds use the same spacing rule');
assert.equal(system.addSeed({x:99,y:0,z:0,kind:'pistol'}),false,'runtime seeds reject obstructed ground');
const added=system.root.children.find(o=>o.position.x===25);
assert(added&&added.visible&&added.userData.active,'new seed visibility and availability agree');
system.update(0,new T.Vector3(25,0,0));
assert.deepEqual(events.at(-1),{kind:'pistol',amount:24},'runtime seed participates in the update/collection list');
assert(!added.visible&&!added.userData.active);
system.update(60,null,true,new T.Vector3(25,0,0));assert(added.visible&&added.userData.active,'runtime seed also respawns');

const resources=new Set();
system.root.traverse(o=>{if(o.isMesh){resources.add(o.geometry);for(const m of Array.isArray(o.material)?o.material:[o.material]){resources.add(m);if(m.map)resources.add(m.map);}}});
const counts=new Map();for(const r of resources)r.addEventListener('dispose',()=>counts.set(r,(counts.get(r)||0)+1));
system.dispose();system.dispose();
assert.equal(system.root.children.length,0);
assert.equal(system.nearest(origin),undefined);
assert.equal(system.addSeed({x:35,y:0,z:0,kind:'star'}),false);
for(const r of resources)assert.equal(counts.get(r),1,'shared GPU resources must be disposed exactly once');

// Representative city distribution: count resources and animation/collision
// work, without a timing assertion that depends on the host CPU.
let clearCalls=0;
const seeds=Array.from({length:1148},(_,i)=>({x:(i%34)*25,y:0,z:Math.floor(i/34)*25,kind:['health','star','pistol'][i%3]}));
const city=createCityPickups({seeds,ground:()=>0,clear:()=>{clearCalls++;return true;},collect:()=>false});
assert.equal(city.root.children.length,0,'unobserved startup pickups must not create a whole-city scene subtree');
const centre=new T.Vector3(425,0,425),farView=new T.Vector3(800,0,800);
city.update(0,null,true,farView);const far=city.root.children.find(o=>o.position.x===800&&o.position.z===800);
assert(far);const frozenRotation=far.children[0].rotation.y;
clearCalls=0;city.update(0,centre);
const nearby=city.root.children.filter(o=>o.visible),referencedGeometry=new Set();city.root.traverse(o=>{if(o.isMesh)referencedGeometry.add(o.geometry);});
assert(nearby.length<seeds.length/4,'only pickups near the player should render');
assert.equal(far.parent,null,'far pickups must be detached, not just hidden');
assert(city.stats().candidateChecks<seeds.length/2,'spatial cells must avoid checking every seed');
assert(referencedGeometry.size<12,'hundreds of pickups must share a small geometry set');
const nearIcon=nearby[0].children[0],beforePause={y:nearIcon.position.y,rotation:nearIcon.rotation.y};
city.update(0,centre);
assert.deepEqual({y:nearIcon.position.y,rotation:nearIcon.rotation.y},beforePause,'paused updates must not change animation transforms');
// Reproduce the measured workload: before the change 1196 pickup groups and
// 7461 Object3Ds participated in matrix updates despite only 161 being visible.
for(let frame=0;frame<100;frame++){city.update(1/60,centre);city.root.updateMatrixWorld();city.nearest(centre);}
const frames=2000,began=performance.now();for(let frame=0;frame<frames;frame++)city.update(1/60,centre);const afterUpdate=performance.now();
for(let frame=0;frame<frames;frame++)city.root.updateMatrixWorld();const afterMatrices=performance.now();
for(let frame=0;frame<frames;frame++)city.nearest(centre);const afterNearest=performance.now();
assert.equal(far.children[0].rotation.y,frozenRotation,'far pickups skip animation transforms');
assert(clearCalls<10000,'collision queries must be limited to reachable items, not every city seed');
const afterGeometry=new Set();city.root.traverse(o=>{if(o.isMesh)afterGeometry.add(o.geometry);});assert.deepEqual(afterGeometry,referencedGeometry,'updates must not create more geometry');
let sceneNodes=0,visibleMeshes=0;city.root.traverse(o=>{sceneNodes++;if(o.isMesh)visibleMeshes++;});
const oldVisibleMeshes=nearby.reduce((sum,o)=>sum+(o.userData.kind==='pistol'?8:2),0);
assert(visibleMeshes<oldVisibleMeshes*.7,'merging static gun parts must cut nearby potential draws');
assert(sceneNodes<7461*.15,'only nearby subtrees should participate in matrix updates');
const beforeNoCollector=city.stats().collected,queriesBeforeNoCollector=clearCalls;
city.update(1/60,null,true,centre);
assert.equal(city.root.children.filter(o=>o.visible).length,nearby.length,'driving/flying camera must still cull distant pickups');
assert.equal(city.stats().collected,beforeNoCollector,'a camera cannot collect pickups');
assert.equal(clearCalls,queriesBeforeNoCollector,'no collector means no reach collision queries');
city.update(1/60,null,true,null);
assert.equal(city.root.children.filter(o=>o.visible).length,0,'no collector and no view must hide the entire pickup field');
assert.equal(city.root.children.length,0,'no view must also remove the scene graph traversal cost');
assert.equal(city.nearest(origin),undefined,'hidden field has no nearest HUD pickup');
city.update(0,null,true,farView);assert.equal(far.parent,city.root,'returning to an area must restore its existing pickup model');
// A collected offscreen item must still respawn on time, without being attached
// to the render tree until the camera returns.
let take=true;const timers=createCityPickups({seeds:[{x:0,y:0,z:0,kind:'health'}],ground:()=>0,clear:()=>true,collect:()=>take});
timers.update(0,origin);assert.equal(timers.stats().respawning,1);timers.update(60,null,true,farView);
assert.equal(timers.stats().byKind.health,1);assert.equal(timers.root.children.length,0);
take=false;timers.update(0,origin);assert.equal(timers.nearest(origin).kind,'health');
timers.dropMoney(new T.Vector3(800,0,800),10);assert.equal(timers.stats().byKind.money,1);timers.update(75,null);
assert.equal(timers.stats().byKind.money,0,'offscreen cash must still expire');timers.dispose();
city.dispose();
console.log(JSON.stringify({cityPickups:'passed',checks:['seed validation','HUD nearest','full-health preservation','floor/wall restrictions','hidden-state gating','collection','respawn','money amount','bounded cash pool','expiry','runtime seeds','shared-resource disposal','spatial culling','offscreen timers','material merging'],seeds:seeds.length,nearby:nearby.length,sceneNodes,visibleMeshes,oldVisibleMeshes,sharedGeometries:referencedGeometry.size,frames,updateMs:Math.round(afterUpdate-began),matrixMs:Math.round(afterMatrices-afterUpdate),nearestMs:Math.round(afterNearest-afterMatrices),clearCalls}));
