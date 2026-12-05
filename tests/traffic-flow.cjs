const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts'),{bodiesOverlap}=require('../app/walk-collision.ts');
const results=[];
for(const fps of [20,60])for(const scenario of ['queue','crossing','merge','overpass','four-way','signals']){
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),cars=life.drivableVehicles(),Route=cars[0].route.constructor,view=new T.Vector3(400,14,600);
 assert.equal(cars.length,6);
 if(scenario==='signals')life.connectRoaming({plan:position=>{const p=[position,[position[0],position[1],position[2]+1000]];return {p,length:1000,gates:[],end:{to:{p:p[1]}}};},stopDistance:(j,s,time)=>time<18&&j.redStop!==undefined?Math.max(0,j.redStop-s):Infinity});
 for(let i=0;i<cars.length;i++){
  const a=cars[i],lane=i%2,rank=Math.floor(i/2),gap=15*rank;
  let p;
  if(scenario==='four-way'){const extra=Math.floor(i/4)*15;p=i%4===0?[[398,6,585-extra],[398,6,1100]]:i%4===1?[[385-extra,6,602],[1100,6,602]]:i%4===2?[[402,6,615+extra],[402,6,100]]:[[415+extra,6,598],[100,6,598]];}
  else if(scenario==='queue')p=[[400,6,585-i*13],[400,6,1100]];
  else if(scenario==='crossing'||scenario==='overpass'||scenario==='signals')p=lane?[[385-gap,scenario==='overpass'?16:6,600],[1100,scenario==='overpass'?16:6,600]]:[[400,6,585-gap],[400,6,1100]];
  else {p=lane?[[365-gap,6,600],[385,6,600],[393,6,604],[399,6,611],[400,6,620],[400,6,1100]]:[[400,6,585-gap],[400,6,1100]];}
  a.route=new Route({p,loop:false,trafficTarget:6});a.journey={p,length:a.route.length,gates:[],end:{to:{p:p.at(-1)}}};a.s=0;a.position.fromArray(p[0]);a.yaw=Math.atan2(p[1][0]-p[0][0],p[1][2]-p[0][2]);a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));a.baseSpeed=a.speed=8;a.push=undefined;if(scenario==='signals'&&!lane)a.journey.redStop=600-p[0][2]-7;
 }
 let overlaps=0,pushes=0,stoppedTicks=0,minProgress=Infinity;
 // A stopped leader forms a queue, then normal driving resumes. This runs the
 // real city-life update/contact solver rather than a standalone mock driver.
 for(let tick=0;tick<fps*55;tick++){
  if(scenario==='queue')cars[0].baseSpeed=tick<fps*12?0:8;
  life.setSignalTime(tick/fps);life.update(1/fps,view);
  if(scenario==='signals'&&tick===fps*17){for(let i=0;i<cars.length;i++)assert(i%2?cars[i].position.x>450:cars[i].position.z<594,'Red signals must release the cross traffic reservation');}
  for(let i=0;i<cars.length;i++){
   const a=cars[i];if(a.push&&Math.hypot(a.push.x,a.push.z)>.01)pushes++;
   if(a.speed<.1)stoppedTicks++;
   for(let j=i+1;j<cars.length;j++)if(bodiesOverlap({x:a.position.x,y:a.position.y,z:a.position.z,yaw:a.yaw,width:a.width+.5,length:a.length+.5,height:2},{x:cars[j].position.x,y:cars[j].position.y,z:cars[j].position.z,yaw:cars[j].yaw,width:cars[j].width+.5,length:cars[j].length+.5,height:2},.10))overlaps++;
  }
 }
 minProgress=Math.min(...cars.map(a=>a.s));
 assert.equal(overlaps,0,JSON.stringify({fps,scenario,overlaps,cars:life.debugSnapshot()}));
 assert.equal(pushes,0,JSON.stringify({fps,scenario,pushes}));
 assert(minProgress>190,JSON.stringify({fps,scenario,minProgress,cars:life.debugSnapshot()}));
 results.push({fps,scenario,vehicles:cars.length,seconds:55,overlaps,pushes,minProgress,stoppedTicks});
}
// Graph projection can map multiple authored centerline spawns to the same lane
// station. Test the production initial-placement pass against real car bodies.
{
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),p=[[403,6,600],[403,6,800]];
 life.setVehicleWorldClear(b=>b.z>=605);
 const assignment=life.connectRoaming({plan:()=>({p,length:200,gates:[],end:{to:{p:p[1]}}}),stopDistance:()=>Infinity});
 const cars=life.debugSnapshot();assert.equal(assignment.verifiedSpawns,cars.length);
 for(let i=0;i<cars.length;i++){
  assert(cars[i].position[2]>=605);
  for(let j=i+1;j<cars.length;j++)assert(!bodiesOverlap(cars[i].body,cars[j].body,1.1),'Projected cars must not overlap');
 }
 results.push({scenario:'projected-initial-placement',vehicles:cars.length,verified:assignment.verifiedSpawns,overlaps:0});
}
// A continuous arterial queue must eventually yield to a waiting cross street.
{
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),before=life.debugSnapshot(),p=[[410,6,600],[410,6,620]];
 life.setVehicleWorldClear(b=>b.x<405);
 const assignment=life.connectRoaming({plan:()=>({p,length:20,gates:[],end:{to:{p:p[1]}}}),stopDistance:()=>Infinity}),after=life.debugSnapshot();
 assert.equal(assignment.failedSpawns.length,6);for(let i=0;i<after.length;i++)assert.deepEqual(after[i].position,before[i].position,'An unsuccessful initial lane search must roll back its trial poses');
 results.push({scenario:'invalid-projected-placement-rollback',vehicles:6,reportedFailures:6});
}
// A continuous arterial queue must eventually yield to a waiting cross street.
// IDs intentionally put the cross-street car last, so fixed-ID priority fails.
for(const fps of [20,60]){
 const life=createCityLife({roads:[400,420,440].map(x=>({p:[[x,6,500],[x,6,700]],loop:false,trafficTarget:6})),walks:[],trams:[],tracks:[]},[]),cars=life.drivableVehicles(),Route=cars[0].route.constructor,view=new T.Vector3(400,14,600);assert.equal(cars.length,18);
 for(let i=0;i<cars.length;i++){
  const a=cars[i],p=i===17?[[377,6,600],[1100,6,600]]:[[400,6,580-i*8],[400,6,1100]];
  a.route=new Route({p,loop:false,trafficTarget:6});a.journey={p,length:a.route.length,gates:[],end:{to:{p:p.at(-1)}}};a.s=0;a.position.fromArray(p[0]);a.yaw=i===17?Math.PI/2:0;a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));a.baseSpeed=a.speed=8;a.push=undefined;
 }
 let crossingAt,overlaps=0,pushes=0;
 for(let tick=0;tick<fps*40;tick++){
  life.update(1/fps,view);if(cars[17].position.x>410&&crossingAt===undefined)crossingAt=tick/fps;
  const snap=life.debugSnapshot();for(let i=0;i<snap.length;i++){if(snap[i].push&&Math.hypot(snap[i].push.x,snap[i].push.z)>.01)pushes++;for(let j=i+1;j<snap.length;j++)if(bodiesOverlap(snap[i].body,snap[j].body,.1))overlaps++;}
 }
 assert.equal(overlaps,0);assert.equal(pushes,0);assert(crossingAt!==undefined&&crossingAt<14,JSON.stringify({scenario:'approach-fairness',fps,crossingAt,final:life.debugSnapshot()}));
 results.push({scenario:'approach-fairness',fps,vehicles:18,seconds:40,crossingAt,overlaps,pushes});
}
// A parked car can legitimately hold its own lane; the queue behind it must not
// reserve an empty crossing that the queued cars cannot currently reach.
{
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),cars=life.drivableVehicles(),Route=cars[0].route.constructor,view=new T.Vector3(400,14,600);
 for(let i=0;i<cars.length;i++){
  const a=cars[i],p=i===5?[[377,6,600],[1100,6,600]]:[[400,6,592-i*10],[400,6,1100]];
  a.route=new Route({p,loop:false,trafficTarget:6});a.journey={p,length:a.route.length,gates:[],end:{to:{p:p.at(-1)}}};a.s=0;a.position.fromArray(p[0]);a.yaw=i===5?Math.PI/2:0;a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));a.baseSpeed=a.speed=8;a.push=undefined;
 }
 life.parkVehicle(cars[0].id,cars[0].position.clone(),cars[0].yaw);
 let overlaps=0,pushes=0;
 for(let tick=0;tick<20*35;tick++){life.update(.05,view);const snap=life.debugSnapshot();for(let i=0;i<snap.length;i++){if(snap[i].push&&Math.hypot(snap[i].push.x,snap[i].push.z)>.01)pushes++;for(let j=i+1;j<snap.length;j++)if(bodiesOverlap(snap[i].body,snap[j].body,.1))overlaps++;}}
 assert.equal(overlaps,0);assert.equal(pushes,0);assert(cars[5].position.x>430,JSON.stringify({scenario:'parked-approach',final:life.debugSnapshot()}));assert.equal(cars[0].position.z,592);
 results.push({scenario:'parked-approach',vehicles:6,seconds:35,crossStreetProgress:cars[5].s,overlaps,pushes});
}
console.log(JSON.stringify({trafficFlow:'passed',results}));

