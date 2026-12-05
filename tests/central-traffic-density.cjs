const fs=require('fs'),assert=require('assert'),root=require('path').resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f));
const makeDensity=require('../app/traffic-road-density.ts').createTrafficRoadDensity;
const ledger=makeDensity([{p:[[0,0,0],[40,0,0]],loop:false,width:8,trafficGroup:'street',trafficTarget:2},{p:[[0,9,0],[40,9,0]],loop:false,width:8,trafficGroup:'bridge',trafficTarget:2}]);
for(let i=0;i<5;i++)ledger.add({x:10+i*5,y:0,z:0});
assert.equal(ledger.at({x:10,y:9,z:0}),'bridge','elevated roads have independent budgets');
assert(!ledger.canAdmit('street'),'a full road cannot seed a sixth car');
assert(ledger.routeCost([[0,0,0],[20,0,0]],undefined)>ledger.routeCost([[0,9,0],[20,9,0]],undefined),'routing prefers the road with spare capacity');
ledger.transfer('street','bridge');assert.equal(ledger.count('street'),4);assert.equal(ledger.count('bridge'),1);
assert(ledger.canAdmit('street'),'vacated capacity permits another car');
const data=read('central-detail.json'),env=read('environment.json'),activity=read('activity-paths.json'),junctions=read('junctions.json');
const layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};});
require('../app/garden-road-flyover.ts').configureGardenRoadFlyover(data,env,activity,layers);
require('../app/boc-lippo-flyover.ts').configureBocLippoFlyover(data,env,activity,layers);
const density=require('../app/central-traffic-density.ts').configureCentralTrafficDensity(activity,env);
const groupRoutes=activity.roads.filter(r=>r.trafficGroup);assert(groupRoutes.length>100);for(const r of groupRoutes)assert(r.trafficTarget>=2&&r.trafficTarget<=5);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=require('../app/central-detail.ts').createCentralDetail(data,env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();
const road=require('../app/road-surface.ts').createRenderedRoadSurface(layers),contact=require('../app/vehicle-surface-contact.ts').vehicleSurfaceContact;
const surface=(x,z,y)=>{const r=road.height(x,z,y),b=detail.drivableHeight(x,z,y);if(b!==undefined&&(r===undefined||b>=r-.08))return b;if(r!==undefined&&Math.abs(r-y)<2)return r+.025;return null;};
const bodyClear=b=>contact(b.x,b.z,surface(b.x,b.z,b.y)??b.y,b.yaw,b.width,b.length,surface,(x,z,h)=>detail.canWalk(x,z,h+.8)&&detail.vehicleHeadroomClear(x,z,h,b.height));
const net=require('../app/city-roaming.ts').createCityRoaming(env.roads,[],junctions,(x,z,y,yaw,width,length)=>bodyClear({x,y,z,yaw,width:width+.5,length:length+.5,height:length>7?4.8:1.9}),()=>true);
const life=require('../app/city-life.ts').createCityLife({roads:groupRoutes,walks:[],trams:[],tracks:[]},[]);
life.setVehicleGround(surface);life.setVehicleWorldClear(bodyClear);
assert(life.root.userData.trafficDensity.roads.every(r=>r.count===r.target),'all road seed budgets are fulfilled');
console.log('SEED',JSON.stringify({density,actual:life.drivableVehicles().length}));
const started=Date.now(),routing=life.connectRoaming(net);console.log('ROUTING',Date.now()-started,JSON.stringify({...routing,failedSpawns:routing.failedSpawns.length}));
const before=life.debugSnapshot();fs.writeFileSync(root+'/../../work/traffic98-initial.json',JSON.stringify({density,routing,cars:before}));
const initialCoverage=life.trafficDensity(),initialActive=before.filter(a=>!a.dormant),lastPositions=new Map(before.map(a=>[a.id,a.position])),lastMoved=new Map(before.map(a=>[a.id,0])),generations=new Map(before.map(a=>[a.id,a.generation])),travelled=new Map(before.map(a=>[a.id,0])),view=new T.Vector3(250,15,550);
assert.equal(initialCoverage.overCapacity,0,'spawn admission preserves the five-car cap');assert(initialActive.length>=206,'verified spawn coverage must not regress');assert(initialCoverage.covered>=65,'at least the existing supported roads retain their minimum fleet');
let moved=new Set(),contacts=0,peakRoadCount=0,maxStep=0,streamedJumps=0;const overlap=require('../app/walk-collision.ts').bodiesOverlap;
for(let tick=0;tick<20*140;tick++){
 life.setSignalTime(tick/20);life.update(.05,view,null,undefined,true);
 if(tick%20===0){const cars=life.debugSnapshot().filter(a=>!a.dormant),lifecycle=life.trafficLifecycle();assert(cars.length<=lifecycle.capacity,'streaming cannot increase the verified population budget');
  for(let i=0;i<cars.length;i++){const car=cars[i],previous=lastPositions.get(car.id);let delta=Math.hypot(car.position[0]-previous[0],car.position[2]-previous[2]);
   if(car.generation!==generations.get(car.id)){const event=lifecycle.events.find(e=>e.kind==='spawn'&&e.id===car.id&&e.generation===car.generation);assert(event,'every relocation has a lifecycle event');for(const p of[event.from,event.to])assert(Math.hypot(p[0]-view.x,p[2]-view.z)>250,'both recycle endpoints must be outside the protected view');assert(event.roadCount<=5,'stream admission cannot overfill the destination');delta=0;streamedJumps++;lastMoved.set(car.id,tick/20);generations.set(car.id,car.generation);}
   maxStep=Math.max(maxStep,delta);if(delta>.3)lastMoved.set(car.id,tick/20);lastPositions.set(car.id,car.position);travelled.set(car.id,travelled.get(car.id)+delta);if(travelled.get(car.id)>15)moved.add(car.id);
   for(let j=i+1;j<cars.length;j++)if(Math.hypot(car.position[0]-cars[j].position[0],car.position[2]-cars[j].position[2])<15&&overlap(car.body,cars[j].body,.1))contacts++;
  }const live=life.trafficDensity();peakRoadCount=Math.max(peakRoadCount,...live.roads.map(r=>r.count));if(tick%200===0)console.log('TICK',tick/20,moved.size,cars.filter(a=>a.waiting).length,'covered',live.covered,'recycled',lifecycle.spawned);
 }
}
const after=life.debugSnapshot(),finalCoverage=life.trafficDensity(),stalled=after.filter(a=>!a.dormant&&139-lastMoved.get(a.id)>60);fs.writeFileSync(root+'/../../work/traffic98-final.json',JSON.stringify(after));
const lifecycle=life.trafficLifecycle(),report={centralTraffic:'audit',durationSeconds:140,density,active:initialActive.length,finalActive:after.filter(a=>!a.dormant).length,initialCovered:initialCoverage.covered,initialEmpty:initialCoverage.empty,initialPartial:initialCoverage.roads.filter(r=>r.count===1).length,unsupportedRoads:initialCoverage.roads.filter(r=>!r.count),finalCovered:finalCoverage.covered,finalEmpty:finalCoverage.empty,overfull:finalCoverage.roads.filter(r=>r.count>5),peakRoadCount,moved:moved.size,maxOneSecondDisplacement:maxStep,streamedJumps,lifecycle,contacts,dormant:after.filter(a=>a.dormant).length,stalled:stalled.map(a=>({id:a.id,home:a.homeRoad,reason:a.trafficReason,position:a.position})),shortfalls:finalCoverage.roads.filter(r=>r.count<2)};
// This is the reported Henderson / spiral-stair junction. The original bug
// leaves its cross-street queue stationary through two green phases. A normal
// red wait is shorter than 60 seconds, and the protected camera distance keeps
// every car here out of the offscreen population recycling mechanism.
report.hendersonStalled=report.stalled.filter(a=>a.position[0]>235&&a.position[0]<275&&a.position[2]>580&&a.position[2]<620);
for(const event of lifecycle.events){for(const p of[event.from,...event.to?[event.to]:[]])assert(Math.hypot(p[0]-view.x,p[2]-view.z)>250,'every lifecycle endpoint remains offscreen');if(event.kind==='spawn')assert(event.roadCount<=5,'spawn admission must respect the road budget');}
for(const kind of['spawn','retire']){const events=lifecycle.events.filter(e=>e.kind===kind);for(let i=2;i<events.length;i++)assert(events[i].time-events[i-2].time>=1-1e-6,'streaming is bounded to two events of each kind per second');}
report.meetsRequestedDensity=finalCoverage.covered===groupRoutes.length&&peakRoadCount<=5;report.gridlockFree=stalled.length===0;
fs.writeFileSync(root+'/../../work/traffic-density-audit.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,lifecycle:{...lifecycle,events:lifecycle.events.length},stalled:report.stalled.length,unsupportedRoads:report.unsupportedRoads.length,shortfalls:report.shortfalls.length,overfull:report.overfull.length}));
assert.equal(contacts,0,'traffic bodies must remain separated');assert(maxStep<12,'route recovery cannot teleport a visible car');assert(moved.size>=initialActive.length*.95,'at least 95% of verified cars must travel beyond 15 metres');
assert.equal(report.hendersonStalled.length,0,'the Henderson spiral-stair junction must release its queues across successive green phases');
assert(lifecycle.spawned>0&&streamedJumps>0,'the offscreen streaming lifecycle must actually run');assert(peakRoadCount<35&&finalCoverage.covered>18&&stalled.length<44,'streaming must improve on the measured non-streamed congestion baseline');
const playerCar=life.takeVehicle(after.find(a=>!a.dormant).id);assert(playerCar);const held=playerCar.position.clone(),heading=playerCar.yaw,generation=playerCar.streamGeneration??0;for(let i=0;i<40;i++)life.update(.05,view,null,undefined,true);assert(playerCar.position.distanceTo(held)<.0001&&playerCar.yaw===heading&&(playerCar.streamGeneration??0)===generation,'density management must preserve the player-controlled car');life.releaseVehicle();for(let i=0;i<40;i++)life.update(.05,view,null,undefined,true);assert(playerCar.position.distanceTo(held)<.0001,'a car parked by the player cannot be reclaimed');
const wideCamera=new T.OrthographicCamera(-10000,10000,10000,-10000,1,10000);wideCamera.position.set(0,4000,0);wideCamera.lookAt(0,0,0);wideCamera.updateProjectionMatrix();const eventsBefore=life.trafficLifecycle().retired+life.trafficLifecycle().spawned;for(let i=0;i<40;i++)life.update(.05,wideCamera.position,null,wideCamera,true);assert.equal(life.trafficLifecycle().retired+life.trafficLifecycle().spawned,eventsBefore,'visible cars must never be recycled, even far from the camera');
// Regression checks cover supported traffic. Strict acceptance remains separate
// so the unsupported-road / gridlock shortfall can never be mistaken for a pass.
if(process.argv.includes('--strict')){assert(report.meetsRequestedDensity,'every-road 2–5 traffic acceptance remains unmet; inspect traffic-density-audit.json');assert(report.gridlockFree,'persistent queues remain; inspect traffic-density-audit.json');}
console.log('Traffic regression checks passed; requested density acceptance: '+(report.meetsRequestedDensity&&report.gridlockFree?'PASS':'NOT MET'));
