const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {terrainHeight}=require('../app/city-model.ts');
const T=require('three'),{configureBocLippoFlyover}=require('../app/boc-lippo-flyover.ts'),{vehicleSurfaceContact}=require('../app/vehicle-surface-contact.ts'),{createCentralDetail}=require('../app/central-detail.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),data=read('central-detail.json'),environment=read('environment.json'),activity=read('activity-paths.json');
// Both street approaches are deliberately extended to surveyed street vertices:
// 787 used to stop at a kerb, while 797 needed a prefix to reach its ground road.
const ids=[787,788,866,847,771,867,797],originals=ids.map(i=>structuredClone(data.bridges[i])),untouched=JSON.stringify(data.bridges.filter((_,i)=>!ids.includes(i)));
const streetStarts=new Map([[787,[442.47,562.2]],[797,[602.16,616.02]]].map(([id,[x,z]])=>{const p=environment.roads.flatMap(r=>r.p).find(p=>Math.hypot(p[0]-x,p[2]-z)<.02);assert(p,'Approach must start on an actual surveyed street vertex');return[id,structuredClone(p)];}));
const result=configureBocLippoFlyover(data,environment,activity);assert(result);assert.equal(configureBocLippoFlyover(data,environment,activity),undefined);assert.equal(JSON.stringify(data.bridges.filter((_,i)=>!ids.includes(i))),untouched);
for(let i=0;i<ids.length;i++){const id=ids[i],b=data.bridges[id],old=originals[i],start=streetStarts.get(id);assert.equal(b.width,old.width);if(start)assert.deepEqual(b.p[0],start,'Street toe must use the surveyed X/Y/Z datum');else assert.deepEqual([b.p[0][0],b.p[0][2]],[old.p[0][0],old.p[0][2]]);assert.deepEqual([b.p.at(-1)[0],b.p.at(-1)[2]],[old.p.at(-1)[0],old.p.at(-1)[2]]);}
const upstream=data.bridges[797],oldUpstream=originals[ids.indexOf(797)],prefixLength=upstream.p.length-oldUpstream.p.length;
assert(prefixLength>0,'797 adds a real street approach');assert.deepEqual(upstream.p.slice(prefixLength),oldUpstream.p,'797 retains every original elevated vertex in order');
assert.deepEqual(data.bridges[787].p.at(-1),data.bridges[788].p[0]);assert.deepEqual(data.bridges[788].p.at(-1),data.bridges[866].p[0]);assert.deepEqual(data.bridges[771].p.at(-1),data.bridges[788].p[0]);
let maxGrade=0,maxTurn=0;
for(const points of[result.main.points,result.branch.points,result.trunk.points])for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz);assert(d<.85);maxGrade=Math.max(maxGrade,Math.abs((b[1]-a[1])/d));if(i>1){const p=points[i-2],q=Math.atan2(dx,dz)-Math.atan2(a[0]-p[0],a[2]-p[2]);maxTurn=Math.max(maxTurn,Math.abs(Math.atan2(Math.sin(q),Math.cos(q))));}}
assert(maxGrade<=.216);assert(maxTurn<.14);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail(data,environment,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
const decks=[];detail.root.traverse(o=>{if(o.isMesh&&o.material.name==='Bridge_surface_asphalt')decks.push(o);});const ray=new T.Raycaster();
let rays=0,vehiclePoses=0,oldFlatCheckRejections=0,maxDeckError=0,minClearanceChange=Infinity;
const surface=(x,z,y)=>detail.drivableHeight(x,z,y)??null;
const {createRenderedRoadSurface}=require('../app/road-surface.ts');
const asphalt=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};}),renderedRoad=createRenderedRoadSurface(asphalt);
// Use the same actual-road/deck precedence as world.driveSurface at both toes.
const roadAndDeck=(x,z,y)=>{const road=renderedRoad.height(x,z,y),deck=detail.drivableHeight(x,z,y);if(deck!==undefined&&(road===undefined||deck>=road-.08))return deck;if(road!==undefined&&Math.abs(road-y)<2)return road+.025;return null;};
let approachPoses=0;
for(const id of[787,797]){
 const points=data.bridges[id].p,limit=id===797?prefixLength+1:Math.min(35,points.length);
 for(let i=1;i<limit;i++){
  const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz),yaw=Math.atan2(dx,dz);
  for(const t of[.1,.5,.9])for(const direction of[-1,1]){
   const off=direction*1.1,x=a[0]+dx*t+dz/d*off,z=a[2]+dz*t-dx/d*off,y=roadAndDeck(x,z,a[1]+(b[1]-a[1])*t+.03);
   assert(y!==null,JSON.stringify({missingApproach:{id,i,t,x,z}}));
   assert(vehicleSurfaceContact(x,z,y,yaw+(direction<0?Math.PI:0),2.08,4.7,roadAndDeck,(X,Z,h)=>detail.canWalk(X,Z,h+.8)&&detail.vehicleHeadroomClear(X,Z,h,2.2)),JSON.stringify({blockedApproach:{id,i,t,direction,x,z,y}}));approachPoses++;
  }
 }
}
for(const route of result.routes){const p=route.p;for(let i=1;i<p.length;i++){
 const a=p[i-1],b=p[i],dx=b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz),nx=dz/d,nz=-dx/d;
 if(d<.01)continue;
 for(const t of[.025,.5,.975])for(const off of[-2.5,0,2.5]){const x=a[0]+dx*t+nx*off,z=a[2]+dz*t+nz*off,y=a[1]+(b[1]-a[1])*t;ray.set(new T.Vector3(x,y+.8,z),new T.Vector3(0,-1,0));ray.far=1.6;const hit=ray.intersectObjects(decks,false)[0],h=surface(x,z,y+.03);assert(hit&&h!==null,JSON.stringify({deckHole:{i,t,off,x,z,y}}));maxDeckError=Math.max(maxDeckError,Math.abs(hit.point.y+.03-h));assert(Math.abs(hit.point.y+.03-h)<.002,JSON.stringify({deckMismatch:{i,t,off,render:hit.point.y,drive:h}}));rays++;}
 if(i>10&&i<p.length-10)for(const direction of[-1,1]){const lane=1.1*direction,x=(a[0]+b[0])/2+nx*lane,z=(a[2]+b[2])/2+nz*lane,y=surface(x,z,(a[1]+b[1])/2+.03),yaw=Math.atan2(dx,dz)+(direction<0?Math.PI:0);assert(y!==null);const clear=(X,Z,h)=>detail.canWalk(X,Z,h+.8)&&detail.vehicleHeadroomClear(X,Z,h,2.2);assert(vehicleSurfaceContact(x,z,y,yaw,2.08,4.7,surface,clear),JSON.stringify({carBlocked:{i,direction,x,z,y,yaw,support:vehicleSurfaceContact(x,z,y,yaw,2.08,4.7,surface),hits:[-1.04,0,1.04].flatMap(side=>[-2.35,-1.175,0,1.175,2.35].map(along=>{const X=x+Math.cos(yaw)*side+Math.sin(yaw)*along,Z=z-Math.sin(yaw)*side+Math.cos(yaw)*along,h=surface(X,Z,y);return {X,Z,h,walk:detail.canWalk(X,Z,h+.8),head:detail.vehicleHeadroomClear(X,Z,h,2.2)}})).filter(v=>!v.walk||!v.head)}}));let old=true;for(const side of[-1.04,0,1.04])for(const along of[-2.35,0,2.35]){const h=surface(x+Math.cos(yaw)*side+Math.sin(yaw)*along,z-Math.sin(yaw)*side+Math.cos(yaw)*along,y);if(h===null||Math.abs(h-y)>.38)old=false;}if(!old)oldFlatCheckRejections++;vehiclePoses++;}
 }}
// Preserve clearance of elevated spans. The realigned toe is a solid road
// embankment rather than an underpass, so its old off-centre height is irrelevant.
for(const original of originals.slice(0,3))for(let i=1;i<original.p.length;i++){const a=original.p[i-1],b=original.p[i];for(let j=0;j<=20;j++){const t=j/20,p=a.map((v,k)=>v+(b[k]-v)*t),h=surface(p[0],p[2],p[1]+1);if(h!==null&&p[1]-terrainHeight(environment,p[0],p[2])>3.2){minClearanceChange=Math.min(minClearanceChange,h-.03-p[1]);assert(h-.03>=p[1]-.003,JSON.stringify({clearance:{p,h,delta:h-.03-p[1]}}));}}}
assert(oldFlatCheckRejections>20);
// Slopes remain drivable, while holes, vertical steps and physical obstacles
// still stop the exact same footprint query used by controlled cars.
assert(vehicleSurfaceContact(0,0,0,0,2,4.7,(_,z)=>z*.215));
assert(!vehicleSurfaceContact(0,0,0,0,2,4.7,(x,z)=>Math.abs(x-1)<.1&&z>1?null:z*.215));
assert(!vehicleSurfaceContact(0,0,0,0,2,4.7,(_,z)=>z>1.5?1:0));
assert(!vehicleSurfaceContact(0,0,0,0,2,4.7,()=>0,(_,z)=>z<2));
console.log(JSON.stringify({bocLippoFlyover:'passed',rays,vehiclePoses,approachPoses,retained797Vertices:oldUpstream.p.length,oldFlatCheckRejections,maxDeckError,maxGrade,maxTurnDegrees:maxTurn*180/Math.PI,minClearanceChange,mainJoin:[data.bridges[788].p[0],data.bridges[788].p.at(-1)],routes:result.routes.map(r=>({name:r.name,points:r.p.length}))}));
