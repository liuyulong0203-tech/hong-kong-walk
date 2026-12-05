const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts');
const camera=new T.PerspectiveCamera(60,1,.1,5000),view=new T.Vector3(400,8,600);
function aim(position){camera.position.copy(position);camera.lookAt(position.x,position.y,position.z+100);camera.updateProjectionMatrix();}
aim(view);
const life=createCityLife({roads:[{p:[[400,6,500],[400,6,850]],loop:false,trafficTarget:8},{p:[[4000,6,4000],[4000,6,4600]],loop:false,trafficTarget:12}],walks:[{p:[[400,6,550],[400,6,750]],loop:false},...Array.from({length:100},(_,i)=>({p:[[4000,6,4000+i*4],[4500,6,4000+i*4]],loop:false}))],trams:[],tracks:[]},[]);
life.setPedestrianGround((_x,y)=>y);life.setPedestrianClear(()=>true);
const start=life.debugSnapshot(),remote=start.filter(a=>a.position[0]>3000);
for(let frame=0;frame<240;frame++)life.update(.05,view,{x:400,y:6,z:600,radius:.4},camera);
const asleep=life.debugSnapshot();
for(const a of remote){assert.deepEqual(asleep[a.id].position,a.position,'remote actors keep their authored pose while asleep');assert.equal(asleep[a.id].s,a.s,'sleeping actors cannot accumulate route distance');}
assert(life.stats().simulationBudget.sleeping>1000,'the full far crowd must sleep');
const target=remote.find(a=>a.kind==='person'),wakeView=new T.Vector3(...target.position).add(new T.Vector3(0,2,-3));aim(wakeView);
life.update(.05,wakeView,{x:target.position[0],y:target.position[1],z:target.position[2]-2,radius:.4},camera);
const woken=life.debugSnapshot()[target.id];
assert(new T.Vector3(...woken.position).distanceTo(new T.Vector3(...target.position))<.2,'12 seconds asleep resume with only one current frame, never a catch-up step');
aim(view);life.update(.05,view,{x:400,y:6,z:600,radius:.4},camera);
assert(life.stats().simulationBudget.stepped<100,'returning to a district must not schedule its entire remote population');

// Six simultaneous exhausted journeys must spread their planning across frames.
// All six cars remain in the exact near-step tier and retain stop-line checks.
const traffic=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),cars=traffic.drivableVehicles();
let initial=true,plans=0;
const journey=p=>({p,length:p.reduce((n,v,i)=>n+(i?new T.Vector3(...v).distanceTo(new T.Vector3(...p[i-1])):0),0),gates:[],end:{to:{p:p.at(-1)}}});
traffic.connectRoaming({plan:(p,_yaw,_width,_length,_random,_walk,previous)=>{plans++;const from=previous?.p.at(-1)??p;return journey([from,[from[0],from[1],from[2]+(initial?1000:100)]]);},stopDistance:(j,s,t)=>t<10&&j.stop!==undefined?Math.max(0,j.stop-s):Infinity,stats:()=>({})});initial=false;
const Route=cars[0].route.constructor;
for(let i=0;i<cars.length;i++){const a=cars[i],p=[[390+i*12,6,590],[390+i*12,6,625]];a.route=new Route({p,loop:false});a.journey=journey(p);a.s=0;a.position.fromArray(p[0]);a.yaw=0;a.forward.set(0,0,1);a.speed=a.baseSpeed=8;}
plans=0;traffic.update(.05,view,null,camera);assert(plans<=12,'three journey preparations permit at most four candidate plans each');assert(traffic.stats().simulationBudget.routePlans<=3);
const signalCar=cars[0];signalCar.journey.stop=signalCar.s+2;signalCar.nextPlanTime=Infinity;
const stop=signalCar.journey.stop;
for(let i=0;i<100;i++){traffic.setSignalTime(i*.05);traffic.update(.05,view,null,camera);}
assert(signalCar.s<=stop+1e-7,'near traffic cannot cross its current red stop line');
traffic.setSignalTime(11);for(let i=0;i<30;i++)traffic.update(.05,view,null,camera);
assert(signalCar.s>stop+.5,'the same nearby car resumes on green');
console.log(JSON.stringify({actorSimulationBudget:'passed',population:start.length,remote:remote.length,wakeStep:new T.Vector3(...woken.position).distanceTo(new T.Vector3(...target.position)),maxPlansPerFrame:3,signals:'red holds; green releases'}));
