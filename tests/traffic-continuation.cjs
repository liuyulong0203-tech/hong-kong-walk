const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts'),{createTrafficFlow}=require('../app/traffic-flow.ts'),{bodiesOverlap}=require('../app/walk-collision.ts');
const fixture=require('./fixtures/henderson-traffic-continuation.json');
const results=[];
for(const fps of[20,60]){
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),cars=life.drivableVehicles(),Route=cars[0].route.constructor;
 let initial=true,preparedAt;
 const journey=p=>({p,length:p.reduce((n,v,i)=>n+(i?new T.Vector3(...v).distanceTo(new T.Vector3(...p[i-1])):0),0),gates:[],end:{to:{p:p.at(-1)}}});
 life.connectRoaming({plan:(position,yaw,width,length,random,walking,previous)=>{
  if(initial)return journey([position,[position[0],position[1],position[2]+1000]]);
  if(previous&&new T.Vector3(...previous.p.at(-1)).distanceTo(new T.Vector3(...fixture.continuation[0]))<.001){preparedAt??=cars[1].route.length-cars[1].s;return journey(fixture.continuation);}
 },stopDistance:()=>Infinity});initial=false;
 for(let i=0;i<cars.length;i++){
  const a=cars[i];if(i>1){a.dormant=true;continue;}
  const {car,route}=fixture.cars[i];a.route=new Route({p:route,loop:false});a.journey=journey(route);a.s=car.s;a.route.sample(a.s,a.position);a.yaw=car.yaw;a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));a.width=car.body.width-.5;a.length=car.body.length-.5;a.speed=car.speed;a.baseSpeed=9.86;a.push=undefined;
 }
 const starts=cars.slice(0,2).map(a=>a.position.clone()),headings=cars.slice(0,2).map(a=>a.yaw),previous=starts.map(p=>p.clone()),travel=[0,0];let contacts=0,maxStep=0;
 // A zero-time prepass must expose the onward path without changing either pose.
 life.update(0,new T.Vector3(250,15,550));
 for(let i=0;i<2;i++){assert(cars[i].position.distanceTo(starts[i])<1e-7,'preparing an onward route cannot relocate a car');assert(Math.abs(cars[i].yaw-headings[i])<1e-7,'preparing an onward route cannot rotate a car');}
 assert(preparedAt>20,'the actual continuation must be prepared before the 25m conflict prediction reaches the old endpoint');
 for(let tick=0;tick<fps*12;tick++){
  life.update(1/fps,new T.Vector3(250,15,550));const snap=life.debugSnapshot().filter(a=>!a.dormant);
  assert.equal(snap.length,2,'the original cars must clear without population recycling');
  assert(!snap.some(a=>a.push),'traffic cannot use collision pushes to escape');
  for(let i=0;i<2;i++){const d=cars[i].position.distanceTo(previous[i]);maxStep=Math.max(maxStep,d);travel[i]+=d;previous[i].copy(cars[i].position);}
  if(bodiesOverlap(snap[0].body,snap[1].body,.1))contacts++;
 }
 assert.equal(contacts,0);assert(maxStep<10/fps+.01,'continuation preserves bounded per-frame displacement');
 assert(travel[0]>25&&travel[1]>35,JSON.stringify({fps,travel,final:life.debugSnapshot().slice(0,2)}));
 assert.equal(life.trafficLifecycle().retired,0);assert.equal(life.trafficLifecycle().spawned,0);
 results.push({scenario:'recorded-henderson-route-boundary',fps,preparedAt,travel,contacts,maxStep});
}
// A car already curving must clear the turn even when an obstacle is farther
// along its exit. The previous turn-box rule incorrectly returned zero here.
{
 const at=d=>{const arc=Math.min(d,6),angle=arc/4,extra=Math.max(0,d-6);return{x:4*(1-Math.cos(angle))+Math.sin(angle)*extra,y:0,z:4*Math.sin(angle)+Math.cos(angle)*extra,yaw:angle,width:1.8,length:4,height:2};};
 const car={id:0,body:()=>at(0),at,parked:()=>false},obstacle={id:1,body:()=>at(20),at:()=>at(20),parked:()=>true};
 const flow=createTrafficFlow();flow.begin([car,obstacle]);const allowance=flow.allowance(car,4);
 assert(allowance>3.9,'an already turning car with 4m physical clearance must continue clearing');
 results.push({scenario:'occupied-turn-clearance',allowance});
}
// An approach held before a blocked turn must not reserve that turn against
// cross traffic which can still use it. Keep the obstacle's collision active.
{
 const at=d=>{const arc=Math.max(0,Math.min(d-6,6)),angle=arc/4,extra=Math.max(0,d-12);return{x:4*(1-Math.cos(angle))+Math.sin(angle)*extra,y:0,z:d<6?d:6+4*Math.sin(angle)+Math.cos(angle)*extra,yaw:angle,width:1.8,length:4,height:2};};
 const car={id:0,body:()=>at(0),at,parked:()=>false},obstacle={id:1,body:()=>at(24),at:()=>at(24),parked:()=>true};
 const crossAt=d=>({x:-15+d,y:0,z:10,yaw:Math.PI/2,width:1.8,length:4,height:2}),cross={id:2,body:()=>crossAt(0),at:crossAt,parked:()=>false};
 const flow=createTrafficFlow();flow.begin([car,obstacle,cross]);const held=flow.allowance(car,20),crossing=flow.allowance(cross,25);
 assert(held<7&&held>4,'the approach must wait before entering the occupied turn');
 assert(crossing>20,'the held approach cannot reserve its unreachable turn');
 assert(flow.sweep(car,25)<24,'the real obstacle remains enforced');
 for(const entered of[.001,.3,.6,.8]){
  const turning={id:0,body:()=>at(6+entered),at:d=>at(6+entered+d),parked:()=>false};
  const movingFlow=createTrafficFlow();movingFlow.begin([turning,obstacle]);
  assert.equal(movingFlow.sweep(turning,4),4);assert.equal(movingFlow.allowance(turning,4),4,'an exit becoming occupied just after turn entry must not freeze the clearing car');
 }
 results.push({scenario:'held-turn-releases-crossing',held,crossing});
}
console.log(JSON.stringify({trafficContinuation:'passed',results}));
