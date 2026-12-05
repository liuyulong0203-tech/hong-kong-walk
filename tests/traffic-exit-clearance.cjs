const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCityLife}=require('../app/city-life.ts'),{bodiesOverlap}=require('../app/walk-collision.ts'),fixture=require('./fixtures/henderson-traffic-exit.json'),results=[];
for(const fps of[20,60]){
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),cars=life.drivableVehicles(),Route=cars[0].route.constructor;
 const journey=p=>({p,length:p.reduce((n,v,i)=>n+(i?new T.Vector3(...v).distanceTo(new T.Vector3(...p[i-1])):0),0),gates:[],end:{to:{p:p.at(-1)}}});
 life.connectRoaming({plan:position=>journey([position,[position[0],position[1],position[2]+1000]]),stopDistance:()=>Infinity});
 for(let i=0;i<cars.length;i++){
  const a=cars[i],f=fixture.cars[i];if(!f){a.dormant=true;continue;}
  a.route=new Route({p:f.route,loop:false});a.journey=journey(f.route);a.s=f.s;a.position.fromArray(f.position);a.yaw=f.yaw;a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));a.width=f.body.width-.5;a.length=f.body.length-.5;a.speed=f.speed;a.baseSpeed=9.86;a.push=undefined;
 }
 const travel=fixture.cars.map(()=>0),previous=cars.slice(0,fixture.cars.length).map(a=>a.position.clone());let contacts=0,maxFrame=0;
 // The crossing leader initially shortens both look-ahead probes. Its follower
 // must clear before the turning car enters that follower's occupied space.
 // Giving the turning car priority strands both cars nose to nose at t202.
 for(let tick=0;tick<fps*12;tick++){
  life.update(1/fps,new T.Vector3(250,15,550));const snap=life.debugSnapshot().filter(a=>!a.dormant);
  assert.equal(snap.length,fixture.cars.length,'every recorded car must remain active');assert(!snap.some(a=>a.push),'clearance cannot use collision pushes');
  for(let i=0;i<fixture.cars.length;i++){const d=cars[i].position.distanceTo(previous[i]);maxFrame=Math.max(maxFrame,d);travel[i]+=d;previous[i].copy(cars[i].position);for(let j=i+1;j<snap.length;j++)if(bodiesOverlap(snap[i].body,snap[j].body,.1))contacts++;}
 }
 assert.equal(contacts,0);assert(maxFrame<10/fps+.01,'clearance cannot teleport a visible car');
 assert(travel[0]>25&&travel[1]>40,JSON.stringify({fps,travel,final:life.debugSnapshot()}));
 assert.equal(life.trafficLifecycle().retired,0);assert.equal(life.trafficLifecycle().spawned,0);
 results.push({scenario:'recorded-henderson-occupied-exit',fps,travel,contacts,maxFrame});
}
console.log(JSON.stringify({trafficExitClearance:'passed',results}));
