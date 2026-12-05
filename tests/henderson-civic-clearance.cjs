const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f));
const {configureHendersonCivicLink}=require('../app/henderson-civic-link.ts'),{configureHendersonBridges,configureHendersonOppositeBridge}=require('../app/henderson-bridge-layout.ts'),{configureBocLippoFlyover}=require('../app/boc-lippo-flyover.ts'),{configureHendersonCivicClearance}=require('../app/henderson-civic-clearance.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{vehicleSurfaceContact}=require('../app/vehicle-surface-contact.ts');
function prepared(reverse=false){const data=read('central-detail.json'),activity=read('activity-paths.json'),env=read('environment.json');if(reverse){data.bridges.reverse();for(const b of data.bridges)if(b.kind==='footbridge')b.p.reverse();}configureHendersonBridges(data,activity);configureHendersonOppositeBridge(data,activity);configureHendersonCivicLink(data,activity);const roads=configureBocLippoFlyover(data,env,activity);return {data,activity,env,roads};}
const {data,activity,env,roads}=prepared(),bridge=data.bridges.find(b=>b.source.hendersonCivicLowered),old=structuredClone(bridge.p),others=JSON.stringify(data.bridges.filter(b=>b!==bridge));
const walking={p:structuredClone(old),loop:false},ground={p:old.map(p=>[p[0],p[1]-6,p[2]]),loop:false},groundOriginal=JSON.stringify(ground);activity.walks.push(walking,ground);
const report=configureHendersonCivicClearance(data,activity);assert(report);assert.equal(configureHendersonCivicClearance(data,activity),undefined);assert.equal(JSON.stringify(data.bridges.filter(b=>b!==bridge)),others);assert.equal(JSON.stringify(ground),groundOriginal);
assert.equal(bridge.p[0][1],17.127);assert.deepEqual(bridge.p.at(-1),old.at(-1));assert(bridge.p.some(p=>Math.hypot(p[0]-339.306,p[2]-573.601)<1e-6&&Math.abs(p[1]-old[2][1])<1e-6));assert(report.deckY>18.5&&report.deckY<20);assert(walking.p.length>old.length+80);
const reversed=prepared(true);configureHendersonCivicClearance(reversed.data,reversed.activity);assert.deepEqual(reversed.data.bridges.find(b=>b.source.hendersonCivicLowered).p,[...bridge.p].reverse());
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
function detailFor(bridges){const d=createCentralDetail({...data,bridges},env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());d.finish();d.root.updateMatrixWorld(true);return d;}
const detail=detailFor(data.bridges),foot=detailFor([bridge]),allSolids=[],footDecks=[];foot.root.traverse(o=>{if(o.isMesh){allSolids.push(o);}});
detail.root.traverse(o=>{if(o.isMesh&&o.material.name==='Bridge_surface_deck')footDecks.push(o);});
const ray=new T.Raycaster(),surface=(x,z,y)=>detail.drivableHeight(x,z,y)??null;
let vehiclePoses=0,minClearance=Infinity,headRays=0,walkSteps=0,maxWalkGrade=0;
// Both lanes, both directions, all tyres and the whole car/bus roof. The 4.4 m
// clearance probe also catches rails or posts through the road, not just floors.
for(const route of roads.routes)for(let i=1;i<route.p.length;i++){const a=route.p[i-1],b=route.p[i],dx=b[0]-a[0],dz=b[2]-a[2],len=Math.hypot(dx,dz);if(!len)continue;const X=(a[0]+b[0])/2,Z=(a[2]+b[2])/2;if(X<388||X>425||Z<578||Z>610)continue;
 for(const sign of[-1,1]){const yaw=Math.atan2(dx,dz)+(sign<0?Math.PI:0),x=X+dz/len*1.1*sign,z=Z-dx/len*1.1*sign,y=surface(x,z,(a[1]+b[1])/2+.03);assert(y!==null);const contact=vehicleSurfaceContact(x,z,y,yaw,2.08,4.7,surface,(x,z,h)=>detail.canWalk(x,z,h+.8)&&detail.vehicleHeadroomClear(x,z,h,2.2));assert(contact,JSON.stringify({carBlocked:{x,z,y,yaw}}));vehiclePoses++;
  for(const side of[-1.04,0,1.04])for(const along of[-2.35,0,2.35]){const xx=x+Math.cos(yaw)*side+Math.sin(yaw)*along,zz=z-Math.sin(yaw)*side+Math.cos(yaw)*along,yy=surface(xx,zz,y);if(yy===null)continue;assert(detail.vehicleHeadroomClear(xx,zz,yy,4.4));ray.set(new T.Vector3(xx,yy+.05,zz),new T.Vector3(0,1,0));ray.far=10;const hit=ray.intersectObjects(allSolids,false)[0];if(hit){const gap=hit.point.y-yy;minClearance=Math.min(minClearance,gap);assert(gap>=4.8-.04,JSON.stringify({headHit:hit.object.material.name,gap,xx,zz,yy}));headRays++;}}
 }}
// Actual drawn deck, floor query and NPC path remain coincident. Walk through
// every new approach segment in both directions with 10 cm steps.
const changedPath=bridge.p.slice(0,bridge.p.findIndex(p=>Math.hypot(p[0]-339.306,p[2]-573.601)<.01)+1);
for(const reverse of[false,true]){const p=reverse?[...changedPath].reverse():changedPath;for(let i=1;i<p.length;i++){const a=p[i-1],b=p[i],len=Math.hypot(b[0]-a[0],b[2]-a[2]),n=Math.ceil(len/.1);maxWalkGrade=Math.max(maxWalkGrade,Math.abs(b[1]-a[1])/len);for(let j=0;j<=n;j++){const q=a.map((v,k)=>v+(b[k]-v)*j/n),h=detail.ground(q[0],q[2],q[1]+.15);assert(Math.abs(h-q[1])<(q[2]<573.601?.17:.025),JSON.stringify({walkFloor:q,h}));assert(detail.canWalk(q[0],q[2],h+.85),JSON.stringify({walkGuard:q,h}));const inward=j===0?.001:j===n?-.001:0;ray.set(new T.Vector3(q[0]+(b[0]-a[0])/len*inward,h+.20,q[2]+(b[2]-a[2])/len*inward),new T.Vector3(0,-1,0));ray.far=.4;assert(ray.intersectObjects(footDecks,false).length,JSON.stringify({missingDrawnDeck:q,h}));walkSteps++;}}}
for(const p of walking.p){const h=detail.ground(p[0],p[2],p[1]+.15);assert(Math.abs(h-p[1])<.035,JSON.stringify({npcFloor:p,h}));}
assert(maxWalkGrade<.26);assert(vehiclePoses>100);assert(headRays>100);assert(minClearance>=4.8);
// Collision must see the pedestrian slab, even when a deliberately over-tall
// test vehicle would pass through it; ordinary cars remain clear beneath.
const x=406,z=593,y=surface(x,z,12.6);assert(y!==null);assert(detail.vehicleHeadroomClear(x,z,y,2.2));assert(!detail.vehicleHeadroomClear(x,z,y,8));
// Roadster's all-bridge query agrees at the real stacked motorway/footbridge
// crossing: the repaired gap admits its full 2.5 m hop, but never an 8 m body.
assert(detail.allBridgeHeadroomClear(x,z,y,1.214+2.5));assert(!detail.allBridgeHeadroomClear(x,z,y,8));
console.log(JSON.stringify({civicCrossing:'passed',...report,vehiclePoses,headRays,minClearance,walkSteps,maxWalkGrade,npcPoints:walking.p.length,sourceDirection:'both'}));
