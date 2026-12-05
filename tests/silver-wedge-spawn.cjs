const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f));
const {createCityLife}=require('../app/city-life.ts'),hero=()=>new T.Group();
// A rejected unique car may use a verified ordinary slot, but no amount of
// fallback searching may bypass its actual footprint or missing ground.
for(const reject of ['none','footprint','ground']){
  const model=reject==='none'?require('../app/silver-wedge-car.ts').createSilverWedgeCar():hero();
  const small=createCityLife({roads:[{p:[[80,0,-160],[80,0,160]],loop:false,trafficTarget:8}],walks:[],trams:[],tracks:[]},[],undefined,[],undefined,undefined,model);
  small.setVehicleWorldClear(b=>reject!=='footprint'||Math.abs(b.length-5.35)>.001);
  small.setVehicleGround((_x,_z,y)=>reject==='ground'?null:y);
  small.connectRoaming({plan:(position,_yaw,_width,length)=>{
    if(length===4.85)return undefined;
    const p=[position,[position[0],position[1],position[2]+100]];return {p,length:100,gates:[],end:{to:{p:p[1]}}};
  },stopDistance:()=>Infinity});
  assert.equal(small.drivableVehicles().filter(a=>a.kind==='silverwedge').length,reject==='none'?1:0,reject+' must obey the original safety check');
  assert.equal(small.debugSnapshot().filter(a=>a.kind==='silverwedge').length,1,'failed validation must not duplicate or lose the unique model');
  if(reject==='none'){
    const car=small.drivableVehicles().find(a=>a.kind==='silverwedge');small.update(0,car.position);
    const meshes=small.root.children.filter(o=>o.isInstancedMesh&&o.name.startsWith('silver_wedge')&&o.visible&&o.count);
    assert(meshes.length>0,'the verified replacement must render the actual silver model');
    assert(meshes.every(m=>m.count<=m.instanceMatrix.count),'transferred batches must retain valid instance capacity');
  }
  small.disposeNightLights();
}
if(process.argv.includes('--safety-only')){console.log('Silver-car fallback rejects blocked footprints and missing ground');process.exit(0);}
const data=read('central-detail.json'),env=read('environment.json'),activity=read('activity-paths.json'),junctions=read('junctions.json');
const layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};});
require('../app/garden-road-flyover.ts').configureGardenRoadFlyover(data,env,activity,layers);
require('../app/boc-lippo-flyover.ts').configureBocLippoFlyover(data,env,activity,layers);
require('../app/central-traffic-density.ts').configureCentralTrafficDensity(activity,env);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=require('../app/central-detail.ts').createCentralDetail(data,env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();
const road=require('../app/road-surface.ts').createRenderedRoadSurface(layers),contact=require('../app/vehicle-surface-contact.ts').vehicleSurfaceContact;
const surface=(x,z,y)=>{const r=road.height(x,z,y),b=detail.drivableHeight(x,z,y);if(b!==undefined&&(r===undefined||b>=r-.08))return b;if(r!==undefined&&Math.abs(r-y)<2)return r+.025;return null;};
const bodyClear=b=>contact(b.x,b.z,b.y,b.yaw,b.width,b.length,surface,(x,z,h)=>detail.canWalk(x,z,h+.8)&&detail.vehicleHeadroomClear(x,z,h,b.height));
const net=require('../app/city-roaming.ts').createCityRoaming(env.roads,[],junctions,(x,z,y,yaw,width,length)=>bodyClear({x,y,z,yaw,width:width+.5,length:length+.5,height:length>7?4.8:1.9}),()=>true);
const p1=hero();
const life=createCityLife({...activity,walks:[],trams:[],tracks:[]},[],undefined,[],hero(),{near:p1,drive:p1,far:p1},hero());
life.setVehicleGround(surface);life.setVehicleWorldClear(bodyClear);
const initial=life.debugSnapshot(),before=initial.find(a=>a.kind==='silverwedge');
assert.equal(before.homeRoad,'Central connecting road 27','fixture must exercise the reported unsupported silver-car lane');
const started=Date.now(),routing=life.connectRoaming(net);
const final=life.debugSnapshot(),after=final.find(a=>a.kind==='silverwedge'),car=life.drivableVehicles().find(a=>a.kind==='silverwedge');
assert(car,'the only silver sports car must remain in the verified drivable fleet');
assert(after.parked&&!after.dormant&&car.speed===0,'the verified hero must stay parked until the player enters');
assert(final.find(a=>a.id===before.id).dormant,'the rejected original slot must remain hidden');
const kinds=rows=>Object.fromEntries([...new Set(rows.map(a=>a.kind))].sort().map(k=>[k,rows.filter(a=>a.kind===k).length]));
assert.deepEqual(kinds(final),kinds(initial),'changing the silver-car slot must preserve all vehicle populations');
assert.equal(final.filter(a=>!a.dormant).length,routing.verifiedSpawns,'the fallback must not increase the verified population');
assert.equal(life.trafficDensity().overCapacity,0,'the fallback must preserve road admission limits');
assert(bodyClear(after.body),'the full silver-car footprint must clear actual asphalt, bridge headroom and obstacles');
assert(surface(car.position.x,car.position.z,car.position.y)!==null,'startDriving requires a ground contact');
assert(life.clearVehicle(car,car.position.x,car.position.y,car.position.z,car.yaw),'startDriving requires separation from other actors');
assert.equal(car.batch.capacity,1,'the unique model must retain its single-instance batch');
const position=car.position.clone();life.update(.05,position);
assert(car.position.distanceTo(position)<1e-8,'an initialized silver car must not inherit moving NPC behavior');
assert.equal(life.takeVehicle(car.id),car);
life.disposeNightLights();
console.log(JSON.stringify({status:'passed',elapsedMs:Date.now()-started,original:{id:before.id,road:before.homeRoad,dormant:true},verified:{id:car.id,road:car.homeRoad,position:car.position.toArray(),parked:true,ground:true,footprint:true,actorsClear:true},vehicles:final.length,verifiedSpawns:routing.verifiedSpawns,failedSpawns:routing.failedSpawns.length},null,2));
