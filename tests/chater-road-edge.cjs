const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{repairChaterRoadEdge}=require('../app/chater-road-edge.ts'),{terrainHeight,makeRoads}=require('../app/city-model.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{pavementOuter,pavementInner,pavementPlan}=require('../app/chater-site-plan.ts'),{chaterRoadRepairRing,buildRoundedStreetCorner}=require('../app/chater-street-corner.ts'),{createChaterYellowBox}=require('../app/chater-road-markup.ts'),{PhotoGeometry}=require('../app/photo-geometry.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),catalogue=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json')),ground=(x,z)=>terrainHeight(environment,x,z),C=Math.cos(.278),S=Math.sin(.278),world=(u,v)=>[206+u*C-v*S,535+u*S+v*C],local=(x,z)=>[(x-206)*C+(z-535)*S,-(x-206)*S+(z-535)*C];
for(const layer of catalogue.layers){const b=fs.readFileSync(root+'/public/city/'+layer.file);layer.p=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength));}
const original=createRenderedRoadSurface(catalogue.layers),stats=repairChaterRoadEdge(catalogue.layers,ground),surface=createRenderedRoadSurface(catalogue.layers);assert(stats.repaired);assert(stats.asphaltTriangles<6000,'The narrow local repair must not add a dense city-sized mesh.');
const patch=catalogue.layers.find(l=>l.file==='generated-chater-road-edge'),paint=catalogue.layers.find(l=>l.file==='generated-chater-road-edge-markings');assert(patch&&paint);assert.equal(patch.color,catalogue.layers.find(l=>l.name==='asphalt').color);
let gapSamples=0,seamSamples=0,maxSeamError=0;
for(let i=1;i<pavementOuter.length;i++){
 const a=pavementOuter[i-1],b=pavementOuter[i],A=chaterRoadRepairRing[i-1],B=chaterRoadRepairRing[i];
 for(const s of [.1,.4,.7,.95]){
  const u=a[0]+(b[0]-a[0])*s,v=a[1]+(b[1]-a[1])*s,U=A[0]+(B[0]-A[0])*s,V=A[1]+(B[1]-A[1])*s;
  for(const t of [.08,.3,.6,.97]){const[x,z]=world(u+(U-u)*t,v+(V-v)*t),h=surface.height(x,z,ground(x,z));assert(h!==undefined,JSON.stringify({missingSharedDriveSurface:{i,s,t}}));if(original.height(x,z,ground(x,z))===undefined)gapSamples++;}
  for(const t of [.999,1.001]){const[x,z]=world(u+(U-u)*t,v+(V-v)*t),before=original.height(x,z,ground(x,z)),after=surface.height(x,z,ground(x,z));assert(before!==undefined&&after!==undefined,JSON.stringify({missingSeam:{i,s,t,u,v,U,V,before,after}}));const error=Math.abs(after-before);maxSeamError=Math.max(maxSeamError,error);assert(error<.006,JSON.stringify({roadSeam:{i,s,t,before,after,error}}));seamSamples++;}
 }
}
assert(gapSamples>30,'The test must cover the old undrivable gap, not just existing asphalt.');
// The widest former hole, beside the bus stops, must inherit the actual road
// datum. The decorative patch used ground + .012 and sat about 16 cm too low.
const p=pavementOuter[9],a=pavementInner[9],length=Math.hypot(p[0]-a[0],p[1]-a[1]),nx=(p[0]-a[0])/length,nv=(p[1]-a[1])/length,[gx,gz]=world(p[0]+nx*2,p[1]+nv*2),[rx,rz]=world(p[0]+nx*8,p[1]+nv*8),roadOffset=original.height(rx,rz,ground(rx,rz))-ground(rx,rz),gapHeight=surface.height(gx,gz,ground(gx,gz));assert.equal(original.height(gx,gz,ground(gx,gz)),undefined);assert(Math.abs(gapHeight-ground(gx,gz)-roadOffset)<.004);

// The actual makeRoads path supplies the same asphalt texture and the same
// triangle positions used by the tyre sampler; no separate coloured patch.
const asphaltTexture=new T.Texture(),roads=makeRoads(environment,{...catalogue,layers:catalogue.layers.filter(l=>l.name==='asphalt')},{asphalt:asphaltTexture,paving:new T.Texture()});roads.updateMatrixWorld(true);const roadMeshes=[];roads.traverse(o=>{if(o.isMesh){assert.equal(o.name,'Road_asphalt');assert.equal(o.material.map,asphaltTexture);roadMeshes.push(o);}});
const ray=new T.Raycaster(new T.Vector3(gx,10,gz),new T.Vector3(0,-1,0)),hit=ray.intersectObjects(roadMeshes,false)[0];assert(hit);assert(Math.abs(hit.point.y-gapHeight)<.00001);
for(let i=0;i<patch.p.length;i+=9){const u=(patch.p[i]+patch.p[i+3]+patch.p[i+6])/3,v=(patch.p[i+2]+patch.p[i+5]+patch.p[i+8])/3,[x,z]=local(u,v);assert(!pavementPlan.contains(x,z,-.002),'New asphalt crosses the pedestrian boundary.');}
let markingVertices=0;for(let i=0;i<paint.p.length;i+=3){const x=paint.p[i],y=paint.p[i+1],z=paint.p[i+2],[u,v]=local(x,z);assert(!pavementPlan.contains(u,v,.02));assert(Math.abs(y-(surface.height(x,z,ground(x,z))+.025))<.00002);markingVertices++;}
assert(stats.whiteEdgeSegments>400);
const yellow=createChaterYellowBox(surface.height);yellow.traverse(o=>{if(!o.isMesh)return;const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),[u,v]=local(x,z);assert(!pavementPlan.contains(u,v,.349));assert(Math.abs(y-(surface.height(x,z,ground(x,z))+.025))<.00002);}});
const corner=new PhotoGeometry();buildRoundedStreetCorner(corner,new T.Group(),ground,new T.MeshStandardMaterial(),new T.MeshStandardMaterial());assert(![...corner.bins.keys()].some(m=>m.name==='Road_asphalt'),'The obsolete visual-only asphalt patch must be removed.');
assert.equal(repairChaterRoadEdge(catalogue.layers,ground).repaired,false,'Applying the local repair twice must not duplicate road layers.');
console.log(JSON.stringify({chaterRoadEdge:'passed',...stats,gapSamples,seamSamples,maxSeamError,markingVertices,sharedRenderedAndDrivingHeight:gapHeight,roadDatumOffset:roadOffset}));
