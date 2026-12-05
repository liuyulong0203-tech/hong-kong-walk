const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript'),T=require('three');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createRoadsterWorldSupport}=require('../app/roadster-world-support.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{createOpenLandDriving}=require('../app/drive-open-land.ts'),{findVehicleSummonSpot}=require('../app/vehicle-summon.ts');
const plane=y=>[-50,y,-50,50,y,-50,50,y,50,-50,y,-50,50,y,50,-50,y,50];
const road=createRenderedRoadSurface([{name:'asphalt',p:plane(0)}]),bridge=createRenderedRoadSurface([{name:'asphalt',p:plane(6)}]);
const land=createOpenLandDriving({road:(x,z,y)=>{const h=[road.height(x,z,y),bridge.height(x,z,y)].filter(n=>n!==undefined).sort((a,b)=>Math.abs(a-y)-Math.abs(b-y))[0];return h===undefined?null:h+.025;},paved:()=>undefined,grass:()=>undefined,terrain:()=>undefined,site:()=>undefined,land:()=>true,dry:()=>true});
const vehicle={id:1,kind:'teslaroadster',position:new T.Vector3(0,.025,0),yaw:0,pitch:0,speed:0,length:4.7,width:2.134,s:0};
let dynamic=true,wall=false,ceiling=Infinity,probes=[];
const support=createRoadsterWorldSupport({surfaces:[road.height,bridge.height],drivable:land.height,inBounds:(x,z)=>Math.abs(x)<50&&Math.abs(z)<50,pointClear:(x,z,y)=>{probes.push({x,z,y});return !wall||x<1;},headroom:(_x,_z,y,h)=>y+h<ceiling,dynamicClear:()=>dynamic});
assert.equal(support.ground(0,0,.05,-.05),.025,'rendered asphalt is the support, including normal tyre offset');
assert.equal(support.ground(0,0,2,1),null,'falling near a road or upper bridge does not attract the car to it');
assert.equal(support.ground(0,0,6.1,5.9),6.025);assert.equal(support.ground(0,0,7,-1),6.025,'highest crossed support wins');
assert.equal(support.ground(0,0,.1,1),null,'upward sweeps do not land');assert.equal(support.ground(100,0,7,-1),null);
assert(support.clear(vehicle,0,2,0,0),'airborne clearance does not require any tyre support');
assert(probes.some(p=>Math.abs(p.x)>1&&Math.abs(p.z)>2.3&&p.y>3.1),'full roof and footprint corners are tested');
wall=true;assert(!support.clear(vehicle,0,2,0,0),'side guard at body corner blocks full car');wall=false;
ceiling=3;assert(!support.clear(vehicle,0,2,0,0),'bridge underside checks the full body height');ceiling=Infinity;
dynamic=false;assert(!support.clear(vehicle,0,2,0,0),'dynamic car or police blocks air movement');dynamic=true;
const wet=createRoadsterWorldSupport({surfaces:[road.height],drivable:()=>null,inBounds:()=>true,pointClear:()=>true,headroom:()=>true,dynamicClear:()=>true});assert.equal(wet.ground(0,0,.05,-.05),null,'water/unsupported land cannot become a landing');

// A car centre can overlap a narrow deck while both tyres hang outside it.
{
 const height=(x,z,reference)=>z>5&&Math.abs(x)<.4&&Math.abs(reference-1)<.3?1:Math.abs(reference)<.3?0:undefined;
 const ledge=createRoadsterWorldSupport({surfaces:[height],drivable:height,inBounds:()=>true,pointClear:()=>true,headroom:()=>true,dynamicClear:()=>true});
 const {createRoadsterJump}=require('../app/roadster-jump.ts'),car={...vehicle,position:new T.Vector3(),speed:10},jump=createRoadsterJump(ledge);
 assert.equal(ledge.canLand(car,0,1,8,0),false,'centre on a 0.8m ledge cannot support a 2.134m wide car');
 for(let i=0;i<100;i++)jump.update(car,{pressed:i===0,turn:0},1/60);
 assert(!car.jetActive);assert.deepEqual(car.position.toArray(),[0,0,0],'unsafe ledge landing returns to launch support');assert(ledge.canLand(car,car.position.x,car.position.y,car.position.z,car.yaw));
 const perched={...car,position:new T.Vector3(0,1,8)},perchedJump=createRoadsterJump(ledge);assert.equal(perchedJump.update(perched,{pressed:true,turn:0},.1).launched,false,'cannot launch from a centre-only unsupported pose');
}

// Actual project asphalt triangles, without relying on the schematic fixture.
const layers=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json')).layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return{name:l.name,p:new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))};});
const actual=createRenderedRoadSurface(layers),p=layers[0].p;let sampled=0;
const actualSupport=createRoadsterWorldSupport({surfaces:[actual.height],drivable:(x,z,y)=>{const h=actual.height(x,z,y);return h===undefined?null:h+.025;},inBounds:()=>true,pointClear:()=>true,headroom:()=>true,dynamicClear:()=>true});
for(let i=0;i+8<p.length&&sampled<30;i+=9){const x=(p[i]+p[i+3]+p[i+6])/3,z=(p[i+2]+p[i+5]+p[i+8])/3,y=(p[i+1]+p[i+4]+p[i+7])/3,h=actualSupport.ground(x,z,y+.08,y-.08);if(h===null)continue;assert(Math.abs(h-(actual.height(x,z,y)+.025))<1e-7);sampled++;}assert.equal(sampled,30);

// Execute the actual world handlers with small service doubles. This catches
// mode changes before a failed search and airborne dismount/transition bugs.
const source=fs.readFileSync(root+'/app/world.ts','utf8'),ast=ts.createSourceFile('world.ts',source,ts.ScriptTarget.ES2022,true);
function extract(name){let found;function visit(n){if(ts.isFunctionDeclaration(n)&&n.name?.text===name)found=n;ts.forEachChild(n,visit);}visit(ast);assert(found);return ts.transpileModule(found.getText(ast),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;}
function handler(name,context){return new Function('scope',`with(scope){${extract(name)}return ${name};}`)(context);}
function setup(){
 const events=[],car={...vehicle,position:new T.Vector3(),id:9},state={health:100},scope={T,playerStatus:state,districts:null,driveMessage:'',findVehicleSummonSpot,navigationPosition:()=>new T.Vector3(20,0,4),nearbyDriveSegments:()=>[{a:[0,0,0],b:[80,0,0],width:12,dx:80,dz:0,lengthSq:6400}],driveSurface:()=>.025,inPlayArea:()=>true,roadFootprint:()=>true,police:{canOccupyVehicle:()=>true},life:{teslaRoadsterVehicle:()=>car,clearVehicle:()=>true,parkVehicle:(_id,p,yaw)=>{events.push('park');car.position.copy(p);car.yaw=yaw;return true;},takeVehicle:()=>{events.push('take');return car;},storeTeslaRoadster:()=>events.push('store'),releaseVehicle:()=>events.push('release')},driving:{vehicle:null,active:false,resetJump:()=>{events.push('reset');car.jetActive=false;},enter:()=>events.push('enter'),abortJump:()=>false,leave:()=>{events.push('leave');return car;}},leaveDistrict:()=>events.push('leaveDistrict'),setMode:()=>events.push('setMode'),player:{leave:()=>events.push('playerLeave')},roadsterJets:{update:()=>events.push('jetsOff')}};return{scope,events,car};
}
for(const block of['support','traffic','police','district']){
 const {scope,events}=setup();if(block==='support')scope.driveSurface=()=>null;if(block==='traffic')scope.life.clearVehicle=()=>false;if(block==='police')scope.police.canOccupyVehicle=()=>false;if(block==='district')scope.districts={activeId:'kennedy'};
 assert.equal(handler('startDriving',scope)('teslaroadster'),false);assert.deepEqual(events,[],'failed '+block+' summon preserves existing mode, character and vehicle');assert(scope.driveMessage);
}
{
 const {scope,events}=setup();assert(handler('startDriving',scope)('teslaroadster'));assert.deepEqual(events,['park','leaveDistrict','setMode','take','playerLeave','enter']);
 const second=setup();second.car.jetActive=true;second.scope.driving.vehicle=second.car;assert(handler('startDriving',second.scope)('teslaroadster'));assert.equal(second.events[0],'reset','old hop is cancelled before singleton relocation');
}
{
 const {scope,events,car}=setup();car.jetActive=true;scope.driving.vehicle=car;scope.driving.active=true;scope.toys={active:false};scope.toyAlbumOpen=false;scope.mapOpen=false;scope.mode='walk';
 assert.equal(handler('interactVehicle',scope)(),false);assert.deepEqual(events,[],'F in mid-air cannot release the vehicle');
 handler('stopDriving',scope)();assert.deepEqual(events,['store','reset','jetsOff','leave','release'],'failed recovery stores the singleton before leaving, instead of parking it in air');
}
console.log(JSON.stringify({status:'passed',actualRoadSamples:sampled,scenarios:['highest crossed support','no upper-deck snap','air clearance','full corners and roof','bridge underside','dynamic occupants','water rejection','real road triangles','failed summon unchanged','safe summon order','repeat summon cancels hop','airborne F rejected','blocked recovery stores singleton']}));
