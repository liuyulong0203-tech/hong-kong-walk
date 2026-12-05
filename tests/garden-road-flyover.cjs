const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{configureGardenRoadFlyover}=require('../app/garden-road-flyover.ts'),{createCentralDetail}=require('../app/central-detail.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),data=read('central-detail.json'),environment=read('environment.json'),activity=read('activity-paths.json');
const layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};});
const originals=JSON.stringify([data.bridges[847],data.bridges[867],data.bridges[623],data.bridges[521]]),oldRamp=data.bridges[785].p.map(p=>[...p]);
const result=configureGardenRoadFlyover(data,environment,activity,layers);assert(result);assert.equal(JSON.stringify([data.bridges[847],data.bridges[867],data.bridges[623],data.bridges[521]]),originals);
const bridge=data.bridges[785],road=environment.roads.at(-1),route=activity.roads.at(-1);assert.deepEqual(road.p,route.p);assert.deepEqual(road.p.slice(0,bridge.p.length),bridge.p);assert.equal(road.width,5.8);assert.equal(route.busSafe,false);assert.equal(road.p.at(-1)[0],329.84);assert(result.rampLength>80&&result.maxGrade<.085);
assert.equal(configureGardenRoadFlyover(data,environment,activity,layers),undefined,'Configuration is idempotent');
let maxGrade=0,maxTurn=0;const p=bridge.p;for(let i=1;i<p.length;i++){const dx=p[i][0]-p[i-1][0],dz=p[i][2]-p[i-1][2],d=Math.hypot(dx,dz);maxGrade=Math.max(maxGrade,Math.abs(p[i][1]-p[i-1][1])/d);assert(d<1.01);if(i>1){const a=Math.atan2(dx,dz),b=Math.atan2(p[i-1][0]-p[i-2][0],p[i-1][2]-p[i-2][2]);maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b))));}}assert(maxGrade<.085);assert(maxTurn<.09);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail({...data,bridges:[bridge,data.bridges[521]]},environment,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
const meshes=[],decks=[],paint=[];detail.root.traverse(o=>{if(o.isMesh){meshes.push(o);if(o.material.name==='Bridge_surface_asphalt')decks.push(o);if(o.material.name==='Worn_white_paint')paint.push(o);}});
const ray=new T.Raycaster(),cast=(objects,x,y,z,dx,dy,dz,far)=>{ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));ray.far=far;return ray.intersectObjects(objects,false)[0];};
let deckRays=0,guardRays=0,paintRays=0,carContactSamples=0,maxDeckError=0;
for(let i=1;i<p.length;i++){
 const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz),nx=dz/len,nz=-dx/len;
 // Sample around every actual render joint, plus its segment centre.
 for(const t of [.015,.5,.985])for(const off of [-2.55,-1.276,0,1.276,2.55]){
  const x=a[0]+dx*t+nx*off,z=a[2]+dz*t+nz*off,y=a[1]+(b[1]-a[1])*t,hit=cast(decks,x,y+.3,z,0,-1,0,.6);assert(hit,JSON.stringify({deckHole:{i,t,off,x,z,y}}));
  const h=detail.drivableHeight(x,z,y+.03);assert(h!==undefined);const error=Math.abs(hit.point.y+.03-h);maxDeckError=Math.max(maxDeckError,error);assert(error<.002,JSON.stringify({surfaceMismatch:{i,t,off,x,z,y,rendered:hit.point.y,drive:h,error}}));assert(detail.canWalk(x,z,y+1),JSON.stringify({interiorRail:{i,t,off}}));deckRays++;
 }
 const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,y=(a[1]+b[1])/2;
 for(const side of [-1,1]){const hit=cast(meshes,x,y+.45,z,nx*side,0,nz*side,3.3);assert(hit,JSON.stringify({guardGap:{i,side}}));assert(hit.distance>2.5);guardRays++;const line=cast(paint,x+nx*side*2.48,y+.14,z+nz*side*2.48,0,-1,0,.25);assert(line,JSON.stringify({edgePaintMissing:{i,side}}));paintRays++;}
 // Four tyre contacts on the autonomous lane. The wheelbase straddles
 // filleted turns and vertical transitions, using the same drivable query.
 if(i>4&&i<p.length-5){for(const travel of [-1,1])for(const longitudinal of [-1.5,1.5])for(const lateral of [-.9,.9]){const side=travel*1.276+lateral,X=x+dx/len*longitudinal+nx*side,Z=z+dz/len*longitudinal+nz*side,h=detail.drivableHeight(X,Z,y+.03);assert(h!==undefined,JSON.stringify({missingTyreContact:{i,travel,longitudinal,lateral}}));carContactSamples++;}}
}
const sampleStations=[0,9,18,35,50,65,result.rampLength-18,result.rampLength-9,result.rampLength].map(s=>{let i=result.stations.findIndex(v=>v>=s);if(i<0)i=p.length-1;return {station:+result.stations[i].toFixed(2),point:p[i].map(v=>+v.toFixed(3))};});
// The existing side-street merge stays on its original ground level, with
// enough headroom below the new deck rather than an invisible jump upwards.
const sideGround=6.15348,under=cast(meshes,187.86,sideGround+.3,649.09,0,1,0,8);assert(under);const underpassClearance=under.point.y-sideGround;assert(underpassClearance>2.8);assert(detail.canWalk(187.86,649.09,sideGround+1));
assert(detail.vehicleHeadroomClear(187.86,649.09,sideGround,2.2));assert(!detail.vehicleHeadroomClear(187.86,649.09,sideGround,4.3));assert(detail.vehicleHeadroomClear(187.86,649.09,under.point.y+.48,4.3),'Vehicles on the ramp must not be treated as below it');
const {createCityRoaming}=require('../app/city-roaming.ts');
const roaming=createCityRoaming(environment.roads,[],{junctions:[]},(x,z,y,yaw,width,length)=>{
 for(const longitudinal of [-length/2,0,length/2])for(const lateral of [-width/2,0,width/2]){const X=x+Math.sin(yaw)*longitudinal+Math.cos(yaw)*lateral,Z=z+Math.cos(yaw)*longitudinal-Math.sin(yaw)*lateral,h=detail.drivableHeight(X,Z,y);if(h===undefined||Math.abs(h-y)>.55)return false;}return true;
},()=>true);
let realRoutePlans=0;for(const i of [30,70,120]){const a=p[i],b=p[i+1],journey=roaming.plan(a,Math.atan2(b[0]-a[0],b[2]-a[2]),1.9,4.7,()=>.37);assert(journey&&journey.length>30,JSON.stringify({failedRealRoute:{i,length:journey?.length}}));realRoutePlans++;}
console.log(JSON.stringify({gardenRoadFlyover:'passed',originalSlope:(oldRamp[1][1]-oldRamp[0][1])/Math.hypot(oldRamp[1][0]-oldRamp[0][0],oldRamp[1][2]-oldRamp[0][2]),maxGrade,maxTurnDegrees:maxTurn*180/Math.PI,rampLength:result.rampLength,totalLength:result.totalLength,deckRays,guardRays,paintRays,carContactSamples,maxDeckError,synchronizedRoutePoints:route.p.length,realRoutePlans,underpassClearance,preservedBridges:[847,867,623,521],sampleStations}));
