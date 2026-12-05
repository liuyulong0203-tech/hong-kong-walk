const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{HENDERSON_LOWER_CORE:C,HENDERSON_LOWER_OPENINGS:doors,hendersonLowerCoreBlocked,hendersonLowerCoreMullions,buildHendersonLowerCore}=require('../app/henderson-lower-lobby.ts');
const core=buildHendersonLowerCore();core.updateMatrixWorld(true);
const ray=new T.Raycaster(),cast=(x,y,z0,z1)=>{ray.set(new T.Vector3(x,y,z0),new T.Vector3(0,0,Math.sign(z1-z0)));ray.far=Math.abs(z1-z0);return ray.intersectObjects(core.children,false)[0];};
const stations=hendersonLowerCoreMullions().filter(p=>Math.abs(p.z-C.front)<1e-6).map(p=>p.x);
assert.equal(doors.length,4);assert.equal(core.userData.doors.length,4);
assert.equal(core.children.filter(o=>o.name==='Henderson_open_entry_door_glass').length,8);
assert(!core.children.some(o=>o.name.includes('escalator_entry')));
let passageRays=0,bodySamples=0,closedBayRays=0;
for(const door of doors){
 assert.equal(door.axis,'z');assert.equal(door.at,C.front);assert.equal(door.top,4.4);
 for(const x of[door.min,door.max,(door.min+door.max)/2])assert(stations.some(s=>Math.abs(s-x)<1e-7),'jambs and double-door split must align with existing glass stations');
 const width=door.max-door.min;assert(width>2.4&&width<2.6);
 for(const x of[door.min+.4,(door.min+door.max)/2,door.max-.4]){
  for(const y of[.15,.85,1.8,3.8]){assert(!cast(x,y,C.front+1,C.front-1.6),'glass, mullion, sill or leaf blocks an entrance');passageRays++;}
  for(let z=C.front+.4;z>C.front-1.6;z-=.08){assert(!hendersonLowerCoreBlocked(x,z,.85),'ground body blocked through usable doorway');bodySamples++;}
 }
 const mid=(door.min+door.max)/2;
 assert(cast(mid,4.7,C.front+.3,C.front-.3),'fixed transom must remain above each door');
 assert(hendersonLowerCoreBlocked(door.min+.1,C.front,.85),'door jamb body clearance cannot be bypassed');
 assert(hendersonLowerCoreBlocked(door.min+.045,C.front-.6,.85),'open leaf must retain collision');
}
// Closing the old single door leaves glazing between the two central pairs.
for(const x of[0,...doors.slice(1).map((o,i)=>(doors[i].max+o.min)/2)])for(const y of[.5,1.8,3.5]){
 assert(cast(x,y,C.front+.3,C.front-.3),'solid bay lacks glass');assert(hendersonLowerCoreBlocked(x,C.front,.85));closedBayRays++;
}
console.log(JSON.stringify({fourEntrances:'passed',doors:4,openLeaves:8,passageRays,bodySamples,closedBayRays,widths:doors.map(o=>o.max-o.min),height:4.4}));
