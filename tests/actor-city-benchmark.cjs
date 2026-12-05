// Full population, real city graph, CPU-only actor benchmark. No browser or server.
// Usage: node tests/actor-city-benchmark.cjs [--baseline] [--frames=180]
// Baseline source is supplied by the scheduling change author; never use Git
// HEAD here because this checkout contains earlier, uncommitted city changes.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),assert=require('assert');
const root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
const baseline=process.argv.includes('--baseline');
const sourceFile=baseline?path.join(__dirname,'fixtures/city-life-pre-scheduling.txt'):root+'/app/city-life.ts';
const actorSource=fs.readFileSync(sourceFile,'utf8');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(path.normalize(f)===path.normalize(root+'/app/city-life.ts')?actorSource:fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f,'utf8'));
const loadFloats=f=>{const b=fs.readFileSync(root+'/public/city/'+f);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4).slice();};
const started=performance.now(),activity=read('activity-paths.json'),environment=read('environment.json'),central=read('central-detail.json'),junctions=read('junctions.json'),street=read('streetscape.json');
const {terrainHeight}=require('../app/city-model.ts'),ground=(x,z)=>terrainHeight(environment,x,z);
const {configureHendersonBridges,configureHendersonOppositeBridge,configureHendersonCivicLink}=require('../app/henderson-bridge-layout.ts');
require('../app/chater-murray.ts').configureChaterBridges(central,ground);
configureHendersonBridges(central,activity);configureHendersonOppositeBridge(central,activity);configureHendersonCivicLink(central,activity);
require('../app/configure-photo-cleanup.ts').configurePhotoCleanup(central,activity);
const {chaterWorld,createChaterGarden}=require('../app/chater-garden.ts');
for(const stop of street.stops)if(Math.hypot(stop[0]-138,stop[2]-585)<10){const first=stop[0]>138,[x,z]=chaterWorld(first?-54:-59,first?61.95:57.4);stop[0]=x;stop[1]=ground(x,z)+.12;stop[2]=z;stop[3]=first?-.64:-.99;}
activity.walks.push(...central.walks||[],require('../app/central-activity.ts').centralBusIslandWalk(ground));
const chater=createChaterGarden(ground),statue=require('../app/statue-square-landscape.ts').createStatueSquareGarden(ground);
activity.walks.push(...chater.walks,...statue.walks);
const layers=read('road-surfaces.json').layers.map(l=>({...l,p:loadFloats(l.file)}));
require('../app/garden-road-flyover.ts').configureGardenRoadFlyover(central,environment,activity,layers);
require('../app/boc-lippo-flyover.ts').configureBocLippoFlyover(central,environment,activity);
require('../app/boc-front-road.ts').configureBocFrontRoad(central,environment,activity,layers,[],{p:new Float32Array(),edge:new Float32Array()},ground,street);
require('../app/ckc2-spur-removal.ts').removeCkc2EntranceSpur(environment,activity,layers,junctions);
const density=require('../app/central-traffic-density.ts').configureCentralTrafficDensity(activity,environment);
const prepMs=performance.now()-started;
const createAt=performance.now();
const life=require('../app/city-life.ts').createCityLife(activity,read('boat-paths.json'),undefined,street.stops.map(p=>p.slice(0,4).map(Number)));
const createMs=performance.now()-createAt;
// These callbacks deliberately remove world mesh/ground/collision-query costs.
// VehicleGround has (x,z,y), while pedestrian ground has (x,y,z).
life.setVehicleWorldClear(()=>true);life.setVehicleGround((x,z,y)=>y);
life.setPedestrianClear(()=>true);life.setPedestrianRecoveryClear(()=>true);life.setPedestrianGround((x,y,z)=>y);
const networkAt=performance.now();
const network=require('../app/city-roaming.ts').createCityRoaming(environment.roads,activity.walks,junctions,()=>true,()=>true);
const networkMs=performance.now()-networkAt;
const initial=life.debugSnapshot(),vehicleKinds=new Set(['sedan','taxi','suv','bus','ferrari','porsche','lamborghini','harbourgt','mclaren','silverwedge']);
const population={total:initial.length,pedestrians:initial.filter(a=>a.kind==='person').length,vehicles:initial.filter(a=>vehicleKinds.has(a.kind)).length,trams:initial.filter(a=>a.kind==='tram').length,boats:initial.filter(a=>!vehicleKinds.has(a.kind)&&!['person','tram'].includes(a.kind)).length};
assert(population.pedestrians>8500&&population.vehicles>1250,'This must exercise the full city population');
console.log(JSON.stringify({event:'population',mode:baseline?'baseline':'current',sourceSha256:crypto.createHash('sha256').update(actorSource).digest('hex'),population,expected:{pedestrians:8758,vehicles:1346},difference:{pedestrians:population.pedestrians-8758,vehicles:population.vehicles-1346},data:{roads:activity.roads.length,walks:activity.walks.length,roadGraphLines:environment.roads.length},density,prepMs,createMs,networkMs}));
const connectAt=performance.now(),routing=life.connectRoaming(network),connectMs=performance.now()-connectAt;
console.log(JSON.stringify({event:'connected',connectMs,routing:{...routing,failedSpawns:routing.failedSpawns?.length},network:network.stats(),planning:life.root.userData.trafficInitialPlanning}));
// The away location lies on another populated, low-elevation walk network;
// using an empty offscreen location would under-test the activation transition.
const camera=new T.PerspectiveCamera(48,16/9,.3,22000),near=new T.Vector3(250,10,600),away=new T.Vector3(1375,10,-1125);
const dt=1/60,frames=Number(process.argv.find(a=>a.startsWith('--frames='))?.split('=')[1]||180);let tick=0;
const setView=view=>{camera.position.copy(view);camera.lookAt(view.x,view.y,view.z-120);camera.updateProjectionMatrix();camera.updateMatrixWorld();};
const frame=view=>{life.setSignalTime(++tick*dt);const at=performance.now();life.update(dt,view,null,camera);return performance.now()-at;};
const round=n=>Math.round(n*1000)/1000;
const summary=values=>{const v=values.slice().sort((a,b)=>a-b);return {samples:v.length,p50:round(v[Math.floor((v.length-1)*.5)]||0),p95:round(v[Math.ceil((v.length-1)*.95)]||0),max:round(v.at(-1)||0),mean:round(v.reduce((n,x)=>n+x,0)/Math.max(1,v.length))};};
setView(near);life.setPerformanceSampling(true);for(let i=0;i<45;i++)frame(near);
const before=life.debugSnapshot(),times=[],phaseKeys=['simulationMs','contactsMs','streamMs','instancesMs','totalMs'],detailKeys=['preparationMs','vehiclesMs','pedestriansMs','otherMs'];
const phases=Object.fromEntries(phaseKeys.map(k=>[k,[]])),details=Object.fromEntries(detailKeys.map(k=>[k,[]])),budgets=[];
let previous=life.stats().phasePerformance;
for(let i=0;i<frames;i++){
 times.push(frame(near));const stats=life.stats(),current=stats.phasePerformance;
 // The production profile is an EMA. Undo its known alpha to recover the
 // measured per-frame phase costs; detail is sampled once every 16 frames.
 for(const k of phaseKeys)phases[k].push(Math.max(0,previous[k]+(current[k]-previous[k])/.08));
 if(current.detail.samples>previous.detail.samples)for(const k of detailKeys)details[k].push(Math.max(0,previous.detail[k]+(current.detail[k]-previous.detail[k])/.3));
 if(stats.simulationBudget)budgets.push(stats.simulationBudget);previous=current;
 if((i+1)%60===0)console.log(JSON.stringify({event:'progress',frame:i+1,frameMs:summary(times),phase:current,simulationBudget:stats.simulationBudget}));
}
const after=life.debugSnapshot(),finalStats=life.stats();
const moved=after.filter((a,i)=>Math.hypot(a.position[0]-before[i].position[0],a.position[2]-before[i].position[2])>.01);
const active={nonDormant:after.filter(a=>!a.dormant).length,nonDormantVehicles:after.filter(a=>vehicleKinds.has(a.kind)&&!a.dormant).length,dormant:after.filter(a=>a.dormant).length,movedOverMeasuredWindow:moved.length,movedPedestrians:moved.filter(a=>a.kind==='person').length,movedVehicles:moved.filter(a=>vehicleKinds.has(a.kind)).length,within250m:after.filter(a=>!a.dormant&&Math.hypot(a.position[0]-near.x,a.position[2]-near.z)<250).length,visible:finalStats.visible,networkWaiting:finalStats.networkWaiting};
const nearResult={event:'near-result',frames,dt,camera:near.toArray(),frameMs:summary(times),phases:Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,summary(v)])),detail:Object.fromEntries(Object.entries(details).map(([k,v])=>[k,summary(v)])),detailLast:finalStats.phasePerformance.detail,active,budget:budgets.length?Object.fromEntries(Object.keys(budgets[0]).filter(k=>typeof budgets[0][k]==='number').map(k=>[k,summary(budgets.map(b=>b[k]))])):null};
console.log(JSON.stringify(nearResult));
const transitionResults=[];
for(const [name,view,transitionFrames] of [['away',away,720],['return',near,45]]){
 setView(view);const transitionTimes=[];let last=life.debugSnapshot(),maxDisplacement=0,maxNearbyDisplacement=0,maxPedestrianDisplacement=0,maxVehicleDisplacement=0,maxFullRatePedestrianDisplacement=0,maxFullRateVehicleDisplacement=0,maxActor=null,generationChanges=0;
 for(let i=0;i<transitionFrames;i++){
  transitionTimes.push(frame(view));const next=life.debugSnapshot();
  for(let j=0;j<next.length;j++){const a=next[j],b=last[j],d=Math.hypot(a.position[0]-b.position[0],a.position[1]-b.position[1],a.position[2]-b.position[2]),viewDistance=Math.hypot(b.position[0]-view.x,b.position[1]-view.y,b.position[2]-view.z);if(a.generation!==b.generation){generationChanges++;continue;}if(d>maxDisplacement){maxDisplacement=d;maxActor={id:a.id,kind:a.kind,frame:i,from:b.position,to:a.position};}if(Math.hypot(a.position[0]-view.x,a.position[2]-view.z)<250)maxNearbyDisplacement=Math.max(maxNearbyDisplacement,d);if(a.kind==='person'){maxPedestrianDisplacement=Math.max(maxPedestrianDisplacement,d);if(viewDistance<40)maxFullRatePedestrianDisplacement=Math.max(maxFullRatePedestrianDisplacement,d);}if(vehicleKinds.has(a.kind)){maxVehicleDisplacement=Math.max(maxVehicleDisplacement,d);if(viewDistance<120)maxFullRateVehicleDisplacement=Math.max(maxFullRateVehicleDisplacement,d);}}
  last=next;
 }
 const result={event:'teleport-result',name,camera:view.toArray(),frames:transitionTimes.length,simulatedSeconds:transitionFrames*dt,firstFrameMs:round(transitionTimes[0]),frameMs:summary(transitionTimes),within250m:last.filter(a=>!a.dormant&&Math.hypot(a.position[0]-view.x,a.position[2]-view.z)<250).length,maxDisplacement:round(maxDisplacement),maxNearbyDisplacement:round(maxNearbyDisplacement),maxPedestrianDisplacement:round(maxPedestrianDisplacement),maxVehicleDisplacement:round(maxVehicleDisplacement),fullRateRadius:{pedestrians:40,vehicles:120},maxFullRatePedestrianDisplacement:round(maxFullRatePedestrianDisplacement),maxFullRateVehicleDisplacement:round(maxFullRateVehicleDisplacement),maxActor,generationChanges,simulationBudget:life.stats().simulationBudget};transitionResults.push(result);console.log(JSON.stringify(result));
}
console.log(JSON.stringify({event:'complete',mode:baseline?'baseline':'current',limitations:['CPU actor update only; no renderer/GPU/world callbacks','Real road/walk/junction graph and full authored population','Ground and collision callbacks return identity/true, so active traffic can exceed physically validated world traffic','No hero-car GLB models; they replace existing cars and do not change population','Arbuthnot grade and Henderson street surface mesh corrections are omitted; actor route corrections and full garden paths are included','Teleport displacement snapshots execute outside timed actor frames'],elapsedMs:round(performance.now()-started)}));
