const fs=require('fs'),assert=require('assert'),root=require('path').resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three');

// Short, separated seed routes exercise the real actor startup without loading
// the city. Only the first seed has a valid physical lane. The other successful
// route plans supply enough donors to exhaust every failed actor's search.
const modes=['legal','no-plan','two-fallbacks','home-path',...Array(8).fill('blocked-placement')];
const roads=modes.map((mode,i)=>({name:'seed-'+i,loop:false,trafficTarget:1,p:[[1000,5,1000+i*30],[1012,5,1000+i*30]],...(mode==='home-path'?{trafficGroup:'seed-'+i,spawnPaths:Array.from({length:10},()=>[[1000,5,1000+i*30],[1200,5,1000+i*30]])}:{} )}));
const life=require('../app/city-life.ts').createCityLife({roads,walks:[],trams:[],tracks:[]},[]);
const seeded=life.drivableVehicles();assert.equal(seeded.length,modes.length);
const calls=new Map(),byWidth=new Map(),authored=new Map();
for(const actor of seeded){
  // Distinct plausible widths identify the actor at the public planner boundary;
  // no replacement or instrumented copy of connectRoaming is used.
  actor.width=1.7+actor.id*.01;byWidth.set(actor.width,actor.id);
  authored.set(actor.id,{position:actor.position.toArray(),yaw:actor.yaw});
}
const journey=id=>{
  const p=roads[id].p.map(p=>p.slice()),from={id:id*2,p:p[0]},to={id:id*2+1,p:p[1]};
  return {p,gates:[],length:12,end:{from,to,edge:{a:from,b:to,width:8,length:12,p,stations:[0,12],forward:true,backward:true}}};
};
life.setVehicleWorldClear(body=>Math.abs(body.z-1000)<.01);
const result=life.connectRoaming({
  plan(p,yaw,width,length,random,walking){
    assert.equal(walking,false);const id=byWidth.get(width);assert.notEqual(id,undefined);
    const list=calls.get(id)??[];list.push({p:p.slice(),yaw});calls.set(id,list);
    if(modes[id]==='no-plan'||modes[id]==='home-path')return undefined;
    if(modes[id]==='two-fallbacks'&&list.length===1)return undefined;
    return journey(id);
  },
  stopDistance:()=>Infinity,stats:()=>({}),
});
assert.deepEqual(result.failedSpawns,[...Array(modes.length-1)].map((_,i)=>i+1));
assert.equal(result.verifiedSpawns,1,'the physically valid seed remains placed');
assert.equal(calls.get(0).length,1,'a legal seed needs no fallback search');
for(let id=1;id<modes.length;id++)assert.equal(calls.get(id).length,modes[id]==='home-path'?512:8,modes[id]+' shares its plan budget across initial and fallback passes');
assert.equal(life.root.userData.trafficInitialPlanning.attempts,1+(modes.length-2)*8+512);
assert.equal(life.root.userData.trafficInitialPlanning.maxPerVehicle,8);
assert.equal(life.root.userData.trafficInitialPlanning.maxHomePerVehicle,512,'verified home-road seeds retain the larger local search budget');
// The second actor never obtains a route, whereas the third obtains one in the
// first donor pass, rejects its physical placement, and consumes its remaining
// budget in the final donor pass. The home-road actor searches both headings.
assert(calls.get(2)[1].p[2]!==authored.get(2).position[2],'first donor fallback must actually be exercised');
assert(calls.get(2).slice(2).some(call=>call.p[2]!==authored.get(2).position[2]),'final donor fallback must actually be exercised');
assert(Math.abs(calls.get(3)[2].yaw-calls.get(3)[1].yaw-Math.PI)<1e-9,'home-road search exercises both directions without resetting its budget');

const snapshots=life.debugSnapshot();
assert.deepEqual(life.drivableVehicles().map(a=>a.id),[0]);
for(const failed of snapshots.filter(a=>a.id!==0)){
  assert(failed.dormant&&failed.parked&&failed.waiting,'an exhausted search is dormant and stationary');
  assert.equal(failed.speed,0);assert.equal(failed.journeyLength,undefined);
  assert.deepEqual(failed.position,authored.get(failed.id).position,'rejected candidates must not alter the authored pose');
  assert.equal(failed.yaw,authored.get(failed.id).yaw);
  assert.equal(life.takeVehicle(failed.id),null,'dormant cars cannot be entered');
  const [x,y,z]=failed.position;
  assert.equal(life.nearestVehicle({x,y,z}),undefined,'interaction queries ignore dormant cars');
  assert(life.canOccupyPlayer(x,y,z),'dormant cars cannot obstruct walking');
  assert(life.clearVehicle({id:0},x,y,z,0),'dormant cars cannot obstruct driving');
  assert.equal(life.roofAt(x,z,y+5),undefined,'dormant cars cannot provide invisible roof collision');
}
// Force one normal render update: previously drawn seed instances and shadows
// must disappear, not merely be removed from drivableVehicles().
life.setPaused(true);life.update(0,new T.Vector3(1006,15,1150));
assert.equal(life.stats().visible,1,'only the verified vehicle retains a render instance');
assert.equal(life.root.getObjectByName('Vehicle_contact_shadows').count,1,'failed spawn shadows are removed too');
assert(life.takeVehicle(0),'the valid seed remains drivable');
console.log(JSON.stringify({status:'passed',seeded:modes.length,verified:result.verifiedSpawns,dormant:result.failedSpawns.length,planningCalls:life.root.userData.trafficInitialPlanning.attempts,maxDonorPlans:Math.max(...[...calls].filter(([id])=>modes[id]!=='home-path').map(([,c])=>c.length)),maxHomePlans:calls.get(3).length,fallbacks:['unassigned donors','home-road headings','rejected-placement donors']}));
