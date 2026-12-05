const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),data=read('central-detail.json'),env=read('environment.json'),stair=data.bridges.find(b=>b.source.photoPavilion),original=JSON.stringify(stair);
assert.equal(stair.width,3.6);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=require('../app/central-detail.ts').createCentralDetail({...data,bridges:[stair]},{...env,roads:[]},street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
const pavilion=[],deck=[];detail.root.traverse(o=>{if(!o.isMesh)return;if(/^Garden_Road_/.test(o.material.name))pavilion.push(o);if(o.material.name==='Bridge_surface_deck')deck.push(o);});
assert(pavilion.length>=3);assert(deck.length);
const ray=new T.Raycaster(),cast=(a,b,meshes)=>{ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b);return ray.intersectObjects(meshes,false)[0];};
let floorSamples=0,verticalRays=0,travelRays=0,lateralRays=0,clearanceRays=0;
const clear=(a,b)=>{const hit=cast(a,b,pavilion);assert(!hit,JSON.stringify({blockedBy:hit?.object.material.name,at:hit?.point.toArray(),from:a.toArray(),to:b.toArray()}));};
for(let segment=1;segment<stair.p.length;segment++){
 const a=new T.Vector3(...stair.p[segment-1]),b=new T.Vector3(...stair.p[segment]),direction=b.clone().sub(a),length=Math.hypot(direction.x,direction.z),normal=new T.Vector3(direction.z/length,0,-direction.x/length),points=[];
 for(let station=0;station<=80;station++){
  const centre=a.clone().lerp(b,.002+.996*station/80),row=[];
  for(const offset of[-1.75,-1.4,-.7,0,.7,1.4,1.75]){
   const p=centre.clone().addScaledVector(normal,offset),floor=cast(p.clone().add(new T.Vector3(0,1,0)),p.clone().add(new T.Vector3(0,-1,0)),deck);assert(floor,'Missing actual stair tread / landing');p.y=floor.point.y;floorSamples++;row.push(p);
   clear(p.clone().add(new T.Vector3(0,.1,0)),p.clone().add(new T.Vector3(0,2,0)));verticalRays++;
  }
  for(const height of[.1,.5,1,1.5,2]){clear(row[0].clone().add(new T.Vector3(0,height,0)),row.at(-1).clone().add(new T.Vector3(0,height,0)));lateralRays++;}
  if(points.length)for(let i=0;i<row.length;i++)for(const height of[.1,.5,1,1.5,2]){clear(points.at(-1)[i].clone().add(new T.Vector3(0,height,0)),row[i].clone().add(new T.Vector3(0,height,0)));travelRays++;}
  points.push(row);
 }
 // Test 25 cm beyond both sides of the full return width as well. This catches
 // a moved end post that clears the centreline but still intrudes into the exit.
 if(segment===2)for(const offset of[-2.05,2.05])for(const height of[.1,.5,1,1.5,2]){
  clear(a.clone().addScaledVector(normal,offset).add(new T.Vector3(0,height,0)),b.clone().addScaledVector(normal,offset).add(new T.Vector3(0,height,0)));clearanceRays++;
 }
}
// The fix must retain the existing roof and opposite wall, rather than deleting
// the enclosure or moving any stair / landing to make clearance tests pass.
const a=new T.Vector3(...stair.p[0]),b=new T.Vector3(...stair.p[1]),mid=a.clone().lerp(b,.5),d=b.clone().sub(a),n=new T.Vector3(d.z,0,-d.x).normalize();
const roof=cast(new T.Vector3(mid.x,16,mid.z),new T.Vector3(mid.x,14,mid.z),pavilion);assert(roof&&Math.abs(roof.point.y-14.54)<.15);
assert(cast(mid.clone().addScaledVector(n,-4).setY(12),mid.clone().setY(12),pavilion),'Opposite side enclosure should remain');
assert.equal(JSON.stringify(stair),original,'Pavilion correction must not alter actual stairs');
console.log(JSON.stringify({gardenRoadPavilionExit:'passed',floorSamples,verticalRays,travelRays,lateralRays,clearanceRays,stairWidth:stair.width,exitEnvelopeWidth:4.1}));
