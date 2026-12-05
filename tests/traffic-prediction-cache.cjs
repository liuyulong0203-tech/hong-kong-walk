const fs=require('fs'),path=require('path'),Module=require('module'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
const compile=s=>ts.transpileModule(s,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
require.extensions['.ts']=(m,f)=>m._compile(compile(fs.readFileSync(f,'utf8')),f);
const file=root+'/app/traffic-flow.ts',source=fs.readFileSync(file,'utf8'),baselineModule=new Module(file,module);baselineModule.filename=file;baselineModule.paths=Module._nodeModulePaths(path.dirname(file));
// Keep arbitration, sweeps and signals identical; bypass both optimizations.
const bypass=source.replace('function predicted(a:TrafficAgent,d:number){','function predicted(a:TrafficAgent,d:number){return a.at(d);').replace('function withinTravel(a:TrafficAgent,bodies:StreetBody[],max:number){','function withinTravel(a:TrafficAgent,bodies:StreetBody[],max:number){return bodies;');assert.notEqual(bypass,source);baselineModule._compile(compile(bypass),file);
const flowModule=require('../app/traffic-flow.ts'),cached=flowModule.createTrafficFlow,uncached=baselineModule.exports.createTrafficFlow;
let queries=0,revision=0,pathOffset=0;
const body={x:0,y:0,z:0,yaw:0,width:2,length:4,height:2},other={x:0,y:0,z:15,yaw:0,width:2,length:4,height:2};
const a={id:0,body:()=>body,parked:()=>false,predictionRevision:()=>revision,at:d=>{queries++;return{...body,z:body.z+d+pathOffset};}},b={id:1,body:()=>other,parked:()=>true,at:()=>({...other})};
const flow=cached();flow.begin([a,b]);flow.sweep(a,8);const first=queries;flow.sweep(a,8);assert.equal(queries,first,'identical exact-distance probes reuse geometry');
body.x=.01;flow.sweep(a,8);assert(queries>first,'in-place body mutation invalidates predictions');
let previous=queries;revision++;flow.sweep(a,8);assert(queries>previous,'station revision invalidates even at an identical pose');
previous=queries;flow.sweep(a,8.00000001);assert(queries>previous,'nearby floating-point distances are never quantized together');
previous=queries;flow.begin([a,b]);flow.sweep(a,8);assert(queries>previous,'a new tick invalidates old road/ground geometry');
pathOffset=8;revision++;const plain=uncached();plain.begin([a,b]);assert.equal(flow.sweep(a,8),plain.sweep(a,8),'a changed path at the same body pose uses new predictions');
flow.begin([]);pathOffset=0;flow.begin([a,b]);plain.begin([a,b]);assert.equal(flow.sweep(a,8),plain.sweep(a,8),'retired IDs cannot retain old path results');

// The broad phase accepts only an explicit conservative bound. Test turning,
// drift, tilted/round bodies, boundary distances and arbitrary unbounded paths.
let broadPhaseCases=0;
for(const shape of ['straight','curve','drift','round','unbounded'])for(let offset=-.5;offset<=.5;offset+=.125){
 const origin={x:0,y:0,z:0,yaw:.31,width:2,length:4,height:2,round:shape==='round'},max=8;
 const moving={id:10,body:()=>origin,parked:()=>false,
  at:d=>({...origin,x:shape==='curve'?8*(1-Math.cos(d/8)):shape==='unbounded'?d*3:shape==='drift'?3:0,z:shape==='curve'?8*Math.sin(d/8):d,yaw:shape==='curve'?d/8:origin.yaw}),
  ...(shape==='unbounded'?{}:{maxDisplacement:d=>d+(shape==='drift'?3:0)})};
 const target=moving.at(max),obstacle={id:11,body:()=>({...target,x:target.x+offset,z:target.z+3.8+offset,yaw:-.43,width:3,length:5,height:2,round:shape==='round'}),at:()=>obstacle.body(),parked:()=>true};
 const fast=cached(),slow=uncached();fast.begin([moving,obstacle]);slow.begin([moving,obstacle]);assert.equal(fast.sweep(moving,max),slow.sweep(moving,max),shape+' broad-phase boundary');broadPhaseCases++;
}
// A slope can meet a deck initially above the car: no starting-height pruning.
const slope={id:12,body:()=>({...body,x:0,y:0,z:0}),at:d=>({...body,x:0,y:d,z:d}),parked:()=>false,maxDisplacement:d=>d},deck={id:13,body:()=>({...other,x:0,y:7,z:7}),at:()=>deck.body(),parked:()=>true};
const fastSlope=cached(),slowSlope=uncached();fastSlope.begin([slope,deck]);slowSlope.begin([slope,deck]);assert.equal(fastSlope.sweep(slope,8),slowSlope.sweep(slope,8));broadPhaseCases++;
let distantQueries=0;
const bounded={id:14,body:()=>({...body,x:0,y:0,z:0}),at:d=>{distantQueries++;return{...body,x:0,y:0,z:d};},parked:()=>false,maxDisplacement:d=>d},distant={id:15,body:()=>({...other,x:0,y:0,z:29}),at:()=>distant.body(),parked:()=>true};
const pruned=cached(),unpruned=uncached();pruned.begin([bounded,distant]);unpruned.begin([bounded,distant]);const prunedDistance=pruned.sweep(bounded,8);assert.equal(distantQueries,0,'an unreachable nearby-grid body needs no detailed route samples');assert.equal(prunedDistance,unpruned.sweep(bounded,8));assert(distantQueries>0,'the reference still performs its detailed sweep');broadPhaseCases++;

const T=require('three'),{createCityLife}=require('../app/city-life.ts'),view=new T.Vector3(400,14,600),results=[];
function setup(factory,scenario){
 flowModule.createTrafficFlow=factory;
 const life=createCityLife({roads:[{p:[[400,6,500],[400,6,700]],loop:false,trafficTarget:6}],walks:[],trams:[],tracks:[]},[]),cars=life.drivableVehicles(),Route=cars[0].route.constructor;
 if(scenario==='signals')life.connectRoaming({plan:position=>{const p=[position,[position[0],position[1],position[2]+1000]];return{p,length:1000,gates:[],end:{to:{p:p[1]}}};},stopDistance:(j,s,time)=>time<12&&j.redStop!==undefined?Math.max(0,j.redStop-s):Infinity});
 for(let i=0;i<cars.length;i++){
  const a=cars[i],lane=i%2,gap=15*Math.floor(i/2);let p;
  if(scenario==='four-way'){const extra=Math.floor(i/4)*15;p=i%4===0?[[398,6,585-extra],[398,6,1100]]:i%4===1?[[385-extra,6,602],[1100,6,602]]:i%4===2?[[402,6,615+extra],[402,6,100]]:[[415+extra,6,598],[100,6,598]];}
  else if(scenario==='queue')p=[[400,6,585-i*13],[400,6,1100]];
  else if(scenario==='merge')p=lane?[[365-gap,6,600],[385,6,600],[393,6,604],[399,6,611],[400,6,620],[400,6,1100]]:[[400,6,585-gap],[400,6,1100]];
  else p=lane?[[385-gap,scenario==='overpass'?16:6,600],[1100,scenario==='overpass'?16:6,600]]:[[400,6,585-gap],[400,6,1100]];
  a.route=new Route({p,loop:false});a.journey={p,length:a.route.length,gates:[],end:{to:{p:p.at(-1)}}};a.s=0;a.position.fromArray(p[0]);a.yaw=Math.atan2(p[1][0]-p[0][0],p[1][2]-p[0][2]);a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));a.baseSpeed=a.speed=8;a.push=undefined;if(scenario==='signals'&&!lane)a.journey.redStop=600-p[0][2]-7;
 }
 return{life,cars};
}
let comparisons=0;
for(const scenario of ['queue','crossing','merge','overpass','four-way','signals']){
 const original=setup(uncached,scenario),optimized=setup(cached,scenario);
 for(let tick=0;tick<600;tick++){
  for(const {life,cars}of[original,optimized]){if(scenario==='queue')cars[0].baseSpeed=tick<240?0:8;life.setSignalTime(tick/30);life.update(1/30,view);}
  for(let i=0;i<6;i++){const a=original.cars[i],b=optimized.cars[i];assert(a.position.distanceTo(b.position)<1e-10,scenario+' position');for(const key of ['s','speed','yaw','trafficReason'])assert.equal(a[key],b[key],scenario+' '+key);comparisons++;}
 }
 results.push({scenario,frames:600,actors:6});
}
flowModule.createTrafficFlow=cached;
console.log(JSON.stringify({predictionCache:'passed',invalidationCases:7,broadPhaseCases,comparisons,results}));
