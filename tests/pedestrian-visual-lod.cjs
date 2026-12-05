const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{pedestrianVisualLevel:level,buildDetailedPedestrian,buildMediumPedestrian,pedestrianTriangleCount}=require('../app/pedestrian-visual-lod.ts'),{createCityLife}=require('../app/city-life.ts');
assert.equal(level(25),'near');assert.equal(level(25.01),'medium');assert.equal(level(35,'near'),'near');assert.equal(level(36.01,'near'),'medium');
assert.equal(level(2500),'medium');assert.equal(level(2500.01,'medium'),'hidden');assert.equal(level(2500.01,'near'),'hidden');assert.equal(level(Infinity),'hidden');
const triangles=[];
for(let i=0;i<6;i++){
 const near=buildDetailedPedestrian(i),medium=buildMediumPedestrian(i),n=pedestrianTriangleCount(near),m=pedestrianTriangleCount(medium);assert(m<n*.18);
 const a=new T.Box3().setFromObject(near),b=new T.Box3().setFromObject(medium);assert(Math.abs(a.min.y-b.min.y)<.015);assert(Math.abs(a.max.y-b.max.y)<.035);
 for(const name of ['leftArm','rightArm','leftLeg','rightLeg'])assert(near.getObjectByName(name).position.distanceTo(medium.getObjectByName(name).position)<.001);
 assert.deepEqual(near.children[0].material.color,medium.children[0].material.color);assert(near.userData.facialFeatures.includes('mouth'));triangles.push({style:i,near:n,medium:m});
}
const life=createCityLife({roads:[{loop:false,p:[[1000,0,1008],[1300,0,1008]]}],walks:[{loop:false,p:[[1000,0,1000],[1250,0,1000]]}],trams:[],tracks:[]},[]);life.setPaused(true);
const snapshot=life.debugSnapshot(),person=snapshot.find(a=>a.kind==='person'),point=new T.Vector3(...person.position),player={x:point.x,y:point.y,z:point.z,radius:.4},camera=point.clone().add(new T.Vector3(0,2,18));
life.update(0,camera,player);
const visible=life.stats().pedestrianVisual,dist=a=>new T.Vector3(...a.position).distanceToSquared(point);
assert.equal(visible.anchorKind,'player');assert.deepEqual(visible.anchor,point.toArray());assert.equal(visible.nearPedestrians+visible.mediumPedestrians,snapshot.filter(a=>a.kind==='person'&&dist(a)<=2500).length);
assert.equal(visible.hiddenPedestrians,snapshot.filter(a=>a.kind==='person'&&dist(a)>2500).length);assert.equal(visible.visibleTraffic,snapshot.filter(a=>a.kind!=='person'&&!a.dormant&&dist(a)<=2500).length);
let actualPedestrians=0;life.root.traverse(o=>{if(o.isInstancedMesh&&/^pedestrian_\d+(_medium)?_body$/.test(o.name))actualPedestrians+=o.count;});assert.equal(actualPedestrians,visible.nearPedestrians+visible.mediumPedestrians);
const car=life.drivableVehicles().find(a=>!a.dormant);assert(car);life.takeVehicle(car.id);life.update(0,new T.Vector3(-500,100,-500),player);const driven=life.stats().pedestrianVisual;assert.equal(driven.anchorKind,'vehicle');assert.deepEqual(driven.anchor,car.position.toArray());assert(driven.visibleTraffic>=1,'controlled vehicle remains rendered even when the camera is remote');
const hp=life.debugSnapshot().find(a=>a.id===person.id).healthPoints;assert.equal(hp,100);life.releaseVehicle();life.update(0,point.clone().addScalar(1000));assert.equal(life.stats().pedestrianVisual.nearPedestrians+life.stats().pedestrianVisual.mediumPedestrians,0);assert.equal(life.stats().pedestrianVisual.visibleTraffic,0);
assert.equal(life.shootPedestrian(person.id,new T.Vector3(0,0,1)).hit,true,'render culling must not delete gameplay actors');assert.equal(life.debugSnapshot().find(a=>a.id===person.id).healthPoints,50);
life.setExporting(true);assert(life.stats().pedestrianVisual.nearPedestrians>=snapshot.filter(a=>a.kind==='person').length,'export retains the source crowd');
console.log(JSON.stringify({status:'passed',triangles,nearRange:5,mediumRange:50,strictCutoff:50,scenarios:['near hysteresis','hard 50m edge','same palettes/pivots/ground contact','real instance counts','player anchor','driver anchor','hidden actors retain combat state','export preservation']}));
