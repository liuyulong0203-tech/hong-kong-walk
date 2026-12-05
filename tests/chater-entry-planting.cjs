const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{PhotoGeometry}=require('../app/photo-geometry.ts'),{terrainHeight}=require('../app/city-model.ts');
const {buildChaterEntryPlanting,entryPlantingBoundary,inEntryPlanting,inWorldEntryPlanting,cutEntryPlanting,cutLocalEntryPlanting}=require('../app/chater-entry-planting.ts');
const {parkPlan,planRegion}=require('../app/chater-site-plan.ts'),{plazaBelt}=require('../app/chater-plaza-edge.ts'),{plazaLowering}=require('../app/chater-pool-edge.ts');
const {entranceGround,CHATER_ENTRANCE}=require('../app/chater-entrance.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),ground=(x,z)=>terrainHeight(environment,x,z),C=Math.cos(.278),S=Math.sin(.278),world=(u,v)=>[206+u*C-v*S,535+u*S+v*C];
const localGround=(u,v)=>T.MathUtils.lerp(ground(...world(u,v))+.035,5.65,Math.min(1,Math.max(0,parkPlan.distance(u,v))/4))-plazaLowering(u,v);
const plazaGround=(u,v)=>localGround(u,v)+(plazaBelt.contains(u,v)?.13+.13*T.MathUtils.smoothstep(plazaBelt.distance(u,v),0,1.25):0);
const geometry=new PhotoGeometry(),shrubs=[],planting=buildChaterEntryPlanting(geometry,ground,plazaGround,(...row)=>shrubs.push(row)),bed=geometry.finish('entry_test');bed.updateMatrixWorld(true);planting.root.updateMatrixWorld(true);
const surfaces=bed.children.filter(o=>o.isMesh),ray=new T.Raycaster(),cast=(p,d,objects=surfaces)=>{ray.set(new T.Vector3(...p),new T.Vector3(...d));return ray.intersectObjects(objects,true)[0];};
assert(shrubs.length>65&&shrubs.length<150,`A continuous but bounded shrub batch is expected: ${shrubs.length}`);
assert.equal(planting.trees.length,3);
let floorSamples=0,maxFloorError=0;
for(let u=-78;u<-65.3;u+=.37)for(let v=-48.1;v<-39.5;v+=.37){
 const expected=planting.height(u,v);if(expected===undefined)continue;
 const hit=cast([u,10,v],[0,-1,0]);assert(hit,JSON.stringify({missingBed:{u,v}}));
 const error=Math.abs(hit.point.y-expected);maxFloorError=Math.max(error,maxFloorError);
 assert(error<.009,JSON.stringify({floorMismatch:{u,v,expected,actual:hit.point.y,error}}));
 assert(planting.blocked(u,v,expected+.8),'A grass-driving vehicle must not pass through the raised planter');
 assert(planting.blocked(u,v,expected+.85),'Walking must use the same planted obstruction');
 assert(!planting.blocked(u,v,CHATER_ENTRANCE.deck+.85),'Planting must not block the perimeter deck overhead');floorSamples++;
}

// Every exposed outer face must render from the grass/path side with FrontSide.
let sideFaces=0;
for(let i=0;i<entryPlantingBoundary.length;i++){
 const a=entryPlantingBoundary[i],b=entryPlantingBoundary[(i+1)%entryPlantingBoundary.length],u=(a[0]+b[0])/2,v=(a[1]+b[1])/2,du=b[0]-a[0],dv=b[1]-a[1],len=Math.hypot(du,dv),nu=dv/len,nv=-du/len,y=ground(...world(u,v))+.09;
 const hit=cast([u+nu*.3,y,v+nv*.3],[-nu,0,-nv]);assert(hit,JSON.stringify({openEdging:{i,u,v}}));
 assert(Math.abs(hit.point.x-u)<.002&&Math.abs(hit.point.z-v)<.002,JSON.stringify({edgingHit:{i,point:hit.point.toArray()}}));sideFaces++;
}
for(const u of[-77.5,-76,-74.5,-72,-68,-65.7])assert(Math.abs(planting.soilHeight(u,-39.65)-plazaGround(u,-39.65))<1e-9,'The rear soil joins the current lowered plaza/belt grade');

// Exact cutouts are shared by the local plaza and city grass. Sample the real
// transformed geometry, not just a duplicate containment function.
const p=new Float32Array([-82,4,-51,-82,4,-37,-62,4,-37,-82,4,-51,-62,4,-37,-62,4,-51]);
const wp=p.slice();for(let i=0;i<wp.length;i+=3){const[x,z]=world(wp[i],wp[i+2]);wp[i]=x;wp[i+2]=z;}
function mesh(positions){const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(positions,3));return new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));}
const localCut=mesh(cutLocalEntryPlanting(p)),worldCut=mesh(cutEntryPlanting(wp));localCut.updateMatrixWorld(true);worldCut.updateMatrixWorld(true);
let cutoutSamples=0;
for(let u=-80.5;u<-63;u+=.53)for(let v=-50;v<-38;v+=.57){
 const inside=inEntryPlanting(u,v),[x,z]=world(u,v);assert.equal(inWorldEntryPlanting(x,z),inside);
 assert.equal(Boolean(cast([u,8,v],[0,-1,0],[localCut])),!inside);
 assert.equal(Boolean(cast([x,8,z],[0,-1,0],[worldCut])),!inside);cutoutSamples++;
}
for(let v=-47.9;v<-39;v+=.2){assert(!planting.blocked(-79.1,v,4.85),'Court-side pedestrian corridor stays open');assert(!inEntryPlanting(-65,v),'The full original stair width stays open');}
for(let u=-64.7;u<-28;u+=1.5)for(const v of[-47,-45.7,-43.3,-41]){assert(entranceGround(u,v)!==undefined);assert(!planting.blocked(u,v,5),'Planter cannot occupy any of the twelve steps');}

const catalogue=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json'));
for(const l of catalogue.layers){const b=fs.readFileSync(root+'/public/city/'+l.file);l.p=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
const road=createRenderedRoadSurface(catalogue.layers);
for(let u=-77.9;u<-65.3;u+=.6)for(let v=-48;v<-39.6;v+=.6){if(!inEntryPlanting(u,v))continue;const[x,z]=world(u,v);assert.equal(road.height(x,z,4),undefined,'New planting cannot replace the actual asphalt');}

const region=planRegion(entryPlantingBoundary);
for(const[u,v,w,h,d,,y]of shrubs){for(let i=0;i<32;i++){const a=i*Math.PI/16;assert(region.contains(u+Math.cos(a)*w*1.25,v+Math.sin(a)*d*1.25,-.23),'Rotated leaf silhouettes stay behind the stone and off the paths');}assert(y+2.2*h<11.45);}
let treeMeshes=0,treeVertices=0,maxTreeY=-Infinity,triangles=0;
planting.root.traverse(o=>{if(!o.isMesh)return;treeMeshes++;const p=o.geometry.attributes.position,q=new T.Vector3();triangles+=p.count/3;for(let i=0;i<p.count;i++){
 q.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);assert(inEntryPlanting(q.x,q.z,-.2),'Trees stay inside the bed, avoiding the Court path and stair');assert(q.y<11.45,'A real crown vertex must clear the bridge soffit');maxTreeY=Math.max(maxTreeY,q.y);treeVertices++;
}});
assert.equal(treeMeshes,6,'Three shared packed trees add only six material meshes');assert(triangles<35000,'Do not introduce heavy replacement tree geometry');
assert(Math.abs(maxTreeY-planting.stats.treeTop)<.001);
console.log(JSON.stringify({entryPlanting:'passed',floorSamples,maxFloorError,sideFaces,cutoutSamples,shrubs:shrubs.length,trees:planting.trees.length,treeMeshes,treeVertices,triangles,maxTreeY,bridgeClearance:CHATER_ENTRANCE.deck-.45-maxTreeY}));
