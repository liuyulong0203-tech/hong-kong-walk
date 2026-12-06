const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const read=n=>JSON.parse(fs.readFileSync(path.join(root,'public/city',n+'.json')));
const T=require('three'),data=read('central-detail'),env=read('environment');
const {configureFenwickFlyover}=require('../app/fenwick-flyover.ts');
const {createCentralDetail}=require('../app/central-detail.ts');
const {vehicleSurfaceContact}=require('../app/vehicle-surface-contact.ts');
const {createRenderedRoadSurface}=require('../app/road-surface.ts');
const {createCityRoaming}=require('../app/city-roaming.ts');
const ds=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const ramp=data.bridges.find(b=>ds(b.p[0],[958.173,0,524.119])<.1);
const upper=data.bridges.find(b=>ds(b.p[0],ramp.p.at(-1))<.1);
const oldToe=ramp.p[0],oldSlope=(ramp.p[1][1]-oldToe[1])/ds(ramp.p[1],oldToe);
const layers=read('road-surfaces').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(path.join(root,'public/city',l.file));return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};});
const asphalt=createRenderedRoadSurface(layers);
const before=data.bridges.map(b=>JSON.stringify(b));
const result=configureFenwickFlyover(data,env,layers);
assert(result);assert.equal(configureFenwickFlyover(data,env,layers),undefined);
assert.equal(before.filter((s,i)=>s!==JSON.stringify(data.bridges[i])).length,2);
const {points,grade,length}=result,toe=points[0],deck=env.roads.find(r=>r.p[0][0]===toe[0]&&r.oneWay);
assert.deepEqual(deck.p,[...ramp.p,...upper.p.slice(1)]);assert.equal(deck.width,ramp.width);
assert(oldSlope>.6&&length>120&&grade<.075&&ds(oldToe,toe)>38);
const bounds=points.slice(1).map((b,i)=>(b[1]-points[i][1])/ds(b,points[i]));
assert(bounds.every(g=>Math.abs(g)<.075));assert(bounds.slice(1).every((g,i)=>Math.abs(g-bounds[i])<.011));
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail({...data,bridges:[ramp,upper]},env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());
detail.finish();detail.root.updateMatrixWorld(true);
const decks=[],ray=new T.Raycaster();detail.root.traverse(o=>{if(o.isMesh&&o.material.name==='Bridge_surface_asphalt')decks.push(o)});
function support(x,z,y){const floor=asphalt.height(x,z,y),bridge=detail.drivableHeight(x,z,y);
 if(bridge!==undefined&&(floor===undefined||bridge>=floor-.08))return bridge;
 return floor!==undefined&&Math.abs(floor-y)<2?floor+.025:null;}
const contact=(x,z,y,yaw,w,l)=>vehicleSurfaceContact(x,z,y,yaw,w,l,support,(a,b,h)=>detail.vehicleHeadroomClear(a,b,h,1.8));
for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],dx=b[0]-a[0],dz=b[2]-a[2],dist=ds(a,b);
 const x=(a[0]+b[0])/2,z=(a[2]+b[2])/2,y=(a[1]+b[1])/2;
 for(const side of [-2.8,0,2.8]){const X=x+dz/dist*side,Z=z-dx/dist*side;
 ray.set(new T.Vector3(X,y+1,Z),new T.Vector3(0,-1,0));ray.far=2;
 const hit=ray.intersectObjects(decks,false)[0];assert(hit,'Hole at segment '+i);
 assert(Math.abs(hit.point.y+.03-support(X,Z,y))<.003,'Collision mismatch at '+i);}
 assert(contact(x,z,y+.03,Math.atan2(dx,dz),1.9,4.7),'Car contact at '+i);}
const landing=ramp.source.roadLanding;
for(const lateral of [-3,0,3]){const a=points[1],nx=(a[2]-toe[2])/ds(a,toe),nz=(toe[0]-a[0])/ds(a,toe);
 const X=toe[0]+nx*lateral,Z=toe[2]+nz*lateral,paved=asphalt.height(X,Z,toe[1]);
 assert(Math.abs(toe[1]+lateral*(nx*landing.gx+nz*landing.gz)-paved)<.03);}
const routes=createCityRoaming(env.roads,[],{junctions:[]},contact,()=>true);
const idx=Math.floor(points.length/2),a=points[idx],b=points[idx+1];
assert(routes.plan(a,Math.atan2(b[0]-a[0],b[2]-a[2]),1.9,4.7,()=>.37)?.length>30);
console.log({length,oldSlope,maxGrade:Math.max(...bounds),toeExtension:ds(oldToe,toe),vehicleSamples:bounds.length});
