const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createPistolPlay}=require('../app/pistol-play.ts'),{createArcadeState,collectArcadePickup,spendPistolRound,registerPedestrianShot,damagePlayer}=require('../app/arcade-state.ts'),{cityPickupSeeds}=require('../app/pickup-layout.ts');
class Events{constructor(){this.events=new Map();}addEventListener(k,f){if(!this.events.has(k))this.events.set(k,new Set());this.events.get(k).add(f);}removeEventListener(k,f){this.events.get(k)?.delete(f);}send(k,e={}){for(const f of this.events.get(k)||[])f({preventDefault(){},...e});}count(){return [...this.events.values()].reduce((s,a)=>s+a.size,0);}}
global.window=new Events();global.document=new Events();document.hidden=false;
const state=createArcadeState();assert(!spendPistolRound(state));assert.equal(collectArcadePickup(state,'health'),null);assert.equal(collectArcadePickup(state,'star'),null);
damagePlayer(state,47);assert.equal(state.health,53);collectArcadePickup(state,'health');assert.equal(state.health,88);collectArcadePickup(state,'health');assert.equal(state.health,100);
collectArcadePickup(state,'pistol');assert(state.pistolOwned);assert.equal(state.ammo,24);assert(spendPistolRound(state));assert.equal(state.danger,0);registerPedestrianShot(state);assert.equal(state.danger,0);registerPedestrianShot(state,true);assert.equal(state.danger,1);collectArcadePickup(state,'star');assert.equal(state.danger,0);
for(let i=0;i<10;i++)collectArcadePickup(state,'pistol');assert.equal(state.ammo,120);assert.equal(collectArcadePickup(state,'pistol'),null);
collectArcadePickup(state,'money',85);assert.equal(state.money,85);assert.equal(collectArcadePickup(state,'money',NaN),null);
const canvas=new Events(),camera=new T.PerspectiveCamera();camera.position.set(0,1.3,-2);camera.lookAt(0,1.3,30);camera.updateMatrixWorld();
const player={position:new T.Vector3(),aimEquipment(){},waterNozzle(out){return out.set(.2,1.3,.35);}};
let enabled=true,wall=false,barrelWall=false,kills=0,empty=0,alarms=0,hitDirection;
const ray=new T.Ray(),ball=new T.Sphere(new T.Vector3(0,1.3,12),.4),point=new T.Vector3();
const play=createPistolPlay({canvas,camera,player,enabled:()=>enabled,consumeRound:()=>spendPistolRound(state),empty:()=>empty++,alarm(position){assert.strictEqual(position,player.position);alarms++;return false;},hit(id,dir){assert.equal(id,42);kills++;hitDirection=dir.clone();return true;},trace(origin,dir,length){
 if(barrelWall&&length<1)return{distance:.06};
 if(wall&&dir.z>0){const d=(6-origin.z)/dir.z;if(d>=0&&d<=length)return{distance:d};}
 ray.set(origin,dir);const p=ray.intersectSphere(ball,point);if(p&&origin.distanceTo(p)<=length)return{distance:origin.distanceTo(p),person:42};
}});
function frames(n){for(let i=0;i<n;i++)play.update(.05);}
const before=state.ammo;play.setFiring(true);play.update(.016);assert.equal(kills,1);assert.equal(state.ammo,before-1);assert(play.state().shotHit);assert(hitDirection.z>.99);
frames(4);assert.equal(kills,1,'cooldown disallows frame-rate-dependent extra shots');frames(3);assert.equal(kills,2);
enabled=false;play.update(.016);assert(!play.state().shooting);enabled=true;frames(10);assert.equal(kills,2,'opening UI releases held trigger');
wall=true;play.setFiring(true);play.update(.016);play.stop();assert.equal(kills,2,'wall before target blocks the muzzle ray');frames(6);
wall=false;barrelWall=true;play.setFiring(true);play.update(.016);play.stop();assert.equal(kills,2,'wall between torso and barrel blocks corner shots');frames(6);
barrelWall=false;state.ammo=0;play.setFiring(true);play.update(.016);assert.equal(empty,1);assert(!play.state().shooting);assert.equal(kills,2);
state.ammo=4;frames(6);window.send('keydown',{code:'KeyJ',repeat:false});play.update(.016);assert.equal(kills,3);window.send('blur');frames(8);assert.equal(kills,3,'blur clears keyboard fire');
assert.equal(alarms,play.debug().shots,'only actual fired rounds alert the crowd');
play.dispose();assert.equal(window.count()+document.count()+canvas.count(),0,'all input listeners removed');
const seeds=cityPickupSeeds([{p:[[-450,0,0],[450,0,0]]},{p:[[-450,12,0],[450,12,0]]}],()=>true);assert(seeds.some(s=>s.kind==='pistol'));assert(seeds.some(s=>s.kind==='health'));assert(seeds.some(s=>s.kind==='star'));assert(seeds.some(s=>s.y===12));assert.equal(cityPickupSeeds([{p:[[0,0,0],[300,0,0]]}],()=>false).length,0);
console.log(JSON.stringify({status:'passed',scenarios:17,shots:play.debug().shots,citySeeds:seeds.length}));
