const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {findVehicleSummonSpot:find,VEHICLE_SUMMON_LIMITS:limits}=require('../app/vehicle-summon.ts');
const segment=(a,b,width=10)=>({a,b,width,dx:b[0]-a[0],dz:b[2]-a[2],lengthSq:(b[0]-a[0])**2+(b[2]-a[2])**2});
const width=2.1,length=5.2,road=segment([0,5,0],[60,11,0]);
let probes=[];
// A bridge-level caller must probe the road beneath them, not their own height.
const elevated=find({x:24,y:35,z:1},[road],width,length,(x,y,z,yaw)=>{probes.push({x,y,z,yaw});assert(Math.abs(y-(5+x/10))<1e-10);return y+.025;});
assert(elevated);assert(elevated.distance>=4);assert(elevated.y<12);assert(Math.abs(elevated.y-(5+elevated.x/10+.025))<1e-10);
assert.equal(elevated.yaw,Math.PI/2);
const all=[];assert.equal(find({x:0,y:8,z:0},[road],width,length,(x,y,z,yaw)=>{all.push({x,y,z,yaw});return null;}),null);
assert(all.length>0);
for(const p of all){
 assert(p.x-length/2>=limits.endClearance-1e-9,'rear extremity is inside the segment');
 assert(p.x+length/2<=60-limits.endClearance+1e-9,'front extremity is inside the segment');
 assert(Math.abs(p.z)+width/2<=road.width/2-limits.edgeClearance+1e-9,'full width stays inside the road');
}
// Reversed and oblique segments retain the same physical footprint constraints.
for(const road of [segment([60,11,0],[0,5,0]),segment([30,6,50],[0,3,10])]){
 const n=Math.sqrt(road.lengthSq),anchor={x:road.a[0],y:40,z:road.a[2]};let checked=0;
 assert.equal(find(anchor,[road],width,length,(x,y,z,yaw)=>{
  checked++;assert.equal(yaw,Math.atan2(road.dx,road.dz));
  const station=((x-road.a[0])*road.dx+(z-road.a[2])*road.dz)/n;
  assert(station-length/2>=limits.endClearance-1e-9);assert(station+length/2<=n-limits.endClearance+1e-9);
  assert(Math.abs(y-(road.a[1]+(road.b[1]-road.a[1])*station/n))<1e-9);return null;
 }),null);assert(checked>0);
}
let narrowCalls=0;
assert.equal(find({x:0,y:5,z:0},[segment([0,5,0],[60,5,0],2.2),segment([0,5,0],[5,5,0])],width,length,()=>{narrowCalls++;return 5;}),null);
assert.equal(narrowCalls,0,'narrow or short roads are rejected before support queries');
let lastDistance=-Infinity;
find({x:20,y:5,z:5},[road,segment([0,5,22],[60,5,22])],width,length,(x,y,z)=>{const d=Math.hypot(x-20,z-5);assert(d>=lastDistance);lastDistance=d;return null;});
const snapshot=JSON.stringify(road);find({x:15,y:5,z:4},[road,road],width,length,()=>0);assert.equal(JSON.stringify(road),snapshot,'road data is immutable');
const zero=find({x:15,y:5,z:4},[road],width,length,()=>0);assert(zero);assert.equal(zero.y,0,'sea-level support is valid');
assert.equal(find({x:0,y:5,z:0},[segment([300,5,0],[360,5,0])],width,length,()=>5),null);
assert.equal(find({x:0,y:5,z:0},[road],width,length,()=>NaN),null);
const many=Array.from({length:2000},(_,i)=>segment([-100,5+i/1000,i%35],[100,5+i/1000,i%35]));let calls=0;
find({x:0,y:5,z:0},many,width,length,()=>{calls++;return null;});assert(calls>0&&calls<=limits.maxCandidates);
assert.equal(find({x:NaN,y:5,z:0},[road],width,length,()=>{throw Error('must not validate');}),null);
console.log(JSON.stringify({vehicleSummon:'passed',highAnchorRoadY:elevated.y,footprintProbes:all.length,maxValidationCalls:calls,limits}));
