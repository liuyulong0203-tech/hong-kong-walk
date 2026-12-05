const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createChaterGarden,chaterLocal}=require('../app/chater-garden.ts'),{createChaterWander}=require('../app/chater-wander.ts'),{inChaterPool,inGardenBed}=require('../app/chater-water-layout.ts');
const garden=createChaterGarden(()=>4.035);
const ground=(x,y,z)=>garden.height(x,z,y),clear=(x,y,z)=>garden.canWalk(x,z,y+.85)&&Math.abs(ground(x,y,z)-y)<.1;
const wander=createChaterWander(clear,ground),starts=[],headings=new Set(),columns=new Set(),rows=new Set(),speeds=[];let curved=0,paths=0,checks=0;
assert(wander.sampleCount>400,'Not enough verified pavement area');
for(let i=0;i<130;i++){
 const start=wander.spawn();assert(start);starts.push(start);const local=chaterLocal(start[0],start[2]);columns.add(Math.floor(local.u/8));rows.add(Math.floor(local.v/8));
 let position=start,yaw=wander.heading();speeds.push(wander.speed());
 for(let journey=0;journey<3;journey++){
  const route=wander.plan(position,yaw,starts);assert(route,'Stranded visitor');assert.deepEqual(route[0],position,'Replanning moved the visitor');
  const a=route[0],b=route.at(-1),dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);
  if(route.some(p=>Math.abs((p[0]-a[0])*dz-(p[2]-a[2])*dx)/length>.25))curved++;
  headings.add(Math.floor((Math.atan2(route[1][0]-a[0],route[1][2]-a[2])+Math.PI)/(Math.PI/4))%8);
  for(let j=1;j<route.length;j++)for(const t of [0,.5,1]){
   const p=route[j-1].map((n,k)=>n+(route[j][k]-n)*t),q=chaterLocal(p[0],p[2]);
   assert(!inChaterPool(q.u,q.v)&&!inGardenBed(q.u,q.v),'Route crossed planting or water');
   assert(clear(...p),'Route crossed a modeled obstacle');assert(Math.abs(ground(...p)-p[1])<.08,'Route left its rendered ground');checks++;
  }
  position=route.at(-1);yaw=Math.atan2(dx,dz);paths++;
 }
}
const separation=starts.reduce((min,p,i)=>Math.min(min,...starts.slice(i+1).map(q=>Math.hypot(p[0]-q[0],p[2]-q[2]))),Infinity);
assert(separation>1.2,'Crowd spawned in a queue or overlapping group');assert(columns.size>=10&&rows.size>=11,'Crowd did not cover the park paving');
assert.equal(headings.size,8,'Walking directions are aligned');assert(curved>paths*.35,'Independent paths are still mostly straight lines');
assert(Math.max(...speeds)-Math.min(...speeds)>.5,'Walking speeds should vary');
console.log(JSON.stringify({walkableSamples:wander.sampleCount,visitors:starts.length,minimumStartSeparation:+separation.toFixed(2),headingOctants:headings.size,paths,curvedPaths:curved,surfaceChecks:checks}));
// Exercise the actor integration: park visitors must retain their independent
// routes after connecting city traffic, and move without respawn/route jumps.
const T=require('three'),{createCityLife}=require('../app/city-life.ts'),life=createCityLife({roads:[],walks:garden.walks.slice(0,8),tracks:[],trams:[]},[]);
life.setPedestrianGround(ground);life.setPedestrianClear(clear);
life.connectRoaming({plan:()=>undefined,stopDistance:()=>Infinity});
let previous=life.debugSnapshot().filter(p=>p.parkWander);assert(life.root.userData.parkPopulation.original>40,'Missing original park population');assert.equal(previous.length,Math.round(life.root.userData.parkPopulation.original*.35),'Park population is not 35% of its original count');assert(life.debugSnapshot().every((a,i)=>a.id===i),'Actor IDs no longer match lookup slots');
let maximumStep=0;
for(let frame=0;frame<220;frame++){
 life.update(.05,new T.Vector3(206,35,535));const current=life.debugSnapshot().filter(p=>p.parkWander);
 current.forEach((p,i)=>{const d=Math.hypot(p.position[0]-previous[i].position[0],p.position[2]-previous[i].position[2]);maximumStep=Math.max(maximumStep,d);assert(d<.1,'Replanning teleported a visitor');assert(clear(...p.position),JSON.stringify({issue:'Actor left verified paving',frame,id:p.id,position:p.position,ground:ground(...p.position),local:chaterLocal(p.position[0],p.position[2])}));});previous=current;
}
console.log(JSON.stringify({integratedVisitors:previous.length,simulatedSeconds:11,maximumFrameStep:+maximumStep.toFixed(4)}));
