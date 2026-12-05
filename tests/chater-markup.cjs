const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createGrassDriving}=require('../app/drive-grass.ts');
const drive=createGrassDriving(x=>x<0?4.125:null,(x,z)=>x>=0&&x<10&&z<10?4:undefined,()=>1);
assert.equal(drive.height(2,2,4.1),4.025);assert.equal(drive.height(-1,2,4.1),4.125);assert.equal(drive.height(12,2,4),null);assert.equal(drive.height(2,2,9),null);assert.equal(drive.speedFactor(2,2,4),.68);
const {applyChaterRoadMarkup}=require('../app/chater-road-markup.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts');
const catalogue=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json')),layers=catalogue.layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {name:l.name,p:new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength))};}),road=createRenderedRoadSurface(layers);
const data=JSON.parse(fs.readFileSync(root+'/public/city/junctions.json')),result=applyChaterRoadMarkup(data,road.height);assert(result.removed>=10);assert(result.extended>=1);
const {configureChaterBridges,murrayDeck}=require('../app/chater-murray.ts'),{CHATER_ENTRANCE,cutEntranceFloor}=require('../app/chater-entrance.ts');
const bridges=JSON.parse(fs.readFileSync(root+'/public/city/central-detail.json'));configureChaterBridges(bridges,()=>4.7);const link=bridges.bridges.find(b=>b.source.photoEnclosed);assert(link);assert(Math.hypot(link.p.at(-1)[0]-link.p[0][0],link.p.at(-1)[2]-link.p[0][2])>30);assert.equal(link.p[0][1],CHATER_ENTRANCE.deck);assert.equal(murrayDeck(-37.6),CHATER_ENTRANCE.deck);
assert.equal(cutEntranceFloor(new Float32Array([-50,4.5,-45,-49,4.5,-45,-49,4.5,-44])).length,0);
const {PhotoGeometry}=require('../app/photo-geometry.ts'),{buildPlazaStair}=require('../app/chater-plaza-edge.ts'),T=require('three'),g=new PhotoGeometry(),mat=new T.MeshStandardMaterial(),ramp=buildPlazaStair(g,()=>4.2,mat,mat);assert.equal(ramp.stats.steps,0);let prev=ramp.height(-30,54.5);for(let v=54.6;v<63.7;v+=.1){const h=ramp.height(-30,v);assert(h<=prev+.001);assert(prev-h<.03);prev=h;}
console.log(JSON.stringify({grass:'paved/grass/water/elevation cases passed',road:result,bridgeSpan:Math.hypot(link.p.at(-1)[0]-link.p[0][0],link.p.at(-1)[2]-link.p[0][2]),deck:CHATER_ENTRANCE.deck,ramp:ramp.stats,entranceCut:'passed'}));
const {createChaterGarden,chaterWorld}=require('../app/chater-garden.ts');const garden=createChaterGarden(()=>4.035);garden.root.updateMatrixWorld(true);let samples=0;
const ray=new T.Raycaster();for(let v=-47.8;v< -40.8;v+=.19){const [x,z]=chaterWorld(-48,v),expected=garden.height(x,z,5.65);assert(expected!==undefined);ray.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));const hits=ray.intersectObject(garden.root,true).filter(h=>!h.object.name.includes('foliage'));assert(hits.length);assert(Math.abs(hits[0].point.y-expected)<.07,JSON.stringify({v,rendered:hits[0].point.y,expected}));samples++;}
let sculpture=false;garden.root.traverse(o=>{if(o.material?.name==='Chater_garden_sculpture')sculpture=true;});assert.equal(sculpture,false);console.log(JSON.stringify({entranceGeometryAndWalkingSamples:samples,sculptureAbsent:true}));
// Test visible geometry against the player's real floor sampler. In particular,
// float32 boundary rounding and cutting stair openings must not lift the slope
// above collision, leaving the player walking inside the white stone.
const whiteShore=[];garden.root.traverse(o=>{if(o.isMesh&&o.material?.name==='Chater_white_sloping_pool_shore')whiteShore.push(o);});assert(whiteShore.length);
const shoreSamples=[[-28.143,54.523],[-25.423,42.523],[-25.253,42.223],[-24.743,27.523],[-24.403,30.823],[-24.403,38.623]];
for(const [u,v]of shoreSamples){const [x,z]=chaterWorld(u,v),expected=garden.height(x,z,5.65);ray.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));const hit=ray.intersectObjects(whiteShore,false)[0];assert(hit,JSON.stringify({u,v,missingWhiteShore:true}));assert(Math.abs(hit.point.y-expected)<.05,JSON.stringify({u,v,rendered:hit.point.y,collision:expected}));}
// The two former triangular-shore samples now belong to the continuous plaza.
const restoredPlaza=[];garden.root.traverse(o=>{if(o.isMesh&&o.material?.name==='Chater_plaza_200x100_running_bond')restoredPlaza.push(o);});
for(const[u,v]of [[-48.883,-4.577],[-48.033,-24.077]]){const[x,z]=chaterWorld(u,v),expected=garden.height(x,z,5.65);ray.set(new T.Vector3(x,8,z),new T.Vector3(0,-1,0));assert.equal(ray.intersectObjects(whiteShore,false).length,0);const hit=ray.intersectObjects(restoredPlaza,false)[0];assert(hit);assert(Math.abs(hit.point.y-expected)<.01);}
const gardenHeight=(u,v)=>{const [x,z]=chaterWorld(u,v);return garden.height(x,z,5.65);};
// Approach the south ramp from each part of its full width, including the end
// touching the white slope. A monotone isolated ramp can still hide a high lip.
for(const u of [-33.5,-32,-30,-28.5,-28,-27.5,-27.25]){const before=gardenHeight(u,54.44),after=gardenHeight(u,54.46);assert(Math.abs(before-after)<.04,JSON.stringify({southRampLip:{u,before,after}}));}
// The north end of the lower forecourt blends back into the entrance; both
// sides of the white shore must follow that blend, rather than a fixed 5.2 m.
const shoreOuter=[[-45.3,-37.5],[-51.4,-7.6],[-37,9.7],[-25.5,19.1],[-24.4,32.3],[-25.7,45],[-28.2,54.7]];
for(const [segment,t]of [[1,.05],[1,.15],[3,.85],[3,.95]]){const a=shoreOuter[segment-1],b=shoreOuter[segment],du=b[0]-a[0],dv=b[1]-a[1],length=Math.hypot(du,dv),u=a[0]+du*t,v=a[1]+dv*t,nu=-dv/length*.025,nv=du/length*.025,outside=gardenHeight(u+nu,v+nv),inside=gardenHeight(u-nu,v-nv);assert(Math.abs(outside-inside)<.04,JSON.stringify({shoreOuterLip:{u,v,outside,inside}}));}
console.log(JSON.stringify({shoreGeometryAndWalkingSamples:shoreSamples.length,reclaimedPlazaSamples:2,southRampSeams:7,shoreOuterSeams:4}));
