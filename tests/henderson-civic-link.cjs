const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{configureHendersonCivicLink}=require('../app/henderson-civic-link.ts'),{configureHendersonBridges,configureHendersonOppositeBridge}=require('../app/henderson-bridge-layout.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{bridgeLayout}=require('../app/bridge-layout.ts'),{buildHendersonAccess,hendersonAccessSurface,hendersonAccessPoint}=require('../app/henderson-access.ts'),{HENDERSON:H}=require('../app/henderson-model.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),raw=read('central-detail.json'),data=structuredClone(raw),activity=read('activity-paths.json'),env=read('environment.json');
configureHendersonBridges(data,activity);configureHendersonOppositeBridge(data,activity);
const old=data.bridges.find(b=>b.p[0][0]===428.82),others=data.bridges.filter(b=>b!==old),unchanged=JSON.stringify(others),oldPoints=structuredClone(old.p),report=configureHendersonCivicLink(data,activity);
assert(report&&report.loweringAtCorner>5&&report.loweringAtCorner<6);assert(report.returnGrade<.05);assert.equal(JSON.stringify(others),unchanged);assert.equal(configureHendersonCivicLink(data,activity),undefined);
const link=data.bridges.find(b=>b.source.hendersonCivicLink),layout=bridgeLayout(data.bridges),join=layout.junctions.find(j=>Math.hypot(j.center[0]-339.306,j.center[2]-573.601)<.01);assert.equal(join.portals.length,3,'All three branches must share one landing');
// Reversal and array reordering preserve the same geometry. Existing elevated
// walk routes move with their deck, while ground routes under it do not.
const reversed=structuredClone(raw),source=reversed.bridges.find(b=>b.p[0][0]===428.82);source.p.reverse();reversed.bridges.reverse();const walking={walks:[{p:structuredClone(oldPoints),loop:false},{p:oldPoints.map(p=>[p[0],p[1]-7,p[2]]),loop:false}]},groundWalk=JSON.stringify(walking.walks[1]);
const reverseReport=configureHendersonCivicLink(reversed,walking);assert.equal(reverseReport.changedWalkPoints,oldPoints.length);assert.deepEqual(source.p,[...old.p].reverse());assert.equal(JSON.stringify(walking.walks[1]),groundWalk);assert.deepEqual(walking.walks[0].p,old.p);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail({...data,bridges:data.bridges.filter(b=>b===old||b===link||b.p.some(p=>Math.hypot(p[0]-353.672,p[2]-524.669)<.02))},env,street,{roads:[],walks:[],trams:[],tracks:[]});detail.finish();detail.root.updateMatrixWorld(true);
const m=new T.MeshStandardMaterial({side:T.DoubleSide}),silver=buildHendersonAccess({silver:m,frame:m,stone:m,glass:m,liftGlass:m,leaves:[m],soil:m});silver.position.set(H.x,H.base,H.z);silver.rotation.y=H.yaw;silver.updateMatrixWorld(true);const access=hendersonAccessSurface(H);
const decks=[],solids=[];detail.root.traverse(o=>{if(o.isMesh){solids.push(o);if(o.material.name==='Bridge_surface_deck')decks.push(o);}});silver.traverse(o=>{if(o.isMesh){solids.push(o);if(o.name==='Henderson_walkable_deck')decks.push(o);}});
// Use the same explicit floor query as the player's two surface providers.
const height=(x,z,y)=>Math.max(detail.ground(x,z,y+.15),access.height(x,z,y+.15)??-Infinity),ray=new T.Raycaster(),at=p=>new T.Vector3(...p);
const c=Math.cos(H.yaw),s=Math.sin(H.yaw),world=p=>{const q=hendersonAccessPoint(new T.Vector3(...p));return new T.Vector3(H.x+q.x*c+q.z*s,H.base+q.y,H.z-q.x*s+q.z*c);};
const target=world([-40.2,4.97,12.45]),corner=at(old.p[2]),dock=at(link.p[1]),n=dock.clone().sub(corner);n.y=0;n.normalize();const routes=[[at(old.p[1]).lerp(corner,.84),corner,dock,target],[at(old.p[3]).lerp(corner,.70),corner,dock,target]];
let floorRays=0,bodyRays=0,walks=0;
for(const route of routes)for(const reverse of[false,true]){const points=reverse?[...route].reverse():route;for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],steps=Math.ceil(a.distanceTo(b)/.10);for(let j=0;j<=steps;j++){
 const p=a.clone().lerp(b,j/steps),h=height(p.x,p.z,p.y);assert(Math.abs(h-p.y)<.20,JSON.stringify({missingFloor:p.toArray(),h}));assert(detail.canWalk(p.x,p.z,h+.85),JSON.stringify({civicGuard:p.toArray(),h}));assert(access.canWalk(p.x,p.z,h+.85),JSON.stringify({silverGuard:p.toArray(),h}));walks++;
 ray.set(new T.Vector3(p.x,h+.22,p.z),new T.Vector3(0,-1,0));ray.far=.40;const hit=ray.intersectObjects(decks,false)[0];assert(hit,JSON.stringify({noDrawnFloor:p.toArray(),h}));assert(Math.abs(hit.point.y-h)<.023);floorRays++;
 if(j>0){const last=a.clone().lerp(b,(j-1)/steps),lastH=height(last.x,last.z,last.y),dir=p.clone().sub(last);dir.y=0;dir.normalize();const side=new T.Vector3(dir.z,0,-dir.x);for(const off of[-.24,0,.24])for(const dh of[.20,.85,1.70]){const from=new T.Vector3(last.x,lastH+dh,last.z).addScaledVector(side,off),to=new T.Vector3(p.x,h+dh,p.z).addScaledVector(side,off);ray.set(from,to.clone().sub(from).normalize());ray.far=from.distanceTo(to);const obstruction=ray.intersectObjects(solids,false)[0];assert(!obstruction,JSON.stringify({bodyObstacle:obstruction?.object.name,material:obstruction?.object.material.name,p:p.toArray(),off,dh}));bodyRays++;}}
 }}}
// Old upper deck is gone; the original geometry is physically lowered rather
// than keeping two stacked floors with independent collision datums.
const middle=at(old.p[1]).lerp(at(old.p[2]),.5);assert(height(middle.x,middle.z,17)<12);ray.set(new T.Vector3(middle.x,17.4,middle.z),new T.Vector3(0,-1,0));ray.far=.8;assert(!ray.intersectObjects(decks,false)[0]);
console.log(JSON.stringify({hendersonCivicLink:'passed',...report,floorRays,bodyRays,walks,sourceDirection:'both',oldUpperDeck:'removed'}));



