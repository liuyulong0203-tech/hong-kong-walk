const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{repairQueenswayGroundGrade,makeSurveyStreetEdgesFlush}=require('../app/queensway-ground-grade.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{terrainHeight}=require('../app/city-model.ts'),{vehicleSurfaceContact}=require('../app/vehicle-surface-contact.ts'),{createCentralDetail}=require('../app/central-detail.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),floats=f=>{const b=fs.readFileSync(root+'/public/city/'+f);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4).slice();};
const environment=read('environment.json'),activity=read('activity-paths.json'),central=read('central-detail.json'),street=read('streetscape.json'),junctions=read('junctions.json'),layers=read('road-surfaces.json').layers.map(l=>({...l,p:floats(l.file)})),grass=street.grassFiles.map(floats),terrain={p:floats('terrain-surface.bin'),edge:new Float32Array()};
const oldEnvironment=structuredClone(environment),oldBridge=JSON.stringify(central.bridges.filter(b=>b.kind==='flyover')),sizes=layers.map(l=>l.p.length),routes=[1122,3106,3947,5677,5686,6326,6617].map(id=>({id,r:environment.roads[id]}));
const originalSurface=createRenderedRoadSurface(layers);
function gradeStats(surface,env,clear){let max=0,failed=0,poses=0,missing=0,details=[];for(const {id,r} of routes)for(let i=1;i<r.p.length;i++){
 const a=r.p[i-1],b=r.p[i],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
 for(let s=3;s<length-3;s+=.5)for(const side of [-2.1,2.1]){const x=a[0]+dx*s/length+dz/length*side,z=a[2]+dz*s/length-dx/length*side,y=surface.height(x,z,terrainHeight(env,x,z));if(y===undefined){missing++;continue;}
  const drive=(X,Z,Y)=>surface.height(X,Z,Y)??null,front=drive(x+dx/length,z+dz/length,y),back=drive(x-dx/length,z-dz/length,y);if(front!==null&&back!==null)max=Math.max(max,Math.abs(front-back)/2);
  if(!vehicleSurfaceContact(x,z,y,yaw,1.9,4.7,drive,clear)){failed++;if(details.length<10)details.push({id,i,x,z,y});}poses++;
 }
 }return {maxGrade:max,failed,poses,missing,details};}
const before=gradeStats(originalSurface,oldEnvironment),start=performance.now(),result=repairQueenswayGroundGrade(environment,layers,terrain,grass,activity,street,junctions,central),elapsed=performance.now()-start;
assert(result.repaired);assert(result.maxShift>10);assert.deepEqual(layers.map(l=>l.p.length),sizes,'No render geometry added');assert.equal(JSON.stringify(central.bridges.filter(b=>b.kind==='flyover')),oldBridge,'Actual elevated flyovers stay fixed');
assert.equal(repairQueenswayGroundGrade(environment,layers,terrain,grass,activity,street,junctions,central).repaired,false,'Repair is idempotent');
const flush=makeSurveyStreetEdgesFlush(environment,layers);assert(flush.kerbVertices>1e6);assert(flush.pavementVertices>1e5);assert.equal(makeSurveyStreetEdgesFlush(environment,layers).kerbVertices,0,'Flush normalization is idempotent');
const surface=createRenderedRoadSurface(layers),after=gradeStats(surface,environment);
assert(after.maxGrade<.04,JSON.stringify(after));assert.equal(after.failed,0,JSON.stringify({before,after}));
let flushChecks=0;for(const layer of layers.filter(l=>l.name==='curb'&&l.file.startsWith('road-curb')))for(let i=0;i<layer.p.length;i+=3000){const p=layer.p;assert(Math.abs(p[i+1]-terrainHeight(environment,p[i],p[i+2])-.17)<.001,'Ordinary kerb tops share the asphalt datum');flushChecks++;}
// The marked junction itself and its east/west/north arms use one shared low
// road grade. Four tyres stay supported at every half-metre, in both directions.
const corridor=environment.roads[6617];let junctionContacts=0;
for(let i=1;i<corridor.p.length;i++){const a=corridor.p[i-1],b=corridor.p[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);for(let s=1.5;s<len-1.5;s+=.5){const x=a[0]+dx*s/len,z=a[2]+dz*s/len,y=surface.height(x,z,6.4);assert(y!==undefined);for(const travel of[-1,1]){assert(vehicleSurfaceContact(x,z,y,Math.atan2(dx,dz)+(travel<0?Math.PI:0),1.9,4.7,(X,Z,Y)=>surface.height(X,Z,Y)??null),JSON.stringify({blockedJunction:x,z,y}));junctionContacts++;}}}
// Check the actual bridge meshes still provide clearance above the corrected
// carriageway, rather than silently disabling headroom checks for cars.
require('../app/garden-road-flyover.ts').configureGardenRoadFlyover(central,environment,activity,layers);
require('../app/boc-lippo-flyover.ts').configureBocLippoFlyover(central,environment,activity,layers);
require('../app/boc-front-road.ts').configureBocFrontRoad(central,environment,activity,layers,grass,terrain,(x,z)=>terrainHeight(environment,x,z),street);
const finalSurface=createRenderedRoadSurface(layers),integrated=gradeStats(finalSurface,environment);assert.equal(integrated.failed,0,JSON.stringify({integrated}));
const renderStreet={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail(central,environment,renderStreet,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
const guarded=gradeStats(finalSurface,environment,(x,z,y)=>x>=325&&x<=390&&z>=675&&z<=710?detail.canWalk(x,z,y+.8)&&detail.vehicleHeadroomClear(x,z,y,2.2):true);assert.equal(guarded.failed,0,'Marked interchange retains its real bridge-guard and full-body headroom checks');
let headroom=0;for(const {r}of routes)for(const p of r.p){if(p[0]<320||p[0]>395||p[2]<650||p[2]>730)continue;const y=finalSurface.height(p[0],p[2],p[1]);assert(y!==undefined);assert(detail.vehicleHeadroomClear(p[0],p[2],y,2.2),JSON.stringify({bridgeHeadroom:p,y}));headroom++;}
// Grid correction is local; unrelated hillside and harbour elevations survive.
for(let j=0;j<environment.n;j++)for(let i=0;i<environment.n;i++){const x=i*50-5000,z=j*50-5000;if(!result.patches.some(p=>p.x===x&&p.z===z))assert.equal(environment.heights[j*environment.n+i],oldEnvironment.heights[j*environment.n+i]);}
console.log(JSON.stringify({queenswayGroundGrade:'passed',elapsedMs:elapsed,result,flush,flushChecks,before,after,integrated,guarded,junctionContacts,headroom}));
