const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts');
const walks=Array.from({length:460},(_,i)=>({loop:false,p:[[4000,0,4000+i*3],[4300,0,4000+i*3]]}));
walks.push(...[-3,0,3].flatMap(y=>[-1,1].map(sign=>({loop:false,p:[[sign*928,y,1024],[sign*1088,y,1024]]}))));
const life=createCityLife({roads:[],walks,trams:[],tracks:[]},[]);life.setPedestrianGround((_x,y)=>y);life.setPedestrianClear(()=>true);
let comparisons=0,crossedCells=0,largestLocalQuery=0;
function verify(player,dt=0){
  const before=life.debugSnapshot(),expected=before.filter(a=>a.kind==='person'&&!a.dead&&!a.hit&&Math.abs(a.position[1]-player.y)<1.5&&Math.hypot(a.position[0]-player.x,a.position[2]-player.z)<16).map(a=>a.id);
  life.update(dt,new T.Vector3(player.x,player.y+4,player.z-20),player);
  assert.deepEqual(life.debugNearbyWalkers(),expected,'local grid must preserve original actor membership and order');
  const stats=life.stats();largestLocalQuery=Math.max(largestLocalQuery,stats.localWalkerCandidates);assert(stats.localWalkerCandidates<100,'nearby queries exclude thousands of distant actors');
  if(dt){const after=life.debugSnapshot();for(const a of after){const old=before[a.id];if(a.kind==='person'&&(Math.floor(a.position[0]/32)!==Math.floor(old.position[0]/32)||Math.floor(a.position[2]/32)!==Math.floor(old.position[2]/32)))crossedCells++;}}
  comparisons++;
}
const targets=life.debugSnapshot().filter(a=>a.kind==='person'&&a.position[0]<2000);
for(const a of targets.slice(0,24))for(const [dx,dy,dz]of [[0,0,0],[16,0,0],[15.99999,0,0],[16.00001,0,0],[0,1.5,0],[0,1.49999,0],[0,0,16]])verify({x:a.position[0]+dx,y:a.position[1]+dy,z:a.position[2]+dz,radius:.4});
const victim=targets.find(a=>a.position[1]===0);life.shootPedestrian(victim.id,new T.Vector3(1,0,0));life.shootPedestrian(victim.id,new T.Vector3(1,0,0));verify({x:victim.position[0],y:0,z:victim.position[2],radius:.4});assert(!life.debugNearbyWalkers().includes(victim.id),'dead actors are excluded immediately');
// Exact comparison on every frame, including ordinary walkers crossing grid
// boundaries. This catches an index left one frame behind the actor's pose.
for(let i=0;i<180;i++)verify({x:976+(i%90)*.22,y:0,z:1026,radius:.4},.05);
assert(crossedCells>0,'fixture must exercise actors moving between grid cells');
life.update(0,new T.Vector3(976,4,1000));assert.deepEqual(life.debugNearbyWalkers(),[],'no player creates no local neighbours');
const profile=life.stats().phasePerformance;assert.equal(profile.samples,180);for(const key of ['simulationMs','contactsMs','streamMs','instancesMs','totalMs'])assert(Number.isFinite(profile[key])&&profile[key]>=0);assert(Math.abs(profile.totalMs-profile.simulationMs-profile.contactsMs-profile.streamMs-profile.instancesMs)<1e-7,'phase EMAs account for the complete actor update');
console.log(JSON.stringify({status:'passed',population:life.stats().person,comparisons,crossedCells,largestLocalQuery,phasePerformance:profile}));
