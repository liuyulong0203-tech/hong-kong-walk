const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),{createCentralDetail}=require('../app/central-detail.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{createRoadsterWorldSupport}=require('../app/roadster-world-support.ts'),{createRoadsterJump}=require('../app/roadster-jump.ts');
const data=read('central-detail.json'),env=read('environment.json'),foot=data.bridges[842];
assert.equal(foot.kind,'footbridge');assert(!foot.source.bocLippoRefined&&!foot.source.gardenRoadExtended);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail({...data,bridges:[foot]},env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
const layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};}),road=createRenderedRoadSurface(layers);
const x=139.5555,z=34.804,y=road.height(x,z,14)+.025;
assert(Number.isFinite(y));
const solids=[];detail.root.traverse(o=>{if(o.isMesh&&o.material.name==='Bridge_concrete')solids.push(o);});const ray=new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,1,0),0,8),hit=ray.intersectObjects(solids,false)[0];assert(hit,'fixture is beneath a drawn physical bridge slab');const gap=hit.point.y-y;assert(gap>3&&gap<3.3);
assert(detail.vehicleHeadroomClear(x,z,y,3.714),'ordinary traffic API retains its existing coverage');
assert(!detail.allBridgeHeadroomClear(x,z,y,3.714),'full jump envelope reaches the real overhead slab');
assert(detail.allBridgeHeadroomClear(x,z,y,1.214),'a stationary low sports car still fits beneath');
assert(detail.allBridgeHeadroomClear(x,z,hit.point.y+.50,1.214),'a car already above a bridge does not collide with the floor underneath');
// Isolate overhead clearance from road-edge/terrain effects. Launch feet are
// at the measured asphalt datum; all remaining geometry is the actual bridge.
function launch(headroom){const v={id:1,kind:'teslaroadster',position:new T.Vector3(x,y,z),yaw:0,pitch:0,speed:0,length:4.7,width:2.134,s:0},support=createRoadsterWorldSupport({surfaces:[()=>y],drivable:()=>y,inBounds:()=>true,pointClear:()=>true,headroom,dynamicClear:()=>true}),jump=createRoadsterJump(support);return {v,result:jump.update(v,{pressed:true,turn:0},1/60)};}
assert(launch(detail.vehicleHeadroomClear).result.launched,'old incomplete overhead index reproduces the missing launch obstruction');
const fixed=launch(detail.allBridgeHeadroomClear);assert(fixed.result.blocked&&!fixed.result.launched);assert.equal(fixed.v.position.y,y);assert(!fixed.v.jetActive);
// New API also covers an untagged motorway slab, independently of the old
// bespoke ramp flags. Its physical width remains the query boundary.
const fly={kind:'flyover',width:6,p:[[0,6,0],[0,6,20]],length:20,source:{}},cross=createCentralDetail({...data,bridges:[fly]},env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());cross.finish();
assert(cross.allBridgeHeadroomClear(0,10,0,1.214));assert(!cross.allBridgeHeadroomClear(0,10,3.1,3));assert(cross.allBridgeHeadroomClear(3.1,10,3.1,3));assert(cross.allBridgeHeadroomClear(0,10,6.03,1.214));
console.log(JSON.stringify({allBridgeHeadroom:'passed',realFootbridge:842,asphaltY:y,drawnUnderside:hit.point.y,clearance:gap,oldLaunch:'incorrectly allowed',newLaunch:'blocked',ordinaryVehicleAPI:'unchanged',motorwaySlab:'covered'}));
