const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three');
class Events{constructor(){this.events=new Map();}addEventListener(k,fn){const list=this.events.get(k)||new Set();list.add(fn);this.events.set(k,list);}removeEventListener(k,fn){this.events.get(k)?.delete(fn);}}
global.window=new Events();global.document=new Events();document.hidden=false;document.activeElement=null;document.pointerLockElement=null;
const {createVehicleDriving}=require('../app/vehicle-driving.ts'),{createVehicleDrift}=require('../app/vehicle-drift.ts');
const support={ground:(_x,_z,from,to)=>0<=from+.001&&0>=to-.001?0:null,clear:()=>true};
function session(kind='teslaroadster',jumpSupport=support,clear=(_v,_x,y)=>Math.abs(y)<.001){const canvas=new Events(),keys=new Set(),camera=new T.PerspectiveCamera(60,1,.1,1000),v={id:99,kind,position:new T.Vector3(),yaw:0,pitch:0,speed:0,length:4.7,width:2.1333,wheelbase:2.8294,s:0},drive=createVehicleDriving(camera,canvas,keys,()=>0,clear,()=>0,()=>1,jumpSupport);drive.enter(v);return{drive,v,keys,tick(seconds,fps=60){for(let i=0;i<Math.round(seconds*fps);i++)drive.update(1/fps);},dispose(){drive.dispose();}};}

// A full driver hop uses the airborne clearance callback, not ground contact.
{
 const s=session();s.v.speed=15;s.keys.add('e');s.drive.update(1/60);assert(s.v.jetActive&&s.v.position.y>0);assert(s.v.jetThrust>0);assert(!s.drive.info().drifting);
 const at=s.v.position.clone(),cooldown=s.v.jetCooldown,speed=s.v.speed;s.drive.setInputEnabled(false);s.tick(1);assert(s.v.position.equals(at));assert.equal(s.v.jetCooldown,cooldown);assert.equal(s.v.speed,speed,'pause freezes both jump and acceleration');
 s.drive.setInputEnabled(true);s.tick(.3);assert.equal(s.v.jetThrust,0,'boost ends while the ballistic arc continues');assert(s.v.jetActive);s.keys.add(' ');s.keys.add('a');s.tick(.3);assert(!s.v.drifting&&s.v.slipIntensity===0,'airborne handbrake has no skid feedback');
 s.tick(1);assert(!s.v.jetActive);assert.equal(s.v.position.y,0);s.keys.clear();s.keys.add('e');s.tick(5);assert(!s.v.jetActive,'holding E never repeats automatically');s.keys.delete('e');s.drive.update(1/60);s.keys.add('e');s.drive.update(1/60);assert(s.v.jetActive);
 assert(s.drive.abortJump());assert(!s.v.jetActive&&s.v.position.y===0);assert(s.v.jetCooldown>0);s.drive.resetJump();assert(!s.v.jetActive);s.dispose();
}
{
 const s=session('sedan');s.keys.add('e');s.tick(1);assert.equal(s.v.position.y,0);assert(!s.v.jetActive);s.dispose();
 const low=session('teslaroadster',{...support,clear:(_v,_x,y)=>y<1});low.keys.add('e');low.tick(.1);assert(!low.v.jetActive);assert.equal(low.v.position.y,0);low.dispose();
}

{
 let blocked=false;const s=session('teslaroadster',{...support,clear:()=>!blocked});s.keys.add('e');s.drive.update(.1);assert(s.v.jetActive);blocked=true;
 assert.equal(s.drive.leave(),null,'if recovery is entirely blocked, direct leave refuses to park a floating car');assert(s.drive.active);assert(s.v.jetActive);
 s.drive.resetJump();assert.equal(s.drive.leave(),s.v,'world emergency storage can reset the arc before releasing');s.dispose();
}
const turns=[];
for(const side of['a','d']){
 const s=session();s.v.speed=22;s.keys.add(' ');s.keys.add(side);s.tick(.8);const info=s.drive.info();assert(info.drifting);assert(info.slipIntensity>.15&&info.slipIntensity<=1);assert.equal(info.driftSlip>0,side==='a');assert(Math.abs(info.driftSlip)>.1);
 // Rear axle lies outside the velocity direction while the nose turns inward.
 const rearX=-Math.sin(info.driftSlip)*1.6168;assert.equal(rearX<0,side==='a','tail swings opposite the steering direction');
 const slip=Math.abs(info.driftSlip);s.keys.clear();s.tick(.7);assert(Math.abs(s.drive.info().driftSlip)<slip*.4,'releasing handbrake progressively recovers grip');
 turns.push({side,slip:+slip.toFixed(4),intensity:+info.slipIntensity.toFixed(4)});s.dispose();
}
assert(Math.abs(turns[0].slip-turns[1].slip)<1e-8,'left/right response is symmetric');
for(const [kind,speed] of[['teslaroadster',3],['teslaroadster',-3],['scooter',15],['bus',15]]){
 const s=session(kind);s.v.speed=speed;s.keys.add(' ');s.keys.add('a');s.tick(.5);assert(!s.drive.info().drifting);assert.equal(s.drive.info().slipIntensity,0);s.dispose();
}
{
 const s=session();s.v.speed=22;s.keys.add('a');s.tick(.8);assert(!s.v.drifting);assert.equal(s.v.slipIntensity,0,'normal dry-road turning preserves grip');s.dispose();
 const straight=session();straight.v.speed=22;straight.keys.add(' ');straight.tick(.8);assert(Math.abs(straight.v.speed-14)<1e-8,'straight Space braking retains original 10 m/s² deceleration');assert.equal(straight.v.slipIntensity,0);straight.dispose();
 const hit=session('teslaroadster',support,(_v,_x,_y,z)=>z<3);hit.v.speed=22;hit.keys.add(' ');hit.keys.add('a');hit.tick(.3);assert(hit.v.position.z<3);assert(hit.v.damage>0);assert(!hit.v.drifting&&hit.v.slipIntensity===0,'impact clears drift state');hit.dispose();
 const paused=session();paused.v.speed=22;paused.keys.add(' ');paused.keys.add('a');paused.tick(.5);assert(paused.v.drifting);paused.drive.setInputEnabled(false);assert(!paused.v.drifting&&paused.v.slipIntensity===0);const p=paused.v.position.clone();paused.tick(1);assert(paused.v.position.equals(p));paused.dispose();
}
// Without handbrake, preserve the old dry/wet steering equations exactly.
for(const grip of[1,.72]){
 const drift=createVehicleDrift();drift.prepare('sedan',20,1,false,true,.016);const yaw=.3,travelYaw=.2,steer=.14,distance=.18,dt=.008,wheelbase=2.7;
 const next=yaw+Math.tan(steer)*distance/wheelbase,slip=Math.max(-.45,Math.min(.45,Math.atan2(Math.sin(next-travelYaw),Math.cos(next-travelYaw)))),travel=grip>.99?next:next-slip*Math.exp(-9*grip*dt);
 const result=drift.step(yaw,travelYaw,steer,distance,wheelbase,grip,dt);assert.equal(result.yaw,next);assert.equal(result.travelYaw,travel);
}
console.log(JSON.stringify({status:'passed',turns,scenarios:['real driver E hop','ground/air clearance separation','pause/resume','burst cutoff','no airborne skid','edge and cooldown','abort/reset','normal vehicle E','low ceiling','tail direction','symmetric drift','grip recovery','low/reverse/excluded vehicles','normal steering baseline','straight handbrake','collision reset','pause reset','wet/dry baseline']}));
