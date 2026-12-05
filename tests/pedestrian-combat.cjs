const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts');
const {pedestrianDeath,stepPedestrianDeath,canRespawnPedestrian,pedestrianCorpseVisible}=require('../app/pedestrian-death.ts');

const direction=new T.Vector3(0,0,1),death=pedestrianDeath(direction,0),point={x:0,y:0,z:0},far={x:0,y:2,z:200};
stepPedestrianDeath(death,.8);assert.equal(death.tilt,Math.PI/2,'collapse reaches a lying pose without recovery');
stepPedestrianDeath(death,17);assert(pedestrianCorpseVisible(death));stepPedestrianDeath(death,.3);assert(!pedestrianCorpseVisible(death));
stepPedestrianDeath(death,42);assert(!canRespawnPedestrian(death,point,point,null,false),'nearby camera prevents resurrection');
assert(!canRespawnPedestrian(death,point,far,point,false),'player distance remains checked in detached cameras');
assert(!canRespawnPedestrian(death,point,far,null,true),'visible distant actors cannot pop into view');
assert(canRespawnPedestrian(death,point,far,null,false));

// Use the real instance pool, public ray query and lifecycle, with an isolated
// line of walkers so a hit 65m away cannot accidentally hit an adjacent body.
const life=createCityLife({roads:[{loop:false,trafficTarget:1,p:[[1000,0,960],[1120,0,960]]}],walks:[{loop:false,p:[[1000,0,1000],[1120,0,1000]]}],trams:[],tracks:[]},[]);
life.setPedestrianGround(()=>0);life.setPedestrianClear(()=>true);
const actors=life.debugSnapshot(),target=actors.find(a=>a.kind==='person'),car=life.drivableVehicles()[0],targetPosition=new T.Vector3(...target.position),origin=targetPosition.clone().add(new T.Vector3(0,.91,-65));
assert(!life.clearVehicle(car,...target.position,0),'a live person blocks a stationary vehicle');
assert.equal(life.waterRayHit(origin,direction,16),undefined);
const firstHit=life.waterRayHit(origin,direction,70);assert(firstHit,'a 70m query must expand the former 38m cache');assert.equal(firstHit.person,target.id);
assert.deepEqual(life.shootPedestrian(target.id,direction),{hit:true,killed:false},'the first hit wounds without killing or dropping money');
assert.equal(life.debugSnapshot()[target.id].health,1);assert.equal(life.debugSnapshot()[target.id].dead,null);assert(life.debugSnapshot()[target.id].flinching,'the first bullet starts an immediate visible flinch');
assert.equal(life.waterRayHit(origin,direction,70).person,target.id,'a wounded actor remains shootable');
const second=life.shootPedestrian(target.id,direction),drop=second.drop;assert(second.hit&&second.killed&&drop&&Number.isInteger(drop.money)&&drop.money>=20&&drop.money<=150);assert.deepEqual(drop.position.toArray(),target.position);
assert.deepEqual(life.shootPedestrian(target.id,direction),{hit:false,killed:false},'repeated shots cannot duplicate loot');
assert.equal(life.waterRayHit(origin,direction,70),undefined,'cached candidates immediately exclude dead actors');
assert.deepEqual(life.shootPedestrian(99999,direction),{hit:false,killed:false});assert(life.canOccupyPlayer(...target.position),'dead pedestrians cannot block walking');
assert(life.clearVehicle(car,...target.position,0),'dead pedestrians leave cached vehicle collision candidates immediately');
assert.deepEqual(life.shootPedestrian(car.id,direction),{hit:false,killed:false},'vehicles never enter pedestrian death logic');
assert(!life.illustrationWalkers().some(row=>Math.floor(row[6]/3)===target.id),'dead actors cannot reappear in the illustrated crowd');
const close=targetPosition.clone().add(new T.Vector3(0,2,-8)),camera=new T.PerspectiveCamera(60,1,.1,600);camera.position.copy(close);camera.lookAt(targetPosition.clone().add(new T.Vector3(0,.9,0)));camera.updateMatrixWorld(true);
const tick=(seconds,view,player=null)=>{for(let i=0;i<Math.ceil(seconds/.05);i++)life.update(.05,view,player,camera);};
tick(1,close);let state=life.debugSnapshot()[target.id];assert(state.dead);assert.equal(state.speed,0);assert.deepEqual(state.position,target.position);assert.equal(state.s,target.s,'dead bodies never advance along a route');assert.equal(state.dead.tilt,Math.PI/2);assert(state.dead.visible);
tick(18,close);state=life.debugSnapshot()[target.id];assert(state.dead&&!state.dead.visible,'the corpse disappears after 18s');assert.equal(life.stats().visibleCorpses,0);
tick(43,close);assert(life.debugSnapshot()[target.id].dead,'60s alone cannot respawn a nearby NPC');
const distant=targetPosition.clone().add(new T.Vector3(0,2,-120));camera.position.copy(distant);camera.lookAt(targetPosition);camera.updateMatrixWorld(true);
tick(.1,distant);assert(life.debugSnapshot()[target.id].dead,'a visible NPC cannot reappear even beyond 90m');
camera.lookAt(distant.clone().add(new T.Vector3(0,0,-1)));camera.updateMatrixWorld(true);
tick(.1,distant,{x:targetPosition.x,y:0,z:targetPosition.z,radius:.4});assert(life.debugSnapshot()[target.id].dead,'far camera does not override nearby player');
tick(.1,distant);assert.equal(life.debugSnapshot()[target.id].dead,null,'distant offscreen NPC returns to its existing route');
assert.equal(life.stats().deaths,1);assert.equal(life.stats().pedestrianRespawns,1);
assert.equal(life.debugSnapshot()[target.id].health,2,'respawning fully restores the two-hit health');
assert.deepEqual(life.shootPedestrian(target.id,direction),{hit:true,killed:false});assert(life.shootPedestrian(target.id,direction).drop,'a new life can produce one new drop');assert.deepEqual(life.shootPedestrian(target.id,direction),{hit:false,killed:false});

const walks=[{loop:false,p:[[1000,0,1200],[1240,0,1200]]},{loop:false,p:[[1000,10,1200],[1240,10,1200]]},{loop:false,p:[[1000,0,1400],[1240,0,1400]]}];
const crowd=createCityLife({roads:[],walks,trams:[],tracks:[]},[]);crowd.setPedestrianGround((_x,y)=>y);crowd.setPedestrianClear(()=>true);
const source=new T.Vector3(1120,1.5,1200),before=crowd.debugSnapshot(),nearest=before.filter(a=>a.kind==='person'&&a.position[1]===0&&a.position[2]===1200).sort((a,b)=>Math.abs(a.position[0]-1120)-Math.abs(b.position[0]-1120));
const killed=nearest[0];crowd.shootPedestrian(killed.id,direction);crowd.shootPedestrian(killed.id,direction);
const alarm=crowd.alertGunshot(source);assert(alarm.affected>0&&alarm.scream,'a nearby crowd requests the first scream');
assert.deepEqual(crowd.alertGunshot(source),{affected:0,scream:false},'same-frame gunshots are bounded globally');
const startled=crowd.debugSnapshot().filter(a=>a.panic);assert.equal(startled.length,alarm.affected);
assert(!startled.some(a=>a.id===killed.id),'corpses do not flee or scream');
assert(startled.every(a=>a.position[1]===0&&a.position[2]===1200&&Math.abs(a.position[0]-1120)<=45),'different floors and distant roads do not react');
assert(startled.some(a=>a.panic.direction===-1)&&startled.some(a=>a.panic.direction===1),'the crowd flees in both directions away from the gunshot');
let panicTransitions=0;
const run=(seconds)=>{for(let i=0;i<Math.ceil(seconds/.05);i++){const previous=crowd.debugSnapshot();crowd.update(.05,source);for(const current of crowd.debugSnapshot()){const prior=previous[current.id];if(prior.panic&&!current.panic&&!current.dead){panicTransitions++;assert(Math.hypot(...current.position.map((p,i)=>p-prior.position[i]))<.25,'panic expiry rejoins normal walking without snapping to an old route position');}}}};run(1);
let running=0;for(const initial of startled){const current=crowd.debugSnapshot()[initial.id];assert(Math.abs(current.position[0]-1120)>=Math.abs(initial.position[0]-1120),'panicking walkers never run toward the gunshot');if(Math.abs(current.position[0]-initial.position[0])>2&&current.speed>2.8)running++;assert(current.position[0]>=1000&&current.position[0]<=1240&&current.position[2]===1200,'flight remains on its authored walk route');}
assert(running>=2,'unobstructed panicking walkers accelerate beyond normal walking speed');
assert.equal(crowd.alertGunshot(source).scream,false,'repeated gunfire does not restart audio every shot');run(2);
assert(crowd.alertGunshot(source).scream,'a later burst can request another bounded scream');run(11);
assert.equal(crowd.stats().frightenedPedestrians,0,'fear expires after a finite calm interval');
assert(panicTransitions>=startled.length,'both escape directions complete their transition back to normal movement');

const wallLife=createCityLife({roads:[],walks:[{loop:false,p:[[2000,0,1200],[2240,0,1200]]}],trams:[],tracks:[]},[]);wallLife.setPedestrianGround(()=>0);
const wallTarget=wallLife.debugSnapshot().find(a=>a.kind==='person'&&a.position[0]>2080&&a.position[0]<2180),wall=wallTarget.position[0]+1;
wallLife.setPedestrianClear(x=>x<wall);wallLife.alertGunshot(new T.Vector3(wallTarget.position[0]-10,1.5,1200));
for(let i=0;i<80;i++)wallLife.update(.05,new T.Vector3(...wallTarget.position));
assert(wallLife.debugSnapshot()[wallTarget.id].position[0]<wall,'panic sweeps cannot pass through a wall');

// Thousands of distant actors remain indexed but a shot examines a fixed local
// budget. Dense nearby cells also cannot produce an unbounded wave of runners.
const populationWalks=Array.from({length:480},(_,i)=>({loop:false,p:[[4000,0,4000+i*3],[4300,0,4000+i*3]]}));
populationWalks.push(...Array.from({length:140},(_,i)=>({loop:false,p:[[980,0,1000+i*.01],[1040,0,1000+i*.01]]})));
const city=createCityLife({roads:[],walks:populationWalks,trams:[],tracks:[]},[]),burst=city.alertGunshot(new T.Vector3(1010,1.5,1000));
assert(city.stats().person>8000);assert(burst.affected>0&&burst.affected<=96);assert(city.stats().lastAlarmCandidates<=384);
assert.deepEqual(city.alertGunshot(new T.Vector3(1010,1.5,1000)),{affected:0,scream:false});
for(let i=0;i<5;i++){city.update(.05,new T.Vector3(1010,1.5,1000));city.alertGunshot(new T.Vector3(1010,1.5,1000));assert(city.stats().frightenedPedestrians<=96,'successive alarms share a bounded active-runner budget');}
console.log(JSON.stringify({status:'passed',hitsToKill:2,range:70,dropRange:[20,150],corpseSeconds:18,respawnSeconds:60,respawnMinimumDistance:90,panicSeconds:[8,10.4],panicRadius:45,panicHeight:5,population:city.stats().person,examined:city.stats().lastAlarmCandidates,affected:burst.affected,deaths:life.stats().deaths,respawns:life.stats().pedestrianRespawns}));
