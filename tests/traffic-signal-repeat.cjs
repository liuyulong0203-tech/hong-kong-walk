const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createCityRoaming}=require('../app/city-roaming.ts');
const arm=(point,out)=>({point,out,width:11,name:'test approach',type:'Main Road'});
const roads=[{p:[[0,0,0],[0,0,50]],width:11}],junction={id:0,center:[0,0,25],signal:true,arms:[arm([0,0,15],[0,-1]),arm([0,0,35],[0,1])]};
const network=(lines,j)=>createCityRoaming(lines,[],{junctions:[j]},()=>true,()=>true);
const net=network(roads,junction),journey=net.plan([2.75,0,8],0,2.08,4.7,()=>.5);
assert(journey&&journey.gates.length>=5,'A shuttle must stop on every return to the same junction, including opposite approaches');
function sample(j,s){let station=0;for(let i=1;i<j.p.length;i++){const a=j.p[i-1],b=j.p[i],d=Math.hypot(b[0]-a[0],b[2]-a[2]);if(station+d>=s){const t=(s-station)/d;return a.map((v,k)=>v+(b[k]-v)*t);}station+=d;}return j.p.at(-1);}
function verifyStops(n,j){
 for(let i=0;i<j.gates.length;i++){
  const gate=j.gates[i],before=gate.s-.1;
  assert(Math.abs(n.stopDistance(j,before,40,false)-.1)<1e-7,'Every visit must stop at red, even after an earlier gate was passed');
  assert.equal(n.stopDistance(j,before,0,false),Infinity,'A green approach must release repeated visits');
  if(i)assert(gate.s-j.gates[i-1].s>5,'One physical passage must not produce adjacent duplicate stop events');
 }
}
verifyStops(net,journey);
const directions=journey.gates.map(g=>Math.sign(sample(journey,g.s+.1)[2]-sample(journey,g.s-.1)[2]));
assert(directions.includes(1)&&directions.includes(-1),'Both travel directions must receive gates');
for(const gate of journey.gates){const z=sample(journey,gate.s)[2];assert(Math.min(Math.abs(z-10.65),Math.abs(z-39.35))<1e-7,'Stop events must stay at their physical approach lines');}

// Overlapping inferred arms can detect one entrance on adjacent path samples.
// Coalesce that passage, while retaining subsequent visits to the same arms.
const duplicate={...junction,arms:junction.arms.flatMap(a=>[a,{...a,point:[a.point[0]-a.out[0]*.08,0,a.point[2]-a.out[1]*.08]}])};
const duplicateJourney=network(roads,duplicate).plan([2.75,0,8],0,2.08,4.7,()=>.5);
assert.deepEqual(duplicateJourney.gates,journey.gates,'Coincident approach detections must retain one event at the earliest stop line');
const point=journey.p[5],vertexJunction={...junction,arms:[arm([0,0,point[2]+4.35],[0,-1])]};
const vertexJourney=network(roads,vertexJunction).plan([2.75,0,8],0,2.08,4.7,()=>.5),vertexS=point[2]-8;
assert.equal(vertexJourney.gates.filter(g=>Math.abs(g.s-vertexS)<1e-7).length,1,'A stop line exactly on a path sample must be recorded once');

const end=journey.p.at(-1),beforeEnd=journey.p.at(-2),continuation=net.plan(end,Math.atan2(end[0]-beforeEnd[0],end[2]-beforeEnd[2]),2.08,4.7,()=>.5,false,journey);
assert(continuation&&continuation.gates.length>=4,'A continued journey must retain every later signal visit');
assert.deepEqual(continuation.p[0],end,'Continuation must preserve the route endpoint');
verifyStops(net,continuation);

const crossRoads=[{p:[[0,0,-35],[0,0,0],[0,0,35]],width:11},{p:[[-35,0,0],[0,0,0],[35,0,0]],width:11}],crossJunction={id:0,center:[0,0,0],signal:true,arms:[arm([0,0,-12],[0,-1]),arm([0,0,12],[0,1]),arm([-12,0,0],[-1,0]),arm([12,0,0],[1,0])]};
let seed=1;const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),crossNet=network(crossRoads,crossJunction),cross=crossNet.plan([2.75,0,-25],0,2.08,4.7,random);
assert(cross&&cross.gates.length>=4);assert.deepEqual([...new Set(cross.gates.map(g=>g.axis))].sort(),[0,1],'Revisiting one junction from a different direction must use that approach signal axis');
for(const gate of cross.gates){assert(Math.abs(crossNet.stopDistance(cross,gate.s-.1,40,false)-.1)<1e-7);assert(crossNet.stopDistance(cross,gate.s-.1,gate.axis===0?0:22,false)>.1,'Each approach must release on its own green phase');}
console.log(JSON.stringify({trafficSignalRepeat:'passed',shuttleVisits:journey.gates.length,continuedVisits:continuation.gates.length,crossJunctionVisits:cross.gates.length,axes:[0,1]}));
