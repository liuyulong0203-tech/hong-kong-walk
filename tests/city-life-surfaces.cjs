const fs=require('fs'),assert=require('assert'),root=require('path').resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const cases=[
  {name:'starts-at-first-point',count:16,lift:i=>i<=9?1:0,expected:()=>0,upgrades:0},
  {name:'ends-at-last-point',count:16,lift:i=>i>=6?1:0,expected:()=>0,upgrades:0},
  {name:'entire-route',count:16,lift:()=>1,expected:()=>0,upgrades:0},
  {name:'first-point-only',count:16,lift:i=>i===0?1:0,expected:()=>0,upgrades:0},
  {name:'last-point-only',count:16,lift:i=>i===15?1:0,expected:()=>0,upgrades:0},
  {name:'short-interior-run',count:16,lift:i=>i>=3&&i<=6?1:0,expected:()=>0,upgrades:0},
  {name:'continuous-interior-run',count:16,lift:i=>i>=3&&i<=12?1:0,expected:i=>i>=3&&i<=12?1:0,upgrades:1},
  {name:'steep-interior-run',count:16,lift:i=>i>=3&&i<=12?10:0,expected:()=>0,upgrades:0},
  {name:'boundary-then-valid-run',count:30,lift:i=>i<=9||i>=14&&i<=23?1:0,expected:i=>i>=14&&i<=23?1:0,upgrades:1},
  {name:'unchanged-ground-route',count:16,lift:()=>0,expected:()=>0,upgrades:0},
];
const routes=cases.map((test,row)=>({name:test.name,loop:false,trafficTarget:1,p:Array.from({length:test.count},(_,i)=>[1000+i*10,5,1000+row*40])}));
const life=require('../app/city-life.ts').createCityLife({roads:routes,walks:[],trams:[],tracks:[]},[]);
const cars=life.drivableVehicles();
assert.equal(cars.length,cases.length,'each scenario must exercise an actor route as well as the source road route');
let samples=0;
assert.doesNotThrow(()=>life.refineCentralSurfaces((x,z,y,forward)=>{
  const row=Math.round((z-1000)/40),i=Math.round((x-1000)/10);
  assert(Number.isFinite(forward.x)&&Number.isFinite(forward.y)&&Number.isFinite(forward.z),'route endpoint tangents remain finite');
  samples++;return y+cases[row].lift(i);
}),'surface refinement must skip incomplete elevated stretches at either route endpoint');
assert.equal(samples,2*cases.reduce((sum,test)=>sum+test.count,0),'both source roads and independently seeded actor routes are refined');
for(const test of cases){
  const car=cars.find(actor=>actor.route.data.name===test.name);assert(car,'missing actor for '+test.name);
  const points=car.route.points;
  assert.deepEqual(points.map(point=>point.y),Array.from({length:test.count},(_,i)=>5+test.expected(i)),test.name+' must preserve rejected stretches and elevate only continuous interior stretches');
  let length=0;
  assert.equal(car.route.distances[0],0);
  for(let i=1;i<points.length;i++){
    length+=points[i].distanceTo(points[i-1]);
    assert(Math.abs(car.route.distances[i]-length)<1e-9,test.name+' route sampling distances must follow the refined geometry');
  }
  assert(Math.abs(car.route.length-length)<1e-9,test.name+' route length must follow the refined geometry');
}
assert.equal(life.root.userData.elevatedTrafficStretches,2*cases.reduce((sum,test)=>sum+test.upgrades,0),'only the two valid interior stretches, on source and actor routes, may be upgraded');
console.log(JSON.stringify({status:'passed',scenarios:cases.length,samples,upgraded:life.root.userData.elevatedTrafficStretches,checkedRoutePoints:cases.reduce((sum,test)=>sum+test.count,0)}));
