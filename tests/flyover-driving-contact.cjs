const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),ts=require('typescript'),T=require('three');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createFlyoverWalls}=require('../app/flyover-wall-contact.ts'),{createVehicleDriving}=require('../app/vehicle-driving.ts');
const {vehicleSurfaceContact}=require('../app/vehicle-surface-contact.ts');
class Events{addEventListener(){}removeEventListener(){}}
global.window=new Events();global.document=new Events();
const flat=()=>10;
function session(position,yaw,speed,surface,clear,slide){
 const v={id:1,kind:'suv',width:2,length:4.6,yaw,pitch:0,s:0,position:new T.Vector3(...position)};
 const keys=new Set(),drive=createVehicleDriving(new T.PerspectiveCamera(),new Events(),keys,surface,clear,()=>0,()=>1,undefined,slide);
 drive.enter(v);v.speed=speed;return {v,drive,keys};
}
const wall=createFlyoverWalls();wall.add([0,10,-100],[0,10,100]);
function straight(angle,speed,dt){
 const start=[-2.8,10,0],clear=(v,x,y,z,yaw)=>Math.abs(Math.sin(yaw))*v.length/2+Math.abs(Math.cos(yaw))*v.width/2+x<=-.23;
 const car=session(start,angle,speed,flat,clear,wall.slide),free=session(start,angle,speed,flat,()=>true);
 car.keys.add('a');free.keys.add('a');
 const ticks=Math.round(3/dt);let firstDamage=0;
 for(let i=0;i<ticks;i++){
  car.drive.update(dt);free.drive.update(dt);
  assert(Math.abs(car.v.speed-free.v.speed)<1e-8,'contact preserves the same speed as free driving');
  assert(clear(car.v,car.v.position.x,10,car.v.position.z,car.v.yaw),'no part of the body crosses the barrier');
  if(!firstDamage&&car.v.damage)firstDamage=car.v.damage;
 }
 assert(Math.abs(Math.sin(car.v.yaw))<.05);assert(car.v.damage>firstDamage&&car.drive.info().damage>0);
 assert(Math.abs(car.v.s-free.v.s)<1e-8&&!car.drive.info().blocked);
 const wear=car.v.damage;car.v.speed=0;for(let i=0;i<30;i++)car.drive.update(dt);assert.equal(car.v.damage,wear);
 car.v.speed=speed;car.keys.clear();car.keys.add('d');for(let i=0;i<20;i++)car.drive.update(dt);
 assert(car.v.position.x<-1.32,'steering away releases wall contact');
 car.drive.dispose();free.drive.dispose();return wear;
}
const wear30=straight(.31,14,1/30),wear60=straight(.31,14,1/60);
assert(Math.abs(wear30-wear60)<.004,[wear30,wear60].join(', '));straight(-.34,-6,1/60);
const under=session([-1.2,3,0],.3,10,()=>3,()=>true,wall.slide);under.drive.update(.1);assert(!under.v.damage&&under.v.yaw===.3,'traffic under the bridge does not contact its wall');under.drive.dispose();
const obstruction=session([-1.32,10,0],0,12,flat,()=>false,wall.slide);obstruction.drive.update(.05);assert(obstruction.drive.info().blocked,'a second obstacle still prevents sliding through it');obstruction.drive.dispose();

// Run the real uploaded SUV controller against clipped barrier segments and tyre
// contacts from the two curved Hong Kong flyovers, in both directions.
const read=f=>JSON.parse(fs.readFileSync(path.join(__dirname,'../public/city',f),'utf8'));
const data=read('central-detail.json'),env=read('environment.json'),act=read('activity-paths.json');
require('../app/boc-lippo-flyover.ts').configureBocLippoFlyover(data,env,act);
const street=Object.fromEntries(['trees','shrubs','stops','grates','poles','grassFiles','crossings','crossingBases','beacons','wireSpans'].map(k=>[k,[]]));
const dom=global.document;delete global.document;
const detail=require('../app/central-detail.ts').createCentralDetail(data,env,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();global.document=dom;
const surface=(x,z,y)=>detail.drivableHeight(x,z,y)??null,clear=(v,x,y,z,yaw)=>vehicleSurfaceContact(x,z,y,yaw,v.width,v.length,surface,(px,pz,h)=>detail.canWalk(px,pz,h+.8));
const runs=[];
for(const id of [787,788])for(const sign of [-1,1]){
 const points=data.bridges[id].p,index=Math.floor(points.length*.5),p=points[index],next=points[index+sign],yaw=Math.atan2(next[0]-p[0],next[2]-p[2])+.55;
 const car=session(p,yaw,10,surface,clear,detail.flyoverSlide);car.keys.add('w');car.keys.add('a');
 for(let i=0;i<75;i++){car.drive.update(1/60);assert(!car.drive.info().blocked,'real curve stopped at '+id+'/'+sign+' frame '+i);assert(clear(car.v,car.v.position.x,car.v.position.y,car.v.position.z,car.v.yaw));}
 assert(car.v.damage>0&&car.v.speed>10,JSON.stringify({id,sign,index,p,yaw,damage:car.v.damage,speed:car.v.speed,pos:car.v.position}));runs.push({id,sign,metres:+car.v.s.toFixed(1),damage:car.drive.info().damage});car.drive.dispose();
}
detail.dispose();console.log({wear30,wear60,runs});
