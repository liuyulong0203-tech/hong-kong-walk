import {createTrafficRoadDensity} from './traffic-road-density';
import type {createCityRoaming,Journey} from './city-roaming';
import {createChaterWander,inChaterWanderArea} from './chater-wander';
import type {McLarenLODs} from './tripo-vehicles';
import type {TeslaRoadsterLODs} from './tesla-roadster';
import {createVehiclePush,pushVehicleContact,stepVehiclePush,type VehiclePush,type VehicleWorldClear,type VehicleGround} from './vehicle-push';
import * as T from 'three';
import {pedestrianImpact,stepPedestrianImpact,type PedestrianImpact} from './pedestrian-impact';
import {pedestrianDeath,stepPedestrianDeath,pedestrianCorpseVisible,canRespawnPedestrian,PEDESTRIAN_BULLET_HITS,type PedestrianDeath} from './pedestrian-death';
import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildVehicle,type VehicleKind} from './vehicle-models';
import {createLuxuryCar} from './luxury-cars';
import {buildBoat} from './harbour-models';
import {buildDetailedPedestrian,buildMediumPedestrian,pedestrianVisualLevel,pedestrianTriangleCount,PEDESTRIAN_VISUAL_DISTANCES,type PedestrianVisualLevel} from './pedestrian-visual-lod';
import {createPedestrianDialogue} from './pedestrian-dialogue';
import {inCentral} from './central-detail';
import {inCentralBusiness} from './central-activity';
import {avoidPlayer,pedestrianSweep,pedestrianSeparation,type PedestrianOffset,type WalkingNeighbour} from './pedestrian-avoidance';
import {overlapsWalker,safeTravel,bodiesOverlap,type Walker,type StreetBody} from './walk-collision';
import {createTrafficFlow,type TrafficAgent} from './traffic-flow';
import {vehicleRoofHeight,vehicleBodyHeight,type RoofFrame,type RoofHit} from './vehicle-roof';
import {createVehicleNightLights,type VehicleLampLayout} from './vehicle-night-lights';

export type RouteData={p:number[][];loop:boolean;width?:number;name?:string;busSafe?:boolean;kind?:'ferry'|'launch'|'workboat';trafficGroup?:string;trafficTarget?:number;spawnPaths?:number[][][];busOnly?:boolean};
export type ActivityData={roads:RouteData[];walks:RouteData[];trams:RouteData[];tracks:RouteData[]};
type Category='vehicle'|'person'|'boat'|'tram';
type PedestrianPanic={until:number;station:number;direction:number;speed:number;sourceX:number;sourceZ:number;retargetAt:number};
export type PedestrianShot={hit:boolean;killed:boolean;drop?:{position:T.Vector3;money:number}};
export type PedestrianMeleeStrike='left'|'right'|'kick';
export type PedestrianMeleeHit=PedestrianShot&{reaction:'flee'|'retaliate'|null};
export type PedestrianCounterattack={enabled:()=>boolean;clear:(from:T.Vector3,to:T.Vector3)=>boolean;damage:(amount:number,source:T.Vector3)=>void};
type PedestrianRetaliation={until:number;nextAttack:number;started?:number;struck:boolean};
class Route {
  points:T.Vector3[]; distances:number[]=[0]; length=0;data:RouteData;
  constructor(data:RouteData){this.data=data;this.points=data.p.map(p=>new T.Vector3(...p as [number,number,number]));for(let i=1;i<this.points.length;i++){this.length+=this.points[i].distanceTo(this.points[i-1]);this.distances.push(this.length);}}
  sample(s:number,out:T.Vector3){s=this.data.loop?((s%this.length)+this.length)%this.length:T.MathUtils.clamp(s,0,this.length);let a=0,b=this.distances.length-1;while(b-a>1){const m=(a+b)>>1;if(this.distances[m]<=s)a=m;else b=m;}const span=this.distances[b]-this.distances[a];return out.copy(this.points[a]).lerp(this.points[b],span>0?(s-this.distances[a])/span:0);}
}
type Part={name:string;bind:T.Matrix4;radius:number;meshes:T.InstancedMesh[];slot:number;stride:number};
type Batch={name:string;category:Category;parts:Part[];capacity:number;count:number;lamps?:VehicleLampLayout};
type Actor={id:number;homeRoad?:string;dormant?:boolean;kind:string;category:Category;route:Route;batch:Batch;s:number;speed:number;baseSpeed:number;length:number;width:number;wheelbase?:number;jetActive?:boolean;jetThrust?:number;phase:number;scale:number;position:T.Vector3;forward:T.Vector3;yaw:number;pitch:number;walkPhase:number;walkSpeed?:number;steer?:number;avoid?:PedestrianOffset;damage?:number;roll?:number;rollTime?:number;jolt?:number;rollSign?:number;hit?:PedestrianImpact;dead?:PedestrianDeath;bulletHits?:number;healthPoints?:number;lastMeleeAt?:number;retaliation?:PedestrianRetaliation;flinchUntil?:number;panic?:PedestrianPanic;walkCellX?:number;walkCellZ?:number;recovering?:boolean;simulatedDt?:number;nextSimulation?:number;farModel?:boolean;roofMatrix?:T.Matrix4;push?:VehiclePush;journey?:Journey;parkWander?:boolean;networkWaiting?:boolean;nextPlanTime?:number;wetUntil?:number;trafficReason?:string;trafficStopped?:number;streamGeneration?:number;streamRetiredAt?:number};
const limbNames=new Set(['leftArm','rightArm','leftLeg','rightLeg']);

// Merge each material once and instance complete models. Limb/wheel pivots remain editable.
function makeBatch(name:string,category:Category,model:T.Group,capacity:number,reflection?:T.Texture,articulate=true):Batch{
  const colourBatches=new Map<string,T.MeshStandardMaterial>();
  model.updateMatrixWorld(true);const parts=new Map<T.Object3D,Map<T.Material,T.BufferGeometry[]>>();
  model.traverse(o=>{if(!(o instanceof T.Mesh))return;let pivot:T.Object3D=model;
    for(let n:T.Object3D|null=articulate?o.parent:null;n&&n!==model;n=n.parent)if(limbNames.has(n.name)||(n.name.startsWith('wheel')||n.name.startsWith('brake-')||n.name.startsWith('axle-'))){pivot=n;break;}
    const raw=model.userData.preserveUV?o.geometry.clone():o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    const g=model.userData.preserveUV&&!raw.index?mergeVertices(raw):raw;if(g!==raw)raw.dispose();
    for(const attr of Object.keys(g.attributes))if(!['position','normal',...(model.userData.preserveUV?['uv']:[])].includes(attr))g.deleteAttribute(attr);
    if(model.userData.preserveUV&&!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(!g.attributes.normal)g.computeVertexNormals();g.applyMatrix4(new T.Matrix4().copy(pivot.matrixWorld).invert().multiply(o.matrixWorld));g.clearGroups();
    const mats=parts.get(pivot)||new Map<T.Material,T.BufferGeometry[]>();let m=Array.isArray(o.material)?o.material[0]:o.material;
    // Preserve the exact linear base colours in vertices, so untextured clothing,
    // body trim and cabin pieces with identical optics share one draw per pivot.
    // Textured/imported cars, physical glass and custom shaders keep their materials.
    if(!model.userData.preserveUV&&m.type==='MeshStandardMaterial'&&!m.name&&m.onBeforeCompile===T.Material.prototype.onBeforeCompile){
      const original=m as T.MeshStandardMaterial;
      if(!original.map&&!original.vertexColors){
        const env=original.envMap;original.envMap=null;
        const {uuid,color,metadata,...json}=original.toJSON();original.envMap=env;
        if(env)json.envMap=env.uuid;
        const key=JSON.stringify(json);let shared=colourBatches.get(key);
        if(!shared){shared=original.clone();shared.color.set(0xffffff);shared.vertexColors=true;colourBatches.set(key,shared);}
        const colors=new Float32Array(g.attributes.position.count*3);
        for(let i=0;i<colors.length;i+=3){colors[i]=original.color.r;colors[i+1]=original.color.g;colors[i+2]=original.color.b;}
        g.setAttribute('color',new T.BufferAttribute(colors,3));m=shared;
      }
    }
    const list=mats.get(m)||[];list.push(g);mats.set(m,list);parts.set(pivot,mats);
  });
  const result:Batch={name,category,capacity,count:0,parts:[]};
  for(const [pivot,bins] of parts){const part:Part={name:pivot===model?'body':pivot.name,bind:pivot===model?new T.Matrix4():pivot.matrixWorld.clone(),radius:pivot.userData.radius||.35,meshes:[],slot:0,stride:1};
    for(const [m,geos] of bins){const geometry=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());if(!geometry)throw Error('动态模型几何合并失败');
      if(reflection&&m instanceof T.MeshStandardMaterial){m.envMap=reflection;m.envMapIntensity=.65;}
      const mesh=new T.InstancedMesh(geometry,m,capacity);mesh.name=name+'_'+part.name;mesh.instanceMatrix=part.meshes[0]?.instanceMatrix??mesh.instanceMatrix;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.receiveShadow=name==='harbour_gt'||name==='mclaren'||name==='silver_wedge'||name.startsWith('tesla_roadster');
      // Cached shadow passes advance Three's per-object upload frame. Casting a
      // dynamic instance into that pass skips its next main-view matrix upload,
      // while the transparent body updates: wheels visibly trail the car.
      // Dynamic vehicles use the every-frame contact shadows below instead.
      mesh.castShadow=false;part.meshes.push(mesh);
    }result.parts.push(part);
  }
  // Identical wheels share draw calls, but each keeps its own bind transform,
  // steering and rotation. Match geometry as well as optics; never merge unlike axles.
  const wheelGroups:Part[][]=[];
  function equalGeometry(a:T.BufferGeometry,b:T.BufferGeometry){
    const names=Object.keys(a.attributes);if(names.length!==Object.keys(b.attributes).length)return false;
    if(!!a.index!==!!b.index)return false;
    if(a.index&&(a.index.count!==b.index!.count||Array.from(a.index.array).some((v,i)=>v!==b.index!.array[i])))return false;
    return names.every(name=>{const x=a.attributes[name],y=b.attributes[name];if(!y||x.count!==y.count||x.itemSize!==y.itemSize)return false;for(let i=0;i<x.array.length;i++)if(Math.abs(x.array[i]-y.array[i])>1e-5)return false;return true;});
  }
  for(const part of result.parts.filter(p=>p.name.startsWith('wheel'))){
    const group=wheelGroups.find(g=>g[0].meshes.length===part.meshes.length&&g[0].meshes.every((m,i)=>m.material===part.meshes[i].material&&equalGeometry(m.geometry,part.meshes[i].geometry)));
    if(group)group.push(part);else wheelGroups.push([part]);
  }
  for(const group of wheelGroups){if(group.length<2)continue;
    const first=group[0],buffer=new T.InstancedBufferAttribute(new Float32Array(capacity*group.length*16),16).setUsage(T.DynamicDrawUsage);
    for(const mesh of first.meshes)mesh.instanceMatrix=buffer;
    group.forEach((part,i)=>{if(i)for(const mesh of part.meshes){mesh.geometry.dispose();mesh.dispose();}part.meshes=first.meshes;part.slot=i;part.stride=group.length;});
  }
  return result;
}

function trackGeometry(tracks:RouteData[]){const rails:number[]=[],wires:number[]=[],poles:number[]=[];
  for(const track of tracks){let travelled=0,lastPole=-100;for(let i=1;i<track.p.length;i++){
    const a=track.p[i-1],b=track.p[i],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz);if(length<.01)continue;const nx=dz/length,nz=-dx/length;
    for(const off of [-.53,.53]){const q=(p:number[],k:number)=>[p[0]+nx*k,p[1],p[2]+nz*k];const aa=q(a,off-.035),ab=q(a,off+.035),ba=q(b,off-.035),bb=q(b,off+.035);rails.push(...aa,...ba,...ab,...ab,...ba,...bb);}
    wires.push(a[0],a[1]+5.64,a[2],b[0],b[1]+5.64,b[2]);travelled+=length;
    if(travelled-lastPole>45){lastPole=travelled;const x=b[0]+nx*2.1,z=b[2]+nz*2.1,y=b[1];poles.push(x,y,z,x,y+6.05,z,x,y+5.85,z,b[0],y+5.85,b[2]);}
  }}
  const group=new T.Group();group.name='Hong_Kong_tram_rails_and_contact_wires';
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(rails,3));g.computeVertexNormals();group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:0x9ba8ad,metalness:.85,roughness:.29,side:T.DoubleSide})));
  for(const [p,color] of [[wires,0x465352]] as [number[],number][]){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));group.add(new T.LineSegments(g,new T.LineBasicMaterial({color})));}return group;
}

export function createCityLife(data:ActivityData,water:RouteData[],reflection?:T.Texture,stops:number[][]=[],harbourGT?:T.Group,mclaren?:McLarenLODs,silverWedge?:T.Group,teslaRoadster?:TeslaRoadsterLODs){
  let roaming:ReturnType<typeof createCityRoaming>|undefined;let signalTime=0,nextDensityReport=0;
  const root=new T.Group();root.name='Animated_Hong_Kong_city_life';const actors:Actor[]=[],batches:Batch[]=[];let time=0,paused=false,exporting=false,deaths=0,pedestrianRespawns=0;
  const vehicleLights=createVehicleNightLights();root.add(vehicleLights.root);
  const cameraPosition=new T.Vector3(),p0=new T.Vector3(),p1=new T.Vector3(),matrix=new T.Matrix4(),partMatrix=new T.Matrix4(),rotation=new T.Matrix4(),quaternion=new T.Quaternion(),euler=new T.Euler(0,0,0,'YXZ'),scale=new T.Vector3();
  let seed=5061926;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const distantBatches=new Map<Batch,Batch>();
  function batch(name:string,category:Category,model:T.Group,capacity:number){const b=makeBatch(name,category,model,capacity,reflection);if(category==='vehicle'||category==='tram')b.lamps=vehicleLights.register(model);batches.push(b);for(const p of b.parts)for(const m of p.meshes)root.add(m);
    if((category==='vehicle'||category==='tram')&&!model.userData.preserveUV){const far=makeBatch(name+'_distant',category,model,capacity,reflection,false);far.lamps=b.lamps;distantBatches.set(b,far);batches.push(far);for(const p of far.parts)for(const m of p.meshes)root.add(m);}
    return b;
  }
  const vehicles=[batch('pearl_sedan','vehicle',buildVehicle('sedan',0xdeddd7),300),batch('graphite_sedan','vehicle',buildVehicle('sedan',0x28343e),300),batch('blue_sedan','vehicle',buildVehicle('sedan',0x345970),300),batch('hong_kong_taxi','vehicle',buildVehicle('taxi'),350),batch('silver_suv','vehicle',buildVehicle('suv',0xb8bfc0),300),batch('dark_suv','vehicle',buildVehicle('suv',0x35433e),300)];
  const sports=['ferrari','porsche','lamborghini'] as const;const sportBatches=sports.map((kind,i)=>batch('street_'+kind,'vehicle',createLuxuryCar(kind,[0xc91e2d,0xd5d8d4,0xb9cc25][i]),100));
  const buses=[batch('gold_double_decker','vehicle',buildVehicle('bus',0xc1a777),150),batch('red_double_decker','vehicle',buildVehicle('bus',0xb54138),150)];
  const trams=[batch('green_ding_ding','tram',buildVehicle('tram',0x2d6756),80),batch('red_ding_ding','tram',buildVehicle('tram',0xa94538),80)];
  const mediumPeople=new Map<Batch,Batch>(),pedestrianLevels=new Map<number,PedestrianVisualLevel>();
  const pedestrianGeometry:{style:number;nearTriangles:number;mediumTriangles:number}[]=[];
  const people=Array.from({length:6},(_,i)=>{
    const nearModel=buildDetailedPedestrian(i),mediumModel=buildMediumPedestrian(i),near=batch('pedestrian_'+i,'person',nearModel,1600),medium=batch('pedestrian_'+i+'_medium','person',mediumModel,1600);
    pedestrianGeometry.push({style:i,nearTriangles:pedestrianTriangleCount(nearModel),mediumTriangles:pedestrianTriangleCount(mediumModel)});mediumPeople.set(near,medium);return near;
  });
  const renderBudget={nearPedestrians:0,mediumPedestrians:0,hiddenPedestrians:0,visibleTraffic:0,hiddenTraffic:0,pedestrianCandidates:0,totalCandidates:0,anchor:[0,0,0],anchorKind:'camera',rangeMeters:50};
  const boats={ferry:batch('green_white_ferry','boat',buildBoat('ferry'),12),launch:batch('motor_launch','boat',buildBoat('launch'),16),workboat:batch('harbour_workboat','boat',buildBoat('workboat'),12)};
  const occupied=new Map<string,Actor[]>();
  function occupiedNear(p:T.Vector3,len:number){const x=Math.floor(p.x/15),z=Math.floor(p.z/15);for(let xx=x-1;xx<=x+1;xx++)for(let zz=z-1;zz<=z+1;zz++)for(const a of occupied.get(xx+'_'+zz)||[])if(Math.abs(a.position.y-p.y)<3&&a.position.distanceToSquared(p)<((len+a.length)/2+2)**2)return true;return false;}
  function add(b:Batch,r:Route,s:number,speed:number,kind:string,len:number,width:number,traffic=false){r.sample(s,p0);if(traffic&&occupiedNear(p0,len))return false;
    const a:Actor={id:actors.length,kind,category:b.category,route:r,batch:b,s,baseSpeed:speed,speed,length:len,width,phase:random()*Math.PI*2,scale:b.category==='person'?.93+random()*.13:1,position:p0.clone(),forward:new T.Vector3(0,0,1),yaw:0,pitch:0,walkPhase:0};actors.push(a);
    if(traffic){const key=Math.floor(p0.x/15)+'_'+Math.floor(p0.z/15),list=occupied.get(key)||[];list.push(a);occupied.set(key,list);}return true;
  }
  const roadRoutes=data.roads.map(r=>new Route(r)),homePaths=new Map<string,Route[]>(),roadDensity=createTrafficRoadDensity(data.roads);
  roadRoutes.forEach((r,i)=>{
    const busy=r.data.p.some(p=>inCentralBusiness(p[0],p[2]));
    const count=r.data.trafficTarget??(busy?Math.max(2,Math.min(5,Math.floor(r.length/100))):Math.min(18,Math.max(3,Math.floor(r.length/65))));
    const paths=(r.data.spawnPaths??[r.data.p]).map(p=>new Route({...r.data,p,spawnPaths:undefined}));
    if(r.data.trafficGroup)homePaths.set(r.data.trafficGroup,paths);
    const span=paths.reduce((n,p)=>n+p.length,0);
    for(let j=0;j<count;j++){
      const bus=r.data.busOnly||r.data.busSafe===true&&(busy?j%10===0:j===0&&i%2===0);
      const sport=!bus&&busy&&(i+j)%13===2,si=(i+j)%3,vi=busy&&(i+j)%3===0?3:(j+i)%vehicles.length;
      const b=bus?buses[Math.floor(i/2)%2]:sport?sportBatches[si]:vehicles[vi];
      // A named road can consist of many source polylines. Distribute its small
      // fleet along all of them, rather than piling it onto the first segment.
      for(let attempt=0;attempt<24;attempt++){
        let station=span*((j+.25+attempt*.61803398875)/count%1),path=paths.at(-1)!;
        for(const candidate of paths){path=candidate;if(station<=candidate.length)break;station-=candidate.length;}
        if(add(b,path,Math.min(path.length-.1,Math.max(.1,station)),bus?6.5:8.5+random()*1.5,bus?'bus':sport?sports[si]:['sedan','sedan','sedan','taxi','suv','suv'][vi],bus?11.5:4.7,bus?2.5:sport?2.08:1.9,true)){
          actors.at(-1)!.homeRoad=r.data.trafficGroup??r.data.name;break;
        }
      }
    }
  });
  root.userData.trafficDensity={minimum:2,maximum:5,roads:roadRoutes.filter(r=>r.data.trafficGroup).map(r=>({name:r.data.trafficGroup,target:r.data.trafficTarget,count:actors.filter(a=>a.homeRoad===r.data.trafficGroup).length}))};
  if(harbourGT){
    // One high-detail hero car replaces an existing central car; traffic density is unchanged.
    const candidate=actors.filter(a=>a.category==='vehicle'&&a.kind!=='bus'&&inCentral(a.position.x,a.position.z)).sort((a,b)=>Math.hypot(a.position.x-100,a.position.z+100)-Math.hypot(b.position.x-100,b.position.z+100))[0];
    if(candidate){candidate.batch=batch('harbour_gt','vehicle',harbourGT,1);candidate.kind='harbourgt';candidate.length=5;candidate.width=2.1;}
    harbourGT.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  }
  let p1Batches:Batch[]=[];let p1Level=0;
  if(mclaren){
    const candidate=actors.filter(a=>a.category==='vehicle'&&a.kind!=='bus'&&a.kind!=='harbourgt'&&inCentral(a.position.x,a.position.z)).sort((a,b)=>Math.hypot(a.position.x-100,a.position.z+100)-Math.hypot(b.position.x-100,b.position.z+100))[0];
    if(candidate){
      const sharedModels=new Map<T.Group,Batch>();
      p1Batches=[mclaren.near,mclaren.drive,mclaren.far].map((model,level)=>{const existing=sharedModels.get(model);if(existing)return existing;const b=batch('mclaren','vehicle',model,1);for(const p of b.parts)for(const m of p.meshes)m.userData.vehicleLod=level;sharedModels.set(model,b);return b;});
      candidate.batch=p1Batches[0];candidate.kind='mclaren';candidate.length=4.6;candidate.width=2.51;
    }
    for(const model of new Set(Object.values(mclaren)))model.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  }
  if(silverWedge){
    // One parked reference car replaces a regular central car; total traffic stays unchanged.
    const candidate=actors.filter(a=>a.category==='vehicle'&&!['bus','harbourgt','mclaren'].includes(a.kind)&&inCentral(a.position.x,a.position.z)).sort((a,b)=>Math.hypot(a.position.x-100,a.position.z+100)-Math.hypot(b.position.x-100,b.position.z+100))[0];
    if(candidate){candidate.batch=batch('silver_wedge','vehicle',silverWedge,1);candidate.kind='silverwedge';candidate.length=4.85;candidate.width=2.08;}
    silverWedge.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  }
  if(teslaRoadster){
    // A single imported car replaces ordinary traffic; summoning reuses this actor.
    const candidate=actors.filter(a=>a.category==='vehicle'&&!['bus','harbourgt','mclaren','silverwedge'].includes(a.kind)&&inCentral(a.position.x,a.position.z)).sort((a,b)=>Math.hypot(a.position.x-100,a.position.z+100)-Math.hypot(b.position.x-100,b.position.z+100))[0];
    if(candidate){
      const near=batch('tesla_roadster','vehicle',teslaRoadster.near,1),far=batch('tesla_roadster_far','vehicle',teslaRoadster.far,1);
      distantBatches.set(near,far);candidate.batch=near;candidate.kind='teslaroadster';candidate.length=4.7;candidate.width=2.134;
      candidate.wheelbase=2.8294;
    }
    for(const model of new Set(Object.values(teslaRoadster)))model.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  }
  const walkRoutes=data.walks.map(path=>new Route(path));
  walkRoutes.forEach((r,i)=>{const central=r.data.p.some(p=>inCentral(p[0],p[2])),busy=r.data.p.some(p=>inCentralBusiness(p[0],p[2])),count=Math.min(busy?64:central?36:18,Math.max(busy?5:3,Math.floor(r.length/(busy?4:central?8:16))));for(let j=0;j<count;j++)add(people[(i+j)%6],r,r.length*(j+.2+random()*.5)/count+(j%2?r.length:0),.9+random()*.45,'person',.5,.5);});
  // Small waiting groups use existing, level pedestrian routes next to stop references.
  // Keep bus stops distinct; the source contains several markers for each stop.
  const waitingStops:T.Vector3[]=[],waitingPoints:T.Vector3[]=[];
  for(const stop of stops){if(!inCentralBusiness(stop[0],stop[2])||waitingStops.length>=32||waitingStops.some(p=>Math.hypot(p.x-stop[0],p.z-stop[2])<35))continue;
    let best:Route|undefined,station=0,distance=7;
    for(const r of walkRoutes){if(r.length<12)continue;for(let s=3;s<r.length-3;s+=3){r.sample(s,p0);const d=Math.hypot(p0.x-stop[0],p0.z-stop[2]);if(d<distance&&Math.abs(p0.y-stop[1])<1.4){best=r;station=s;distance=d;}}}
    if(!best)continue;let count=0;
    for(let j=0;j<4;j++){const s=T.MathUtils.clamp(station+(j-1.5)*1.5,1,best.length-1);best.sample(s,p0);best.sample(s+.7,p1);if(Math.abs(p1.y-p0.y)>.08||waitingPoints.some(p=>p.distanceTo(p0)<1.2)||actors.some(a=>a.category==='person'&&a.position.distanceTo(p0)<.85))continue;
      add(people[(waitingStops.length+j)%6],best,s,0,'person',.5,.5);waitingPoints.push(p0.clone());count++;
    }if(count)waitingStops.push(new T.Vector3(stop[0],stop[1],stop[2]));
  }
  root.userData.waitingPassengers=waitingPoints.length;
  data.trams.forEach((path,i)=>{const r=new Route(path),count=Math.min(8,Math.max(1,Math.floor(r.length/460)));for(let j=0;j<count;j++)add(trams[(i+j)%2],r,r.length*(j+.35)/count,4.5,'tram',9.2,1.85);});
  water.forEach((path,i)=>{const kind=path.kind||'launch',r=new Route(path),count=kind==='ferry'?3:kind==='launch'?4:3;for(let j=0;j<count;j++)add(boats[kind],r,r.length*(j+.15)/count,kind==='ferry'?4.5:kind==='launch'?7:3.2,kind,kind==='ferry'?26:kind==='launch'?12:18,kind==='ferry'?8:kind==='launch'?3.7:6.3);});
  for(const b of batches){const source=[...distantBatches,...mediumPeople].find(([,far])=>far===b)?.[0]??b;b.capacity=Math.max(1,actors.filter(a=>a.batch===source).length);
    for(const part of b.parts){if(part.slot)continue;const buffer=new T.InstancedBufferAttribute(new Float32Array(b.capacity*part.stride*16),16).setUsage(T.DynamicDrawUsage);for(const mesh of part.meshes){mesh.instanceMatrix=buffer;mesh.count=0;}}
  }
  root.add(trackGeometry(data.tracks));
  const wakeGeometry=new T.BufferGeometry();wakeGeometry.setAttribute('position',new T.Float32BufferAttribute([-1,0,-10,-7,0,-36,-.5,0,-14,1,0,-10,.5,0,-14,7,0,-36,-1,0,-12,1,0,-12,0,0,-39],3));wakeGeometry.computeVertexNormals();
  const wakes=new T.InstancedMesh(wakeGeometry,new T.MeshBasicMaterial({color:0xd4eee7,transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide}),40);wakes.frustumCulled=false;wakes.name='Moving_harbour_wakes';root.add(wakes);
  const shadowG=new T.CircleGeometry(1,24);shadowG.rotateX(-Math.PI/2);const shadows=new T.InstancedMesh(shadowG,new T.MeshBasicMaterial({color:0x142c32,transparent:true,opacity:.19,depthWrite:false}),actors.filter(a=>a.category==='vehicle'||a.category==='tram').length);shadows.name='Vehicle_contact_shadows';shadows.frustumCulled=false;root.add(shadows);
  function pose(a:Actor){const r=a.route;let s=a.s,direction=1;
    if(a.category==='person'&&!a.journey&&!a.parkWander||(a.category==='boat'&&!r.data.loop)){s=((s%(r.length*2))+r.length*2)%(r.length*2);if(s>r.length){s=2*r.length-s;direction=-1;}}
    r.sample(s,a.position);const look=a.category==='person'?.7:a.category==='boat'?8:(a.journey?.2:2.3);r.sample(s-look,p0);r.sample(s+look,p1);a.forward.copy(p1).sub(p0).multiplyScalar(direction).normalize();if(a.forward.lengthSq()<.01)a.forward.set(0,0,direction);
    const targetYaw=Math.atan2(a.forward.x,a.forward.z),delta=Math.atan2(Math.sin(targetYaw-a.yaw),Math.cos(targetYaw-a.yaw));a.yaw+=a.journey?delta:delta*.38;a.pitch=-Math.atan2(a.forward.y,Math.hypot(a.forward.x,a.forward.z));a.walkPhase=a.s*7.2+a.phase;if(a.journey&&a.category==='vehicle'){const h=vehicleGround(a.position.x,a.position.z,a.position.y);if(h!==null)a.position.y=h;}
    if(a.avoid){a.position.x+=a.avoid.x;a.position.z+=a.avoid.z;}
    if(a.parkWander||a.category==='person'&&a.avoid){const floor=pedestrianGround(a.position.x,a.position.y,a.position.z);if(Number.isFinite(floor)&&Math.abs(floor-a.position.y)<.65)a.position.y=floor;}
    if(a.push){a.position.x+=a.push.x;a.position.z+=a.push.z;if(a.push.groundY!==undefined)a.position.y=a.push.groundY;}
  }
  function walkMotion(a:Actor,x:number,z:number,phase:number,yaw:number,dt:number){
    if(a.category!=='person')return;
    const dx=a.position.x-x,dz=a.position.z-z,distance=Math.hypot(dx,dz);
    a.walkSpeed=dt>0?distance/dt:0;a.walkPhase=phase+distance*7.2;
    if(distance>.0001){const angle=Math.atan2(dx,dz),delta=Math.atan2(Math.sin(angle-yaw),Math.cos(angle-yaw));a.yaw=yaw+delta*(1-Math.exp(-10*dt));}
  }
  actors.forEach(a=>{pose(a);a.yaw=Math.atan2(a.forward.x,a.forward.z);});
  // Retain 35% of the original ground-level park walkers before building actor
  // lookup caches. Their existing independent wander planner still spreads them
  // across the paving; street traffic and bus-stop waiting groups keep their counts.
  const originalParkWalkers=actors.filter(a=>a.category==='person'&&a.baseSpeed>0&&inChaterWanderArea(a.position.x,a.position.y,a.position.z));
  const parkPopulation=Math.round(originalParkWalkers.length*.35);
  const rankedParkWalkers=[...originalParkWalkers].sort((a,b)=>((Math.imul(a.id+1,2654435761)>>>0)-(Math.imul(b.id+1,2654435761)>>>0)));
  const removedParkWalkers=new Set(rankedParkWalkers.slice(parkPopulation));
  for(let i=actors.length-1;i>=0;i--)if(removedParkWalkers.has(actors[i]))actors.splice(i,1);
  actors.forEach((a,id)=>{a.id=id;});
  root.userData.parkPopulation={original:originalParkWalkers.length,count:parkPopulation,ratio:.35};
  const waitingCells=new Map<string,Actor[]>();
  for(const a of actors)if(a.category==='person'&&a.baseSpeed===0){const x=Math.floor(a.position.x/8),z=Math.floor(a.position.z/8);for(let xx=x-1;xx<=x+1;xx++)for(let zz=z-1;zz<=z+1;zz++){const key=xx+'_'+zz;waitingCells.set(key,[...(waitingCells.get(key)||[]),a]);}}
  const parked=new Set<number>();let controlled:number|null=null;for(const a of actors)if(a.kind==='mclaren'||a.kind==='silverwedge'){parked.add(a.id);a.speed=0;}
  const traffic=actors.filter(a=>a.category==='vehicle');
  // 0: asleep, 1: bounded background tick, 2: full interaction step. Selection
  // happens before route planning and traffic arbitration, not just locomotion.
  const simulationTiers=new Uint8Array(actors.length),simulationSteps=new Float64Array(actors.length);
  const scheduledActors:Actor[]=[],backgroundActors:Actor[]=[];let backgroundCursor=0;
  const simulationBudget={near:0,background:0,sleeping:0,stepped:0,deferred:0,routePlans:0,routePlanMs:0,candidates:0};
  const simulationCandidates:Actor[]=[],simulationPeople=new Set<Actor>(),previousSimulationPeople=new Set<Actor>(),deadActors=new Set<Actor>();
  let backgroundStarted=0,backgroundSpent=0,planningSpent=0,planningCount=0,planningCursor=0;
  function planWithinBudget<R>(plan:()=>R):R|undefined{
    if(!illustrationView&&(planningCount>=3||planningSpent>=1.5))return;
    const started=performance.now();planningCount++;try{return plan();}finally{planningSpent+=performance.now()-started;}
  }
  function actorBody(a:Actor,position=a.position,yaw=a.yaw):StreetBody{return{x:position.x,y:position.y,z:position.z,yaw,width:a.category==='person'?.90*a.scale:a.width+.50,length:a.length+.50,height:a.category==='person'?1.88*a.scale:a.kind==='bus'||a.category==='tram'?4.8:vehicleBodyHeight(a.kind)*a.scale,round:a.category==='person'};}
  const futureP=new T.Vector3(),futureA=new T.Vector3(),futureB=new T.Vector3();
  let marineObstacle:(()=>StreetBody)|undefined;
  function clearBoat(x:number,z:number,yaw:number){const body={x,y:-1,z,yaw,width:6.4,length:22.5,height:5};return !actors.some(a=>a.category==='boat'&&Math.hypot(a.position.x-x,a.position.z-z)<a.length+25&&bodiesOverlap(body,actorBody(a),.7));}
  let pedestrianClear=(x:number,y:number,z:number)=>true;
  let pedestrianGround=(x:number,y:number,z:number)=>NaN;
  let parkWander:ReturnType<typeof createChaterWander>|undefined;
  const parkWalkers:Actor[]=[];
  let recoveryClear=(x:number,y:number,z:number)=>true;
  function futureBody(a:Actor,d:number){if(d===0)return actorBody(a);const r=a.route;let s=a.s+d,direction=1;if(a.category==='person'&&!a.journey&&!a.parkWander||(a.category==='boat'&&!r.data.loop)){s=((s%(r.length*2))+r.length*2)%(r.length*2);if(s>r.length){s=2*r.length-s;direction=-1;}}if(!r.data.loop)s=T.MathUtils.clamp(s,0,r.length);r.sample(s,futureP);if(a.avoid){futureP.x+=a.avoid.x;futureP.z+=a.avoid.z;}if(a.push){futureP.x+=a.push.x;futureP.z+=a.push.z;if(a.push.groundY!==undefined)futureP.y=a.push.groundY;}if(a.journey&&a.category==='vehicle'){const floor=vehicleGround(futureP.x,futureP.z,futureP.y);if(floor!==null)futureP.y=floor;}const look=a.category==='person'?.7:(a.journey?.2:2.3);r.sample(s-look,futureA);r.sample(s+look,futureB);futureB.sub(futureA).multiplyScalar(direction);const target=Math.atan2(futureB.x,futureB.z),delta=Math.atan2(Math.sin(target-a.yaw),Math.cos(target-a.yaw));return actorBody(a,futureP,a.yaw+delta*(a.journey?1:.38));}
  const trafficFlow=createTrafficFlow();
  type TrafficSpawn={road:string;position:T.Vector3;yaw:number;dwell:number};
  type TrafficEvent={kind:'retire'|'spawn';id:number;generation:number;time:number;from:number[];to?:number[];road?:string;roadCount?:number;reason:string};
  const trafficSpawns=new Map<string,TrafficSpawn[]>(),playerParked=new Set<number>(),trafficEvents:TrafficEvent[]=[];
  let trafficCapacity=0,nextTrafficStream=Infinity,trafficRetired=0,trafficSpawned=0;
  function logTraffic(event:TrafficEvent){trafficEvents.push(event);if(trafficEvents.length>512)trafficEvents.shift();}
  function streamHidden(p:T.Vector3,length:number,view:T.Vector3,player:Walker|null){
    if(Math.hypot(p.x-view.x,p.z-view.z)<(renderView?100:250)+length)return false;
    if(player&&Math.hypot(p.x-player.x,p.z-player.z)<100+length)return false;
    if(renderView){actorSphere.center.copy(p);actorSphere.center.y+=2;actorSphere.radius=length+35;if(renderFrustum.intersectsSphere(actorSphere))return false;}
    return true;
  }
  /** Stream only unseen NPCs between already verified streets. Keep the visible
   * population continuous, and never reclaim a car the player has used/parked. */
  function streamTraffic(view:T.Vector3,player:Walker|null){
    if(!roaming||time<nextTrafficStream)return;nextTrafficStream=time+1;
    const eligible=(a:Actor)=>a.category==='vehicle'&&a.kind!=='bus'&&a.kind!=='teslaroadster'&&homePaths.has(a.homeRoad??'')&&a.id!==controlled&&!playerParked.has(a.id)&&!a.push&&streamHidden(a.position,a.length,view,player);
    const retire=traffic.filter(a=>!a.dormant&&!parked.has(a.id)&&eligible(a)&&((roadDensity.count(roadDensity.at(actorBody(a))??'')>5)||(a.trafficStopped??0)>60))
      .sort((a,b)=>roadDensity.count(roadDensity.at(actorBody(b))??'')-roadDensity.count(roadDensity.at(actorBody(a))??'')||(b.trafficStopped??0)-(a.trafficStopped??0));
    for(const a of retire.slice(0,2)){
      const road=roadDensity.at(actorBody(a));if(roadDensity.count(road??'')<=5&&(a.trafficStopped??0)<=60)continue;
      logTraffic({kind:'retire',id:a.id,generation:a.streamGeneration??0,time,from:a.position.toArray(),road,reason:(a.trafficStopped??0)>60?'blocked':'excess'});
      roadDensity.transfer(road,undefined);a.dormant=true;a.speed=0;a.networkWaiting=true;a.streamRetiredAt=time;parked.add(a.id);trafficRetired++;
    }
    let active=traffic.filter(a=>!a.dormant&&a.kind!=='bus'&&homePaths.has(a.homeRoad??'')).length;
    if(active>=trafficCapacity)return;
    const dormant=traffic.filter(a=>a.dormant&&eligible(a)).sort((a,b)=>(b.streamRetiredAt??-Infinity)-(a.streamRetiredAt??-Infinity)||a.id-b.id);
    let admitted=0,plans=0,candidates=0;
    for(const a of dormant){if(active>=trafficCapacity||admitted>=2||plans>=8)break;
      // Complete a two-car street before seeding another singleton. Among empty
      // streets prefer poses with room to drive along that street, not a pose
      // which immediately leaves a short junction fragment.
      const rank=(count:number)=>count===1?0:count===0?1:2;
      const needy=roadDensity.summary().roads.filter(r=>trafficSpawns.has(r.name)&&r.count<r.target).sort((a,b)=>rank(a.count)-rank(b.count)||(trafficSpawns.get(b.name)![0].dwell-trafficSpawns.get(a.name)![0].dwell)||a.count-b.count);
      let placed=false;
      for(const road of needy){for(const spot of trafficSpawns.get(road.name)!){
        if(++candidates>160)return;
        if(!streamHidden(spot.position,a.length,view,player))continue;
        const body=actorBody(a,spot.position,spot.yaw);if(!roadDensity.canAdmit(road.name)||!vehicleWorldClear(body)||traffic.some(b=>!b.dormant&&Math.hypot(b.position.x-body.x,b.position.z-body.z)<20&&bodiesOverlap(body,actorBody(b),1.2)))continue;
        if(plans++>=8)break;const journey=roaming.plan(spot.position.toArray(),spot.yaw,a.width,a.length,random);if(!journey||Math.hypot(journey.p[0][0]-spot.position.x,journey.p[0][2]-spot.position.z)>.08)continue;
        const from=a.position.toArray(),old={route:a.route,s:a.s,journey:a.journey,position:a.position.clone(),forward:a.forward.clone(),yaw:a.yaw,pitch:a.pitch};
        a.journey=journey;a.route=new Route({p:journey.p,loop:false});a.s=0;pose(a);
        const actual=actorBody(a);
        if(roadDensity.at(actual)!==road.name||!streamHidden(a.position,a.length,view,player)||!vehicleWorldClear(actual)||traffic.some(b=>!b.dormant&&Math.hypot(b.position.x-actual.x,b.position.z-actual.z)<20&&bodiesOverlap(actual,actorBody(b),1.2))){a.route=old.route;a.s=old.s;a.journey=old.journey;a.position.copy(old.position);a.forward.copy(old.forward);a.yaw=old.yaw;a.pitch=old.pitch;continue;}
        a.homeRoad=road.name;a.dormant=false;a.networkWaiting=false;a.speed=0;a.trafficStopped=0;a.nextPlanTime=undefined;a.nextSimulation=undefined;a.simulatedDt=0;a.streamGeneration=(a.streamGeneration??0)+1;parked.delete(a.id);roadDensity.add(actual);
        logTraffic({kind:'spawn',id:a.id,generation:a.streamGeneration,time,from,to:a.position.toArray(),road:road.name,roadCount:roadDensity.count(road.name),reason:'underfull'});trafficSpawned++;admitted++;active++;placed=true;break;
      }if(placed||plans>=8)break;}
    }
  }
  function planTraffic(a:Actor,continuation:Journey){
    if(!roaming)return;let best:Journey|undefined,cost=Infinity;
    const from=roadDensity.at(actorBody(a)),join=continuation.p[continuation.p.length-1];
    for(let attempt=0;attempt<4;attempt++){
      const candidate=roaming.plan(a.position.toArray(),a.yaw,a.width,a.length,random,false,continuation);if(!candidate)continue;
      // A continuation starts at the old route's endpoint. Prepare it before
      // arrival so every car sees the same continuous path when reserving space.
      if(Math.hypot(candidate.p[0][0]-join[0],candidate.p[0][2]-join[2])>.03||Math.abs(candidate.p[0][1]-join[1])>.03)continue;
      const score=roadDensity.routeCost(candidate.p,from);if(score<cost){cost=score;best=candidate;}
    }return best;
  }
  function extendTrafficJourney(a:Actor){
    // Stay beyond the 25m reservation horizon even after a coarse offscreen tick.
    if(!a.journey||!roaming||a.route.length-a.s>45||time<(a.nextPlanTime??0))return;
    const next=planWithinBudget(()=>planTraffic(a,a.journey!));
    if(!next){a.nextPlanTime=time+.6+(a.id%11)*.07;return;}
    const old=a.route;let keep=0;
    // Retain the current segment and five metres of approach history for turn
    // admission. Discard only travelled points, keeping the current pose exact.
    while(keep+1<old.distances.length&&old.distances[keep+1]<a.s-5)keep++;
    const shift=old.distances[keep],join=old.length-shift,p=[...old.points.slice(keep).map(p=>p.toArray()),...next.p.slice(1)];
    const gates=[...a.journey.gates.filter(g=>g.s>=shift).map(g=>({...g,s:g.s-shift})),...next.gates.map(g=>({...g,s:g.s+join}))];
    a.route=new Route({p,loop:false});a.journey={...next,p,gates,length:a.route.length};a.s-=shift;
    a.networkWaiting=false;a.nextPlanTime=undefined;
  }
  const predictionOrigin=new T.Vector3();
  const trafficAgents=new Map<number,TrafficAgent>(traffic.map(a=>[a.id,{id:a.id,body:()=>actorBody(a),at:d=>futureBody(a,d),predictionRevision:()=>a.s,maxDisplacement:d=>{if(!a.journey||a.route.data.loop)return Infinity;a.route.sample(a.s,predictionOrigin);return Math.max(0,d)+Math.hypot(a.position.x-predictionOrigin.x-(a.push?.x??0),a.position.z-predictionOrigin.z-(a.push?.z??0));},parked:()=>parked.has(a.id)||simulationTiers[a.id]===0,intent:()=>a.journey&&roaming?roaming.stopDistance(a.journey,a.s,signalTime,false):Infinity}]));
  const renderFrustum=new T.Frustum(),renderProjection=new T.Matrix4(),actorSphere=new T.Sphere();let renderView:T.Camera|undefined,illustrationView=false;
  function prepareSimulation(frameDt:number,view:T.Vector3,player:Walker|null){
    simulationBudget.near=simulationBudget.background=simulationBudget.sleeping=simulationBudget.stepped=simulationBudget.deferred=0;
    backgroundSpent=backgroundStarted=planningSpent=planningCount=0;simulationSteps.fill(-1);scheduledActors.length=backgroundActors.length=0;
    const street=inCentral(view.x,view.z)&&view.y<140;
    // Query the same authored activation radii through the existing walker
    // grid. Sleeping people cannot move, so they need no per-frame full scan.
    let candidates:Actor[]=actors;
    if(!illustrationView){
      simulationPeople.clear();
      for(const a of nearbyPedestrians(view,street?190:440).found)simulationPeople.add(a);
      if(player)for(const a of nearbyPedestrians(player,120).found)simulationPeople.add(a);
      for(const a of deadActors)simulationPeople.add(a);
      for(const a of previousSimulationPeople)if(!simulationPeople.has(a)){simulationTiers[a.id]=0;a.simulatedDt=0;a.nextSimulation=undefined;}
      previousSimulationPeople.clear();for(const a of simulationPeople)previousSimulationPeople.add(a);
      simulationCandidates.length=0;simulationCandidates.push(...nonWalkers,...[...simulationPeople].sort((a,b)=>a.id-b.id));candidates=simulationCandidates;
      simulationBudget.sleeping=actors.length-candidates.length;
    }else{previousSimulationPeople.clear();for(const a of walkers)previousSimulationPeople.add(a);}
    simulationBudget.candidates=candidates.length;
    for(const a of candidates){
      if(a.dead){simulationTiers[a.id]=0;a.simulatedDt=0;scheduledActors.push(a);continue;}
      const previous=simulationTiers[a.id],distance=a.position.distanceToSquared(view);
      const playerDistance=player?(a.position.x-player.x)**2+(a.position.y-player.y)**2+(a.position.z-player.z)**2:Infinity;
      let tier=0;
      if(!a.dormant){
        const reaction=!!(a.hit||a.recovering||a.panic||a.retaliation);
        const near=a.category==='person'?distance<40*40||playerDistance<35*35:distance<120*120||playerDistance<100*100;
        if(illustrationView||a.id===controlled||a.category==='boat'||near||reaction&&Math.min(distance,playerDistance)<120*120||a.push&&Math.min(distance,playerDistance)<250*250)tier=2;
        else{
          const limit=a.category==='person'?(street?190:440):a.category==='tram'?1400:650;
          if(distance<limit*limit){
            actorSphere.center.copy(a.position);actorSphere.center.y+=2;actorSphere.radius=a.length+a.width+15;
            if(!renderView||renderFrustum.intersectsSphere(actorSphere)||distance<(a.category==='person'?80*80:180*180))tier=1;
          }
        }
      }
      simulationTiers[a.id]=tier;
      if(!tier){
        // No elapsed-time debt: returning to a district cannot replay all the
        // missed traffic/ground sweeps or jump an actor through the player.
        a.simulatedDt=0;a.nextSimulation=undefined;simulationBudget.sleeping++;continue;
      }
      if(tier===2){simulationBudget.near++;a.simulatedDt=0;a.nextSimulation=undefined;simulationSteps[a.id]=frameDt;scheduledActors.push(a);continue;}
      simulationBudget.background++;
      const interval=a.category==='person'?.1:.125;
      if(!previous){a.simulatedDt=0;a.nextSimulation=time+((Math.imul(a.id+1,2654435761)>>>0)%1024)/1024*interval;}
      a.simulatedDt=Math.min(interval,(a.simulatedDt??0)+frameDt);
      if(time>=(a.nextSimulation??0)){
        simulationSteps[a.id]=a.simulatedDt;a.simulatedDt=0;
        a.nextSimulation=time+interval;backgroundActors.push(a);
      }
    }
    // Interaction actors always run first. Rotate the bounded distant queue so
    // a dense row of cars cannot permanently starve the visible pedestrians.
    for(let i=0;i<backgroundActors.length;i++)scheduledActors.push(backgroundActors[(backgroundCursor+i)%backgroundActors.length]);
    backgroundCursor++;
  }
  function vehiclePhysicsVisible(a:Actor,view:T.Vector3){
    const d=a.position.distanceToSquared(view);if(d<250*250||a.id===controlled)return true;
    const limit=inCentral(view.x,view.z)&&view.y<140?1100:2400;if(!illustrationView&&d>limit*limit)return false;
    if(!renderView)return true;
    actorSphere.center.copy(a.position);actorSphere.center.y+=2;
    // Wake before rendering so contacts at the edge of the screen can settle.
    actorSphere.radius=a.length*.6+a.width+35;return renderFrustum.intersectsSphere(actorSphere);
  }
  let nearActors:Actor[]=[],nearX=Infinity,nearZ=Infinity,nearTime=-Infinity,yielding=0;
  const walkers=actors.filter(a=>a.category==='person'),nonWalkers=actors.filter(a=>a.category!=='person'),renderActors:Actor[]=[],respawnPoint=new T.Vector3();let previousPlayer:Walker|null=null;
  const nonPedestrians=actors.filter(a=>a.category!=='person'&&a.category!=='boat');
  // Updated incrementally inside the existing end-of-frame render traversal. Gunshots
  // query only local cells; none of them scan the city's 8,000+ walkers.
  const pedestrianCells=new Map<string,Set<Actor>>(),panicking=new Set<Actor>(),panicPoint=new T.Vector3(),panicAhead=new T.Vector3(),panicSource=new T.Vector3();
  const retaliating=new Set<Actor>(),meleeReactions=new Set<Actor>(),counterFrom=new T.Vector3(),counterTo=new T.Vector3();
  let counterattack:PedestrianCounterattack|undefined,meleeHits=0,counterattacks=0,lastMeleeCandidates=0;
  let nextGunshotAlarm=0,nextScream=0,lastAlarmCandidates=0,alarmed=0,localWalkerCandidates=0,localWalkerActors:Actor[]=[];
  const pedestrianDialogue=createPedestrianDialogue();
  const phasePerformance={samples:0,simulationMs:0,contactsMs:0,streamMs:0,instancesMs:0,totalMs:0};
  type CallbackProfile='vehicleGround'|'pedestrianGround'|'vehicleClear'|'pedestrianClear';
  const callbackFrame:Record<CallbackProfile,{calls:number;ms:number}>={vehicleGround:{calls:0,ms:0},pedestrianGround:{calls:0,ms:0},vehicleClear:{calls:0,ms:0},pedestrianClear:{calls:0,ms:0}};
  const detailedPerformance={enabled:false,every:16,samples:0,preparationMs:0,vehiclesMs:0,pedestriansMs:0,otherMs:0,callbacks:{vehicleGround:{calls:0,ms:0},pedestrianGround:{calls:0,ms:0},vehicleClear:{calls:0,ms:0},pedestrianClear:{calls:0,ms:0}}};
  let diagnosticFrame=0;
  function timedXYZ<R>(name:CallbackProfile,callback:(x:number,y:number,z:number)=>R){return(x:number,y:number,z:number)=>{const start=performance.now(),value=callback(x,y,z),cost=callbackFrame[name];cost.ms+=performance.now()-start;cost.calls++;return value;};}
  function indexPedestrian(a:Actor){
    if(a.category!=='person')return;const x=Math.floor(a.position.x/32),z=Math.floor(a.position.z/32);
    if(a.walkCellX===x&&a.walkCellZ===z)return;
    if(a.walkCellX!==undefined){const key=a.walkCellX+'/'+a.walkCellZ,old=pedestrianCells.get(key);old?.delete(a);if(old?.size===0)pedestrianCells.delete(key);}
    a.walkCellX=x;a.walkCellZ=z;const key=x+'/'+z;let cell=pedestrianCells.get(key);if(!cell){cell=new Set();pedestrianCells.set(key,cell);}cell.add(a);
  }
  walkers.forEach(indexPedestrian);
  function nearbyPedestrians(p:{x:number;z:number},radius:number,maxCandidates=Infinity){
    const found:Actor[]=[];let checked=0;
    for(let x=Math.floor((p.x-radius)/32);x<=Math.floor((p.x+radius)/32);x++)for(let z=Math.floor((p.z-radius)/32);z<=Math.floor((p.z+radius)/32);z++){
      for(const a of pedestrianCells.get(x+'/'+z)||[]){if(++checked>maxCandidates)return {found,checked:maxCandidates};if((a.position.x-p.x)**2+(a.position.z-p.z)**2<=radius*radius)found.push(a);}
    }
    return {found,checked};
  }
  function pedestrianStation(a:Actor){
    const length=a.route.length;if(length<=.001)return 0;
    if(a.journey||a.parkWander)return T.MathUtils.clamp(a.s,0,length);
    let station=((a.s%(length*2))+length*2)%(length*2);if(station>length)station=length*2-station;return station;
  }
  function panicPedestrian(a:Actor,source:T.Vector3){
    if(a.dead||a.dormant||a.hit||a.route.length<.01)return false;
    if(!a.panic&&panicking.size>=96)return false;
    stopRetaliation(a);
    const station=a.panic?.station??pedestrianStation(a);
    if(a.panic&&time<a.panic.retargetAt){a.panic.until=time+8+(a.id%7)*.4;return true;}
    const distance=(station:number)=>{a.route.sample(station,panicPoint);return (panicPoint.x-source.x)**2+(panicPoint.z-source.z)**2;};
    const behind=Math.max(0,station-3),ahead=Math.min(a.route.length,station+3),backScore=distance(behind),frontScore=distance(ahead);
    const direction=frontScore>backScore?1:frontScore<backScore?-1:(a.id%2?1:-1);
    a.panic={until:time+8+(a.id%7)*.4,station,direction,speed:3.1+(a.id%9)*.12,sourceX:source.x,sourceZ:source.z,retargetAt:time+.8};
    panicking.add(a);a.recovering=false;a.nextSimulation=undefined;a.simulatedDt=0;return true;
  }
  function stopPanic(a:Actor){a.panic=undefined;panicking.delete(a);a.speed=Math.min(a.speed,a.baseSpeed);if(!a.retaliation)meleeReactions.delete(a);}
  function stopRetaliation(a:Actor){a.retaliation=undefined;retaliating.delete(a);if(!a.panic)meleeReactions.delete(a);}
  function trackMeleeReaction(a:Actor){
    if(!meleeReactions.has(a)&&meleeReactions.size>=8){const oldest=[...meleeReactions].find(p=>!p.retaliation)??meleeReactions.values().next().value!;stopRetaliation(oldest);stopPanic(oldest);}
    meleeReactions.delete(a);meleeReactions.add(a);
  }
  function stepRetaliation(a:Actor,player:Walker|null){
    const fight=a.retaliation!;
    // Menu, vehicle entry, a dead player and hidden windows cancel the wind-up.
    // Never retain a strike which could land as soon as gameplay resumes.
    if(!player||!counterattack?.enabled()||a.dead||a.hit){stopRetaliation(a);return false;}
    const dx=player.x-a.position.x,dz=player.z-a.position.z,distance=Math.hypot(dx,dz);
    if(time>=fight.until||distance>4.5||Math.abs(player.y-a.position.y)>1.4){stopRetaliation(a);panicSource.set(player.x,player.y,player.z);panicPedestrian(a,panicSource);return false;}
    a.speed=0;a.walkSpeed=0;a.yaw=Math.atan2(dx,dz);a.forward.set(Math.sin(a.yaw),0,Math.cos(a.yaw));
    if(time<(a.flinchUntil??0)||distance>2.15){fight.started=undefined;fight.struck=false;fight.nextAttack=Math.max(fight.nextAttack,time+.25);return true;}
    if(fight.started===undefined&&time>=fight.nextAttack){fight.started=time;fight.struck=false;}
    if(fight.started!==undefined){
      const age=time-fight.started;
      if(age>=.42&&!fight.struck){
        // Commit the single contact before callbacks; sidesteps and walls make
        // this swing miss, with its ordinary recovery/cooldown still applied.
        fight.struck=true;counterFrom.copy(a.position).y+=1.05*a.scale;counterTo.set(player.x,player.y+1.05,player.z);
        if(counterattack.enabled()&&counterattack.clear(counterFrom,counterTo)){counterattacks++;counterattack.damage(6,a.position.clone());}
      }
      if(age>=.72){fight.started=undefined;fight.nextAttack=time+.72;}
    }
    return true;
  }
  function alertGunshot(position:T.Vector3){
    if(time<nextGunshotAlarm)return {affected:0,scream:false};nextGunshotAlarm=time+.24;
    // Keep the per-frame running/sweep budget bounded across consecutive bursts
    // as well. Remote runners resume from their current station, never teleport.
    for(const a of panicking)if(!a.panic||time>=a.panic.until||a.position.distanceToSquared(position)>90*90)stopPanic(a);
    const query=nearbyPedestrians(position,45,384);lastAlarmCandidates=query.checked;let affected=0;
    for(const a of query.found){if(Math.abs(a.position.y-position.y)>5)continue;if(panicPedestrian(a,position)){affected++;if(affected===96)break;}}
    const scream=affected>0&&time>=nextScream;if(scream)nextScream=time+2.2;alarmed+=affected;return {affected,scream};
  }
  function stepPanic(a:Actor,dt:number,player:Walker|null){
    const panic=a.panic!;
    if(time>=panic.until){stopPanic(a);return false;}
    const oldX=a.position.x,oldZ=a.position.z,oldPhase=a.walkPhase,oldYaw=a.yaw;
    const flinching=time<(a.flinchUntil??0)-.18;
    a.speed=T.MathUtils.damp(a.speed,flinching?0:panic.speed,7,dt);
    const station=T.MathUtils.clamp(panic.station+panic.direction*a.speed*dt,0,a.route.length);
    a.route.sample(station,panicPoint);if(a.avoid){panicPoint.x+=a.avoid.x;panicPoint.z+=a.avoid.z;}
    const floor=pedestrianGround(panicPoint.x,panicPoint.y,panicPoint.z);if(Number.isFinite(floor))panicPoint.y=floor;
    // Stay on the authored walkway and stop at walls, drops, crowds or its end.
    // Never manufacture a straight shortcut away from the shooter.
    const from={x:a.position.x,y:a.position.y,z:a.position.z,radius:.38*a.scale},to={x:panicPoint.x,y:panicPoint.y,z:panicPoint.z,radius:from.radius};
    const neighbours=nearbyPedestrians(a.position,3,96).found.filter(p=>p!==a&&!p.dead&&!p.hit).slice(0,18).map(p=>({x:p.position.x,y:p.position.y,z:p.position.z,radius:.38*p.scale}));
    const obstacles:Walker[]=[...neighbours,...(player?[player]:[])];
    if(pedestrianSeparation(from,to,obstacles,.06)&&pedestrianSweep(from,to,pedestrianClear,pedestrianGround)){
      a.position.copy(panicPoint);panic.station=station;
      a.s=!a.journey&&!a.parkWander&&panic.direction<0?2*a.route.length-station:station;
      a.route.sample(T.MathUtils.clamp(station+panic.direction*.7,0,a.route.length),panicAhead);if(a.avoid){panicAhead.x+=a.avoid.x;panicAhead.z+=a.avoid.z;}
      a.forward.copy(panicAhead).sub(a.position);if(a.forward.lengthSq()>.0001)a.forward.normalize();
    }else a.speed=0;
    walkMotion(a,oldX,oldZ,oldPhase,oldYaw,dt);indexPedestrian(a);return true;
  }
  const playerVelocity={x:0,z:0};
  function roofPlatform(id:number):RoofFrame|undefined{const a=actors[id];return a?.category==='vehicle'&&!a.hit&&Math.abs(a.roll||0)<.3&&a.roofMatrix?{id:a.id,kind:a.kind,matrix:a.roofMatrix}:undefined;}
  function roofAt(x:number,z:number,maxY:number):RoofHit|undefined{let best:RoofHit|undefined;for(const a of traffic){if(a.dormant)continue;if(Math.hypot(a.position.x-x,a.position.z-z)>a.length+2)continue;const frame=roofPlatform(a.id);if(!frame)continue;const y=vehicleRoofHeight(frame,x,z,maxY);if(y!==undefined&&(!best||y>best.y))best={...frame,y};}return best;}
  function canOccupyPlayer(x:number,y:number,z:number){if(Math.hypot(x-nearX,z-nearZ)>8||time-nearTime>.2){nearX=x;nearZ=z;nearTime=time;nearActors=actors.filter(a=>!a.dormant&&a.category!=='boat'&&Math.hypot(a.position.x-x,a.position.z-z)<40);}const p={x,y,z};return !nearActors.some(a=>{if(a.hit||a.dead)return false;const frame=roofPlatform(a.id),roof=frame&&vehicleRoofHeight(frame,x,z,y);if(roof!==undefined&&y>=roof-.06)return false;return overlapsWalker(actorBody(a),p,.04);});}
  function update(dt:number,view:T.Vector3,player:Walker|null=null,renderCamera?:T.Camera,illustration=false){if(exporting&&dt>0)return;const simulationStart=performance.now();
    const detailed=detailedPerformance.enabled&&dt>0&&(!paused||illustration)&&diagnosticFrame++%detailedPerformance.every===0;
    let preparedAt=simulationStart,actorAt=simulationStart,lastCategory:Category|undefined,vehiclesMs=0,pedestriansMs=0,otherMs=0;
    const originalVehicleGround=vehicleGround,originalPedestrianGround=pedestrianGround,originalVehicleClear=vehicleWorldClear,originalPedestrianClear=pedestrianClear,originalRecoveryClear=recoveryClear;
    if(detailed){
      for(const cost of Object.values(callbackFrame)){cost.calls=0;cost.ms=0;}
      vehicleGround=timedXYZ('vehicleGround',originalVehicleGround);pedestrianGround=timedXYZ('pedestrianGround',originalPedestrianGround);
      pedestrianClear=timedXYZ('pedestrianClear',originalPedestrianClear);recoveryClear=timedXYZ('pedestrianClear',originalRecoveryClear);
      vehicleWorldClear=body=>{const start=performance.now(),value=originalVehicleClear(body),cost=callbackFrame.vehicleClear;cost.ms+=performance.now()-start;cost.calls++;return value;};
    }
    illustrationView=illustration;cameraPosition.copy(view);
    if(renderCamera)renderView=renderCamera;if(renderView){renderView.updateMatrixWorld();renderFrustum.setFromProjectionMatrix(renderProjection.multiplyMatrices(renderView.projectionMatrix,renderView.matrixWorldInverse),renderView.coordinateSystem,renderView.reversedDepth);}dt=Math.max(0,Math.min(dt,.05));yielding=0;if((!paused||illustration)&&!exporting){time+=dt;
    const frameDt=dt;prepareSimulation(frameDt,view,player);roadDensity.clear();for(const car of traffic)if(!car.dormant)roadDensity.add(actorBody(car));
    // Route topology must stay fixed throughout arbitration. Preparing all
    // continuations here also prevents a cached reach from outliving its route.
    for(let i=0;i<traffic.length;i++){
      const car=traffic[(planningCursor+i)%traffic.length];
      if(simulationTiers[car.id]&&!car.dormant&&!parked.has(car.id))extendTrafficJourney(car);
    }
    planningCursor=(planningCursor+3)%Math.max(1,traffic.length);
    // Keep a conservative 70m obstacle margin around the complete 650m driving
    // simulation region. A frozen city-wide fleet needs neither queue grouping
    // nor predictions, but every body an awake car can reach stays in the grid.
    trafficFlow.begin([...trafficAgents.values()].filter(agent=>{
      const a=actors[agent.id];if(a.dormant)return false;
      return illustration||simulationTiers[a.id]>0||a.position.distanceToSquared(view)<720*720||!!player&&(a.position.x-player.x)**2+(a.position.z-player.z)**2<200*200;
    }));
    if(player&&previousPlayer&&dt>0){const dx=player.x-previousPlayer.x,dz=player.z-previousPlayer.z,length=Math.hypot(dx,dz),factor=length<dt*7?1/dt:0;playerVelocity.x=T.MathUtils.damp(playerVelocity.x,dx*factor,8,dt);playerVelocity.z=T.MathUtils.damp(playerVelocity.z,dz*factor,8,dt);}else{playerVelocity.x=playerVelocity.z=0;}
    previousPlayer=player?{...player}:null;
    const localQuery=player?nearbyPedestrians(player,16):{found:[],checked:0};localWalkerCandidates=localQuery.checked;
    // Preserve the original strict radius/layer filters and stable actor order;
    // avoidance chooses its bounded neighbours from this ordered local list.
    const localWalkers=localWalkerActors=player?localQuery.found.filter(a=>!a.dead&&!a.hit&&Math.abs(a.position.y-player.y)<1.5&&Math.hypot(a.position.x-player.x,a.position.z-player.z)<16).sort((a,b)=>a.id-b.id):[];
    if(detailed)preparedAt=actorAt=performance.now();
    for(const a of scheduledActors){
      if(backgroundStarted){backgroundSpent+=performance.now()-backgroundStarted;backgroundStarted=0;}
      if(detailed){const now=performance.now(),elapsed=now-actorAt;if(lastCategory==='vehicle')vehiclesMs+=elapsed;else if(lastCategory==='person')pedestriansMs+=elapsed;else if(lastCategory)otherMs+=elapsed;actorAt=now;lastCategory=a.category;}
      if(a.dormant)continue;
      if(a.dead){
        stepPedestrianDeath(a.dead,frameDt);a.simulatedDt=0;
        // The corpse has no locomotion or collision. A replacement can only
        // return at its existing route station after the player has left it.
        actorSphere.center.copy(a.position);actorSphere.center.y+=1;actorSphere.radius=3;
        const limit=inCentral(view.x,view.z)&&view.y<140?170:420;
        const visible=!!renderView&&a.position.distanceTo(view)<limit&&renderFrustum.intersectsSphere(actorSphere);
        if(canRespawnPedestrian(a.dead,a.position,view,player,visible)){
          // A previous avoidance/vehicle impact may have moved the body away
          // from its route. Validate the actual restored location as well.
          let station=a.s;if(!a.journey&&!a.parkWander){station=((station%(a.route.length*2))+a.route.length*2)%(a.route.length*2);if(station>a.route.length)station=2*a.route.length-station;}
          a.route.sample(station,respawnPoint);if(a.avoid){respawnPoint.x+=a.avoid.x;respawnPoint.z+=a.avoid.z;}
          const floor=pedestrianGround(respawnPoint.x,respawnPoint.y,respawnPoint.z);if(Number.isFinite(floor)&&Math.abs(floor-respawnPoint.y)<.65)respawnPoint.y=floor;
          actorSphere.center.copy(respawnPoint);actorSphere.center.y+=1;
          const restoredVisible=!!renderView&&respawnPoint.distanceTo(view)<limit&&renderFrustum.intersectsSphere(actorSphere);
          if(canRespawnPedestrian(a.dead,respawnPoint,view,player,restoredVisible)&&pedestrianClear(respawnPoint.x,respawnPoint.y,respawnPoint.z)){
            a.dead=undefined;deadActors.delete(a);a.hit=undefined;a.bulletHits=0;a.healthPoints=100;a.lastMeleeAt=undefined;stopRetaliation(a);a.flinchUntil=undefined;a.panic=undefined;a.recovering=false;a.wetUntil=undefined;a.speed=0;a.walkSpeed=0;a.nextSimulation=undefined;a.nextPlanTime=undefined;a.pitch=0;pose(a);indexPedestrian(a);pedestrianRespawns++;
          }
        }
        continue;
      }
      if(simulationSteps[a.id]<0)continue;
      if(simulationTiers[a.id]===1){
        if(backgroundSpent>=2){simulationBudget.deferred++;continue;}
        backgroundStarted=performance.now();
      }
      const dt=simulationSteps[a.id];simulationBudget.stepped++;if(a.category==='vehicle')a.trafficReason=undefined;
      if(a.hit){
        if(stepPedestrianImpact(a.hit,a.position,dt,pedestrianGround,recoveryClear)){
          const landed=a.position.clone();a.hit=undefined;a.pitch=0;pose(a);
          const off=a.avoid??={x:0,z:0,side:0};off.x+=landed.x-a.position.x;off.z+=landed.z-a.position.z;a.position.copy(landed);a.recovering=true;
        }
        continue;
      }
      if(a.retaliation&&stepRetaliation(a,player))continue;
      if(a.panic&&stepPanic(a,dt,player))continue;
      if(a.recovering&&a.avoid){
        const off=a.avoid,base={x:a.position.x-off.x,y:a.position.y,z:a.position.z-off.z};
        avoidPlayer(off,base,a.forward,null,dt,recoveryClear);a.position.x=base.x+off.x;a.position.z=base.z+off.z;
        const floor=pedestrianGround(a.position.x,a.position.y,a.position.z);if(Number.isFinite(floor))a.position.y=floor;
        a.speed=1.2;a.walkPhase+=dt*7.2;
        if(Math.hypot(off.x,off.z)<.03){a.recovering=false;a.speed=0;pose(a);}
        continue;
      }
      if(a.category==='vehicle'&&a.push&&a.id!==controlled){
        if(!vehiclePhysicsVisible(a,view)){
          // Keep the displaced pose and route coordinate together while asleep.
          // Resuming uses only the current frame dt: no catch-up jump, wall crossing,
          // or snapping back to the original route. Nearby cars never sleep.
          a.push.hold=Math.max(0,a.push.hold-dt);const decay=Math.exp(-4*dt);a.push.vx*=decay;a.push.vz*=decay;
          a.speed=0;a.jolt=(a.jolt||0)*decay;continue;
        }
        const shift=stepVehiclePush(actorBody(a),a.push,dt,vehicleWorldClear,vehicleGround,!parked.has(a.id));a.position.x+=shift.x;a.position.y+=shift.dy;a.position.z+=shift.z;if(a.push.hold===0&&Math.hypot(a.push.vx,a.push.vz)<.005&&(parked.has(a.id)||Math.hypot(a.push.x,a.push.z)<.002)){if(parked.has(a.id)||Math.abs((a.push.groundY??a.position.y)-a.route.sample(a.s,p0).y)<.10){if(!parked.has(a.id)){a.position.x-=a.push.x;a.position.z-=a.push.z;}a.push=undefined;}}
      }
      a.jolt=(a.jolt||0)*Math.exp(-dt*4);if(a.rollTime){a.rollTime=Math.max(0,a.rollTime-dt);a.roll=(a.rollSign||1)*(1-a.rollTime/1.6)*Math.PI; }if(parked.has(a.id))continue;let speed=a.baseSpeed;
      if(a.category==='vehicle'){
        a.route.sample(a.s+5,p0);a.route.sample(a.s+12,p1);p1.sub(p0).normalize();speed*=T.MathUtils.clamp(a.forward.dot(p1),.25,1);
      }
      if(a.category==='tram'&&!a.route.data.loop&&a.s+speed*dt>=a.route.length){if(a.position.distanceTo(view)>200){a.s=0;}else speed=0;}
      if(a.category==='boat'&&!a.route.data.loop){const end=Math.min(a.s%(2*a.route.length),Math.abs(a.s%(2*a.route.length)-a.route.length));speed*=T.MathUtils.clamp(end/35,.18,1);}
      const walkX=a.position.x,walkZ=a.position.z,walkPhase=a.walkPhase,walkYaw=a.yaw;
      const neighbours:WalkingNeighbour[]=a.category==='person'&&player&&Math.hypot(a.position.x-player.x,a.position.z-player.z)<12?localWalkers.filter(p=>p!==a&&Math.hypot(p.position.x-a.position.x,p.position.z-a.position.z)<4.2).map(p=>({id:p.id,x:p.position.x,y:p.position.y,z:p.position.z,radius:.45*p.scale,vx:p.forward.x*p.speed,vz:p.forward.z*p.speed})):[];
      const passingPlayer=player&&Math.hypot(a.position.x-player.x,a.position.z-player.z)<7?player:null;
      const pedestrianObstacles:Walker[]=[...(passingPlayer?[passingPlayer]:[]),...neighbours];
      if(a.category==='person'&&(a.avoid||passingPlayer||neighbours.length)){
        const off=a.avoid??={x:0,z:0,side:0},base={x:a.position.x-off.x,y:a.position.y,z:a.position.z-off.z,radius:.45*a.scale};
        avoidPlayer(off,base,a.forward,passingPlayer,dt,pedestrianClear,{neighbours,ground:pedestrianGround,velocity:playerVelocity,speed:a.baseSpeed});a.position.x=base.x+off.x;a.position.z=base.z+off.z;
        const floor=pedestrianGround(a.position.x,a.position.y,a.position.z);if(Number.isFinite(floor)&&Math.abs(floor-a.position.y)<.65)a.position.y=floor;
        if(!passingPlayer&&!neighbours.length&&Math.hypot(off.x,off.z)<.001)a.avoid=undefined;
      }
      // Route distance bounds displacement even around bends. Only run the fine
      // 18 cm sweep if this actor can actually reach the player within its braking horizon.
      const horizon=Math.max(2,a.speed*a.speed/10+a.speed*.25+1);
      const reach=horizon+Math.hypot(a.width+.5,a.length+.5)/2+(player?.radius??.45)+.25;
      const protect=player&&a.id!==player.vehicleId&&a.category!=='boat'&&Math.hypot(a.position.x-player.x,a.position.z-player.z)<Math.min(55,reach);
      const signalAllowance=a.journey&&roaming?roaming.stopDistance(a.journey,a.s,signalTime,a.category==='person'):Infinity;let allowance=signalAllowance;if(Number.isFinite(allowance)){speed=Math.min(speed,Math.sqrt(3*Math.max(0,allowance)));if(a.category==='vehicle')a.trafficReason='signal';}
      if(a.parkWander&&parkWander&&a.s>=a.route.length-.2){
        if(time<(a.nextPlanTime??0)){a.speed=0;a.walkSpeed=0;continue;}
        const next=planWithinBudget(()=>{
          const occupied=parkWalkers.filter(p=>!p.dead&&p!==a).map(p=>p.position.toArray() as [number,number,number]);
          return parkWander!.plan(a.position.toArray(),a.yaw,occupied);
        });
        if(next){a.route=new Route({p:next,loop:false});a.s=0;a.avoid=undefined;a.baseSpeed=parkWander.speed();a.nextPlanTime=undefined;}
        else{a.nextPlanTime=time+1+(a.id%11)*.09;speed=0;}
      }
      if(a.journey&&a.s>=a.route.length-.0001&&roaming){if(a.category==='vehicle'){a.trafficReason='route';a.networkWaiting=true;speed=0;}else{if(time<(a.nextPlanTime??0)){a.speed=0;a.walkSpeed=0;continue;}const next=planWithinBudget(()=>roaming!.plan(a.position.toArray(),a.yaw,a.width,a.length,random,true,a.journey));if(next){a.journey=next;a.route=new Route({p:next.p,loop:false});a.s=0;a.networkWaiting=false;a.nextPlanTime=undefined;allowance=roaming.stopDistance(next,0,signalTime,true);}else{a.trafficReason='route';a.networkWaiting=true;a.nextPlanTime=time+.6+(a.id%11)*.07;speed=0;}}}
      const seaObstacle=a.category==='boat'?marineObstacle?.():undefined;if(seaObstacle&&Math.hypot(a.position.x-seaObstacle.x,a.position.z-seaObstacle.z)<90){const horizon=Math.max(4,a.speed*a.speed/4+3);for(let d=0;d<=horizon;d+=.3)if(bodiesOverlap(futureBody(a,d),seaObstacle,1)){allowance=Math.max(0,d-.35);speed=Math.min(speed,Math.sqrt(4*Math.max(0,allowance-.5)));break;}}
      if(a.category==='person'&&a.baseSpeed>0&&!neighbours.length)for(const waiting of waitingCells.get(Math.floor(a.position.x/8)+'_'+Math.floor(a.position.z/8))||[]){if(waiting.dead||waiting.hit||a.position.distanceToSquared(waiting.position)>9)continue;const safe=safeTravel(1.5,d=>futureBody(a,d),{x:waiting.position.x,y:waiting.position.y,z:waiting.position.z,radius:.37},.08);if(safe<1.5){allowance=Math.min(allowance,safe);speed=Math.min(speed,safe*.8);}}
      if(protect&&a.category!=='person'){allowance=Math.min(allowance,safeTravel(horizon,d=>futureBody(a,d),player,.20));if(allowance<horizon-.01){speed=Math.min(speed,Math.sqrt(10*Math.max(0,allowance-.25)));yielding++;}}
      for(const id of parked){if(actors[id].dormant||a.category==='vehicle'||a.category==='person'&&id===controlled)continue;const obstacle=actors[id],horizon=Math.max(2,a.speed*a.speed/10+1),bound=horizon+Math.hypot(a.width+.5,a.length+.5)/2+Math.hypot(obstacle.width+.5,obstacle.length+.5)/2+1;if(Math.hypot(a.position.x-obstacle.position.x,a.position.z-obstacle.position.z)>Math.min(45,bound))continue;const obstacleBody=actorBody(obstacle);for(let d=0;d<=horizon;d+=.18)if(bodiesOverlap(futureBody(a,d),obstacleBody,.35)){allowance=Math.min(allowance,Math.max(0,d-.22));speed=Math.min(speed,Math.sqrt(10*Math.max(0,allowance-.3)));break;}}
      if(a.category==='vehicle'){
        const horizon=Math.max(4,a.speed*a.speed/6+Math.max(a.speed,2)*.65+1);
        const gap=trafficFlow.allowance(trafficAgents.get(a.id)!,horizon);
        allowance=Math.min(allowance,gap);
        if(gap<horizon-.01){speed=Math.min(speed,Math.sqrt(6*Math.max(0,gap-.3)));if(gap<1&&gap+.05<signalAllowance)a.trafficReason='traffic';}

      }
      a.speed=T.MathUtils.damp(a.speed,speed,3,dt);let step=Math.min(a.speed*dt,Math.max(0,allowance),a.journey?Math.max(0,a.route.length-a.s):Infinity);const oldS=a.s,oldYaw=a.yaw,oldY=a.position.y,oldRoad=a.category==='vehicle'?roadDensity.at(actorBody(a)):undefined;
      if(a.category==='vehicle'&&step>0)step=Math.min(step,trafficFlow.sweep(trafficAgents.get(a.id)!,step));
      if(a.category==='person'&&a.avoid&&step>0){
        const from={x:a.position.x,y:a.position.y,z:a.position.z,radius:.45*a.scale};
        const safe=(d:number)=>{const p=futureBody(a,d),to={x:p.x,y:p.y,z:p.z,radius:from.radius};return pedestrianSeparation(from,to,pedestrianObstacles)&&pedestrianSweep(from,to,pedestrianClear,pedestrianGround);};
        if(!safe(step)){let low=0,high=step;for(let i=0;i<7;i++){const mid=(low+high)/2;if(safe(mid))low=mid;else high=mid;}step=low;yielding++;}
      }
      if(allowance<=.000001&&protect){a.speed=0;walkMotion(a,walkX,walkZ,walkPhase,walkYaw,dt);continue;}a.s+=step;pose(a);if(a.journey&&a.category==='vehicle'&&!vehicleWorldClear(actorBody(a))){a.trafficReason='world';a.s=oldS;pose(a);a.yaw=oldYaw;a.speed=0;}
      if(a.category==='vehicle'&&a.push&&!groundPushedCar(a,dt,oldY)){a.s=oldS;pose(a);a.yaw=oldYaw;a.speed=0;}
      if(seaObstacle&&bodiesOverlap(actorBody(a),seaObstacle,.65)){a.s=oldS;pose(a);a.yaw=oldYaw;a.speed=0;}
      if(a.category==='person'&&a.avoid&&!pedestrianClear(a.position.x,a.position.y,a.position.z)){a.s=oldS;pose(a);a.speed=0;}
      if(protect&&a.category!=='person'&&overlapsWalker(actorBody(a),player,.08)){a.s=oldS;pose(a);a.yaw=oldYaw;a.speed=0;}else if(step<a.speed*dt)a.speed=dt?step/dt:0;
      if(a.category==='vehicle'){
        roadDensity.transfer(oldRoad,roadDensity.at(actorBody(a)));
        a.trafficStopped=a.speed<.12&&a.trafficReason!=='signal'?(a.trafficStopped??0)+dt:0;
      }
      walkMotion(a,walkX,walkZ,walkPhase,walkYaw,dt);
    }
  }
    simulationBudget.routePlans=planningCount;simulationBudget.routePlanMs=planningSpent;
    const simulationEnd=performance.now();let contactsEnd=simulationEnd,streamEnd=simulationEnd;
    if(detailed){
      const elapsed=simulationEnd-actorAt;if(lastCategory==='vehicle')vehiclesMs+=elapsed;else if(lastCategory==='person')pedestriansMs+=elapsed;else if(lastCategory)otherMs+=elapsed;
      vehicleGround=originalVehicleGround;pedestrianGround=originalPedestrianGround;vehicleWorldClear=originalVehicleClear;pedestrianClear=originalPedestrianClear;recoveryClear=originalRecoveryClear;
      const alpha=detailedPerformance.samples++?.3:1;
      detailedPerformance.preparationMs+=(preparedAt-simulationStart-detailedPerformance.preparationMs)*alpha;detailedPerformance.vehiclesMs+=(vehiclesMs-detailedPerformance.vehiclesMs)*alpha;detailedPerformance.pedestriansMs+=(pedestriansMs-detailedPerformance.pedestriansMs)*alpha;detailedPerformance.otherMs+=(otherMs-detailedPerformance.otherMs)*alpha;
      for(const name of Object.keys(callbackFrame) as CallbackProfile[]){const current=callbackFrame[name],average=detailedPerformance.callbacks[name];average.calls+=(current.calls-average.calls)*alpha;average.ms+=(current.ms-average.ms)*alpha;}
    }
    if((!paused||illustration)&&!exporting&&dt>0){settleTrafficContacts(view);contactsEnd=performance.now();streamTraffic(view,player);streamEnd=performance.now();}
    if(time>=nextDensityReport){root.userData.trafficDensity.live=roadDensity.summary();root.userData.trafficDensity.streaming={capacity:trafficCapacity,poolRoads:trafficSpawns.size,retired:trafficRetired,spawned:trafficSpawned,recentEvents:trafficEvents.slice(-8)};nextDensityReport=time+1;}
    // All moving, falling and respawning walkers are in the scheduled set.
    // Refresh only these grid memberships before the 50m render query.
    for(const a of scheduledActors)indexPedestrian(a);
    pedestrianDialogue.update(time,player,localWalkerActors,!paused&&!illustration&&!exporting&&controlled===null);
    const driver=controlled===null?undefined:actors[controlled],renderAnchor=driver?.position??player??view;
    renderBudget.anchor=[renderAnchor.x,renderAnchor.y,renderAnchor.z];renderBudget.anchorKind=driver?'vehicle':player?'player':'camera';
    renderBudget.nearPedestrians=renderBudget.mediumPedestrians=renderBudget.hiddenPedestrians=renderBudget.visibleTraffic=renderBudget.hiddenTraffic=0;
    const nearbyRenderPeople=exporting||illustration?walkers:nearbyPedestrians(renderAnchor,50).found;
    renderBudget.hiddenPedestrians=walkers.length-nearbyRenderPeople.length;
    renderActors.length=0;renderActors.push(...nonWalkers,...nearbyRenderPeople);
    renderBudget.pedestrianCandidates=nearbyRenderPeople.length;renderBudget.totalCandidates=renderActors.length;
    if(!exporting&&!illustration)for(const id of pedestrianLevels.keys()){const p=actors[id].position;if((p.x-renderAnchor.x)**2+(p.y-renderAnchor.y)**2+(p.z-renderAnchor.z)**2>2500)pedestrianLevels.delete(id);}
    for(const b of batches)b.count=0;let wakesCount=0,shadowsCount=0;vehicleLights.begin(!illustration&&!exporting);
    for(const a of renderActors){if(a.dormant||a.dead&&!pedestrianCorpseVisible(a.dead))continue;const distance=a.position.distanceTo(view),limit=a.category==='person'?(inCentral(view.x,view.z)&&view.y<140?170:420):a.category==='boat'?14000:a.category==='tram'?3000:(inCentral(view.x,view.z)&&view.y<140?1100:2400);
      const localDistanceSquared=(a.position.x-renderAnchor.x)**2+(a.position.y-renderAnchor.y)**2+(a.position.z-renderAnchor.z)**2;
      let pedestrianLevel:PedestrianVisualLevel='near';
      if(!exporting&&!illustration){
        if(a.category==='person'){
          pedestrianLevel=pedestrianVisualLevel(localDistanceSquared,pedestrianLevels.get(a.id));
          if(pedestrianLevel==='hidden'){pedestrianLevels.delete(a.id);renderBudget.hiddenPedestrians++;continue;}
          pedestrianLevels.set(a.id,pedestrianLevel);
        }else if((a.category==='vehicle'||a.category==='tram')&&a.id!==controlled&&localDistanceSquared>50*50){renderBudget.hiddenTraffic++;continue;}
      }
      // The atlas uses a separate seven-batch, colour-block crowd from these same routes.
      if(illustration&&root.userData.illustratedCrowd&&a.category==='person')continue;
      if(!exporting&&!illustration&&a.id!==controlled&&(distance>limit||((a.kind==='harbourgt'||a.kind==='mclaren'||a.kind==='silverwedge')&&distance>220)))continue;
      // Matrix visibility is separate from the bounded interaction simulation.
      if(!exporting&&renderView&&a.id!==controlled&&distance>55){actorSphere.center.copy(a.position);actorSphere.center.y+=2;actorSphere.radius=a.length*.6+a.width+5;if(!renderFrustum.intersectsSphere(actorSphere))continue;}
      let b=a.batch;
      if(a.category==='person'){
        if(pedestrianLevel==='medium'){b=mediumPeople.get(b)!;renderBudget.mediumPedestrians++;}else renderBudget.nearPedestrians++;
      }else if(a.category==='vehicle'||a.category==='tram')renderBudget.visibleTraffic++;
      if(!exporting&&a.id!==controlled&&distantBatches.has(b)){
        a.farModel=a.kind==='teslaroadster'?localDistanceSquared>(a.farModel?18:22)**2:distance>(a.farModel?80:100);if(a.farModel)b=distantBatches.get(b)!;
      }
      if(a.kind==='mclaren'&&p1Batches.length){
        // Keep one mesh for the whole driving session, including stops and creeping.
        if(illustration)p1Level=2;
        else if(exporting)p1Level=0;
        else if(a.id===controlled)p1Level=1;
        else p1Level=distance>(p1Level===2?72:88)?2:distance>(p1Level===0?24:19)?1:0;
        b=p1Batches[p1Level];
      }
      const index=b.count++;if(index>=b.capacity)throw Error('动态模型实例数超出容量');
      // The planted foot remains on the route surface; walking articulation lifts the other foot.
      const wetAmount=T.MathUtils.clamp(((a.wetUntil??0)-time)/.25,0,1),flinchAmount=T.MathUtils.clamp(((a.flinchUntil??0)-time)/.35,0,1);
      const gait=a.dead||a.hit?0:a.category==='person'?Math.min(1,(a.recovering?a.speed:a.walkSpeed??a.speed)/.9):1,legAngle=Math.abs(Math.sin(a.walkPhase)*.43*gait);
      const bob=a.category==='person'?(-.893+.893*Math.cos(legAngle)+.181*Math.sin(legAngle))*a.scale:a.category==='boat'?Math.sin(time*1.1+a.phase)*.045:0;
      euler.set(a.dead?-a.dead.tilt:a.hit?-a.hit.tilt:a.pitch+.10*wetAmount-.18*flinchAmount,a.dead?a.dead.heading:a.hit?a.hit.heading:a.yaw,a.category==='boat'?Math.sin(time*.7+a.phase)*.008:(a.roll||0)+Math.sin(time*24)*(a.jolt||0)*.18,'YXZ');quaternion.setFromEuler(euler);scale.set(a.scale,a.scale*(1-(a.damage||0)*.10),a.scale*(1-(a.damage||0)*.14));p0.copy(a.position);p0.addScaledVector(a.forward,Math.sin(time*20)*(a.jolt||0)*.45);p0.y+=bob+(a.dead?.22*a.scale*Math.sin(a.dead.tilt):0)+(a.roll?Math.abs(Math.sin(a.roll))*.95+Math.max(0,-Math.cos(a.roll))*1.5:0);matrix.compose(p0,quaternion,scale);
      if(a.category==='vehicle')(a.roofMatrix??=new T.Matrix4()).copy(matrix);
      if(b.lamps&&Math.abs(a.roll||0)<.25)vehicleLights.add(matrix,b.lamps,a.length,a.width,distance,a.position,a.yaw,a.pitch);
      for(const part of b.parts){for(const mesh of part.meshes){const material=mesh.material as T.Material;const exposure=material.userData.wheelExposure;if(exposure)exposure.value=Math.abs(a.speed)/material.userData.wheelRadius*Math.max(dt,1/60)*10/(Math.PI*2);}
        partMatrix.copy(matrix).multiply(part.bind);let angle=0;
        if(part.name.startsWith('wheel'))angle=a.s/part.radius;
        else if(a.dead&&limbNames.has(part.name)){angle=(part.name.endsWith('Arm')?-.18:part.name==='leftLeg'?.08:-.08)*Math.min(1,a.dead.tilt*2);}
        else if(a.hit&&limbNames.has(part.name)){angle=part.name.endsWith('Arm')?-1.05:part.name==='leftLeg'?.38:-.25;angle*=Math.min(1,a.hit.tilt*2);}
        else if(flinchAmount&&part.name.endsWith('Arm'))angle=-.65*flinchAmount;
        else if(a.retaliation&&part.name.endsWith('Arm')){const age=a.retaliation.started===undefined?-1:time-a.retaliation.started;angle=part.name==='leftArm'?-.62:age<0?-.7:age<.42?-.85-age*.8:-1.65*Math.max(0,1-(age-.42)/.3);}
        else if(wetAmount&&part.name.endsWith('Arm'))angle=(-1.65+Math.sin(time*9+a.phase)*.12)*wetAmount;
        else if(limbNames.has(part.name)){const sign=part.name==='leftLeg'||part.name==='rightArm'?1:-1;angle=Math.sin(a.walkPhase)*sign*(part.name.endsWith('Arm')?(a.panic?.62:.38):.43)*gait;}
        if((a.kind==='harbourgt'||a.kind==='mclaren'||a.kind==='silverwedge'||a.kind==='teslaroadster')&&/^(wheel|brake|axle)-[lr]f$/.test(part.name))partMatrix.multiply(rotation.makeRotationY(a.steer||0));
        if(angle)partMatrix.multiply(rotation.makeRotationX(angle));part.meshes[0].setMatrixAt(index*part.stride+part.slot,partMatrix);
      }
      if(a.category==='boat'){p0.copy(a.position);p0.y=.045;quaternion.setFromEuler(euler.set(0,a.yaw,0));scale.set(a.length/26,1,a.length/26);wakes.setMatrixAt(wakesCount++,partMatrix.compose(p0,quaternion,scale));}
      if(a.category==='vehicle'||a.category==='tram'){p0.copy(a.position);p0.y+=.018;quaternion.setFromEuler(euler.set(a.pitch,a.yaw,0,'YXZ'));scale.set(a.width*.65,1,a.length*.54);shadows.setMatrixAt(shadowsCount++,partMatrix.compose(p0,quaternion,scale));}
    }
    for(const b of batches)for(const part of b.parts){if(part.slot)continue;for(const mesh of part.meshes){mesh.count=b.count*part.stride;mesh.visible=b.count>0;}if(b.count){const buffer=part.meshes[0].instanceMatrix;buffer.clearUpdateRanges();buffer.addUpdateRange(0,b.count*part.stride*16);buffer.needsUpdate=true;}}
    vehicleLights.end();wakes.count=wakesCount;shadows.count=shadowsCount;for(const mesh of [wakes,shadows])if(mesh.count){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,mesh.count*16);mesh.instanceMatrix.needsUpdate=true;}
    if(dt>0){const end=performance.now(),alpha=phasePerformance.samples++?.08:1;phasePerformance.simulationMs+=(simulationEnd-simulationStart-phasePerformance.simulationMs)*alpha;phasePerformance.contactsMs+=(contactsEnd-simulationEnd-phasePerformance.contactsMs)*alpha;phasePerformance.streamMs+=(streamEnd-contactsEnd-phasePerformance.streamMs)*alpha;phasePerformance.instancesMs+=(end-streamEnd-phasePerformance.instancesMs)*alpha;phasePerformance.totalMs+=(end-simulationStart-phasePerformance.totalMs)*alpha;}
  }
  const atlasWalkers=actors.filter(a=>a.category==='person'),atlasPool:number[][]=[],atlasPoints:number[][]=[];
  const atlasPosition=new T.Vector3(),atlasAhead=new T.Vector3(),atlasBehind=new T.Vector3();
  /** Illustration-only companions follow the existing walk routes, without changing gameplay actors. */
  function illustrationWalkers(){
    let count=0;
    for(const a of atlasWalkers){
      if(a.dead||a.dormant)continue;
      actorSphere.center.copy(a.position);actorSphere.center.y+=1.5;actorSphere.radius=9;
      if(renderView&&!renderFrustum.intersectsSphere(actorSphere))continue;
      const copies=!a.parkWander&&a.baseSpeed>0&&!a.hit&&a.route.length>12?3:1;
      for(let copy=0;copy<copies;copy++){
        let heading=a.yaw;
        if(copy===0)atlasPosition.copy(a.position);
        else{
          const r=a.route;let s=((a.s+(copy===1?3.6:-3.6))%(r.length*2)+r.length*2)%(r.length*2),direction=1;
          if(s>r.length){s=2*r.length-s;direction=-1;}
          r.sample(s,atlasPosition);r.sample(s-.7,atlasBehind);r.sample(s+.7,atlasAhead);
          atlasAhead.sub(atlasBehind).multiplyScalar(direction);heading=Math.atan2(atlasAhead.x,atlasAhead.z);
          const side=copy===1?.22:-.22;atlasPosition.x+=Math.cos(heading)*side;atlasPosition.z-=Math.sin(heading)*side;
        }
        const row=atlasPool[count]??(atlasPool[count]=new Array<number>(7));
        row[0]=atlasPosition.x;row[1]=atlasPosition.y;row[2]=atlasPosition.z;row[3]=heading;
        row[4]=a.scale*1.45;row[5]=a.hit?0:a.walkSpeed??a.speed;row[6]=a.id*3+copy;
        atlasPoints[count++]=row;
      }
    }
    atlasPoints.length=count;return atlasPoints;
  }
  function nearestVehicle(p:Walker){let best:Actor|undefined,distance=Infinity;for(const a of traffic){if(a.dormant)continue;if(Math.abs(a.position.y-p.y)>2||Math.abs(a.speed)>2.5||!overlapsWalker(actorBody(a),{...p,radius:2.1}))continue;const d=a.position.distanceToSquared(new T.Vector3(p.x,p.y,p.z));if(d<distance){distance=d;best=a;}}return best;}
  function takeVehicle(id:number){const a=actors[id];if(!a||a.dormant||a.category!=='vehicle')return null;controlled=id;playerParked.add(id);parked.add(id);a.push=undefined;a.speed=0;return a;}
  function releaseVehicle(){if(controlled!==null)actors[controlled].speed=0;controlled=null;}

  function storeTeslaRoadster(){
    const a=traffic.find(a=>a.kind==='teslaroadster');if(!a)return false;
    if(!a.dormant)roadDensity.transfer(roadDensity.at(actorBody(a)),undefined);
    if(controlled===a.id)controlled=null;
    a.dormant=true;a.speed=0;a.jetActive=false;a.jetThrust=0;a.push=undefined;a.journey=undefined;
    playerParked.add(a.id);parked.add(a.id);
    // These two batches belong only to the singleton, so no other car is hidden.
    for(const b of[a.batch,distantBatches.get(a.batch)])if(b){b.count=0;for(const p of b.parts)for(const mesh of p.meshes){mesh.count=0;mesh.visible=false;}}
    collisionTime=-Infinity;waterCacheAt=-Infinity;return true;
  }
  function parkVehicle(id:number,position:T.Vector3,yaw:number){
    const a=actors[id];if(!a||a.category!=='vehicle'||![position.x,position.y,position.z,yaw].every(Number.isFinite))return false;
    const previousRoad=a.dormant?undefined:roadDensity.at(actorBody(a));
    playerParked.add(id);parked.add(id);a.dormant=false;a.networkWaiting=false;
    a.position.copy(position);a.yaw=yaw;a.forward.set(Math.sin(yaw),0,Math.cos(yaw));a.speed=0;a.push=undefined;
    a.journey=undefined;a.simulatedDt=0;a.nextSimulation=undefined;a.trafficStopped=0;
    if(a.kind==='teslaroadster'){a.pitch=0;a.steer=0;a.roll=0;a.rollTime=0;a.jolt=0;}
    roadDensity.transfer(previousRoad,roadDensity.at(actorBody(a)));
    collisionTime=-Infinity;waterCacheAt=-Infinity;
    return true;
  }

  let vehicleWorldClear:VehicleWorldClear=()=>true;
  let vehicleGround:VehicleGround=(_x,_z,y)=>y;
  function groundPushedCar(a:Actor,dt:number,previousY:number){
    const y=vehicleGround(a.position.x,a.position.z,previousY);
    if(y===null||!Number.isFinite(y)||Math.abs(y-previousY)>.35)return false;
    // Once XZ has returned to the authored route, only the sampled elevation
    // override remains. Ordinary route traffic already uses that same footprint.
    if(a.push&&(Math.hypot(a.push.x,a.push.z)>.002||Math.hypot(a.push.vx,a.push.vz)>.005)){
      const body=actorBody(a);body.y=y;if(!vehicleWorldClear(body))return false;
    }
    // Follow the actual surface while bounding visual lag to ten centimetres.
    a.position.y=y+T.MathUtils.clamp((previousY-y)*Math.exp(-18*dt),-.10,.10);
    if(a.push)a.push.groundY=a.position.y;return true;
  }
  function pushCar(source:StreetBody,target:Actor,sourceSpeed:number){
    const state=target.push??=createVehiclePush(),side=(target.position.x-source.x)*Math.cos(source.yaw)-(target.position.z-source.z)*Math.sin(source.yaw);
    const relative=Math.hypot(Math.sin(source.yaw)*sourceSpeed-Math.sin(target.yaw)*target.speed,Math.cos(source.yaw)*sourceSpeed-Math.cos(target.yaw)*target.speed),shift=pushVehicleContact(source,actorBody(target),state,relative,Math.abs(side)>.1?Math.sign(side):(target.id%2?1:-1),vehicleWorldClear,vehicleGround);
    target.position.x+=shift.x;target.position.y+=shift.dy;target.position.z+=shift.z;
    if(Math.hypot(shift.x,shift.z)>1e-7){target.speed*=.68;if(shift.fresh)target.damage=Math.min(1,(target.damage||0)+Math.max(0,relative-3)/150);target.jolt=Math.max(target.jolt||0,Math.min(.06,relative*.002));}
    return shift.resolved;
  }
  // Only actual contacts are solved; distant traffic retains its cheap route simulation.
  const contactCells=new Map<string,Actor[]>(),contactingVehicles=new Set<number>();let nextFarContact=0;
  function settleTrafficContacts(view:T.Vector3){
    const farDue=time>=nextFarContact,visibleLimit=inCentral(view.x,view.z)&&view.y<140?1100:2400;
    if(farDue)nextFarContact=time+.2;
    const active=traffic.filter(a=>{if(a.dormant)return false;const d=a.position.distanceToSquared(view);return a.id===controlled||(illustrationView||d<visibleLimit*visibleLimit)&&(d<250*250||farDue||contactingVehicles.has(a.id))&&vehiclePhysicsVisible(a,view);});
    // Once a distant contact is found, finish separating it on subsequent frames.
    contactingVehicles.clear();
    const driver=controlled===null?undefined:actors[controlled];
    for(let pass=0;pass<2;pass++){
      if(driver)for(const a of active)if(a!==driver&&(a.position.x-driver.position.x)**2+(a.position.z-driver.position.z)**2<20*20&&bodiesOverlap(actorBody(driver),actorBody(a),.10)){contactingVehicles.add(a.id);pushCar(actorBody(driver),a,driver.speed);}
      contactCells.clear();
      for(const a of active){if(a===driver)continue;const key=Math.floor(a.position.x/16)+'_'+Math.floor(a.position.z/16),list=contactCells.get(key)||[];list.push(a);contactCells.set(key,list);}
      for(const a of active){if(a===driver)continue;const cx=Math.floor(a.position.x/16),cz=Math.floor(a.position.z/16);
        for(let x=cx-1;x<=cx+1;x++)for(let z=cz-1;z<=cz+1;z++)for(const b of contactCells.get(x+'_'+z)||[]){
          if(b.id<=a.id||(a.position.x-b.position.x)**2+(a.position.z-b.position.z)**2>16*16||!bodiesOverlap(actorBody(a),actorBody(b),.10))continue;
          contactingVehicles.add(a.id);contactingVehicles.add(b.id);
          const source=Math.abs(a.speed)>=Math.abs(b.speed)?a:b,target=source===a?b:a;
          if(!pushCar(actorBody(source),target,source.speed))pushCar(actorBody(target),source,target.speed);
        }
      }
    }
  }
  const collisionPosition=new T.Vector3();let collisionCandidates:Actor[]=[],collisionX=Infinity,collisionZ=Infinity,collisionTime=-Infinity;
  function clearVehicle(vehicle:{id:number},x:number,y:number,z:number,yaw:number,resolve=false){
    const a=actors[vehicle.id];if(!a)return false;
    // A conservative neighbourhood is reused across the car's small swept substeps.
    if(Math.hypot(x-collisionX,z-collisionZ)>8||time-collisionTime>.15){collisionX=x;collisionZ=z;collisionTime=time;collisionCandidates=actors.filter(b=>!b.dormant&&b.category!=='boat'&&(b.position.x-x)**2+(b.position.z-z)**2<64*64);}
    const body=actorBody(a,collisionPosition.set(x,y,z),yaw);let solid:Actor|undefined;const people:Actor[]=[];
    for(const b of collisionCandidates){if(b===a||b.dead||b.hit||(b.position.x-x)**2+(b.position.z-z)**2>(a.length+b.length+3)**2||!bodiesOverlap(body,actorBody(b),.10))continue;
      if(b.category==='person'&&resolve&&Math.abs(a.speed)>.001)people.push(b);
      else if(b.category==='vehicle'&&resolve&&Math.abs(a.speed)>.001){if(!pushCar(body,b,a.speed)){solid=b;break;}}
      else {solid=b;break;}
    }
    if(solid)return false;
    for(const p of people){const side=(p.position.x-x)*Math.cos(yaw)-(p.position.z-z)*Math.sin(yaw);stopPanic(p);stopRetaliation(p);p.hit=pedestrianImpact(a.speed,yaw,side,p.position.y);p.speed=0;p.simulatedDt=0;}
    return true;
  }
  function stats(){const counts:Record<string,number>={};for(const a of actors)counts[a.kind]=(counts[a.kind]||0)+1;return {...counts,pedestrianVisual:{...renderBudget,distances:{...PEDESTRIAN_VISUAL_DISTANCES},geometry:pedestrianGeometry},pedestrianDialogue:pedestrianDialogue.stats(),deaths,meleeHits,counterattacks,retaliatingPedestrians:retaliating.size,lastMeleeCandidates,deadPedestrians:walkers.filter(a=>a.dead).length,visibleCorpses:walkers.filter(a=>a.dead&&pedestrianCorpseVisible(a.dead)).length,pedestrianRespawns,frightenedPedestrians:walkers.filter(a=>!a.dead&&a.panic&&a.panic.until>time).length,woundedPedestrians:walkers.filter(a=>!a.dead&&(a.bulletHits??0)>0).length,gunshotAlerts:alarmed,lastAlarmCandidates,localWalkerCandidates,nearbyWalkers:localWalkerActors.length,simulationBudget:{...simulationBudget},phasePerformance:{...phasePerformance,detail:{...detailedPerformance,callbacks:Object.fromEntries(Object.entries(detailedPerformance.callbacks).map(([name,cost])=>[name,{...cost}]))}},roaming:roaming?.stats(),networkWaiting:actors.filter(a=>!a.dead&&a.networkWaiting).length,waitingPassengers:waitingPoints.length,paused,yieldingToPlayer:yielding,visible:batches.reduce((n,b)=>n+b.count,0)};}
  function viewpoint(kind:'street'|'harbour'){
    const candidates=actors.filter(a=>kind==='harbour'?a.kind==='ferry':a.category==='tram');const a=candidates.reduce((best,a)=>a.position.lengthSq()<best.position.lengthSq()?a:best,candidates[0]);
    if(!a)return {position:new T.Vector3(0,35,-180),target:new T.Vector3(0,4,0)};
    const streetPosition=a.route.sample(a.s-19,new T.Vector3()).add(new T.Vector3(a.forward.z*2.6,6.5,-a.forward.x*2.6));
    return kind==='harbour'?{position:a.position.clone().add(new T.Vector3(65,32,-90)),target:a.position.clone().add(new T.Vector3(0,3,0))}:{position:streetPosition,target:a.position.clone().add(new T.Vector3(0,2,0))};
  }
  update(0,new T.Vector3(0,30,0));
  function refineCentralSurfaces(sample:(x:number,z:number,y:number,forward?:T.Vector3)=>number){
    // Promote only complete, continuous road stretches that match an elevated alignment.
    // Ambiguous crossings retain the existing ground-level route rather than snapping upward.
    let upgraded=0;
    for(const route of new Set([...roadRoutes,...actors.filter(a=>a.category==='vehicle').map(a=>a.route)])){const ys=route.points.map((p,i)=>{const forward=route.points[Math.min(i+1,route.points.length-1)].clone().sub(route.points[Math.max(0,i-1)]).normalize();return inCentral(p.x,p.z)?sample(p.x,p.z,p.y,forward):p.y;});
      const runs:number[][]=[];let run:number[]=[];for(let i=0;i<ys.length;i++){if(ys[i]-route.points[i].y>.2)run.push(i);else if(run.length){runs.push(run);run=[];}}if(run.length)runs.push(run);
      for(const indices of runs){
        const start=indices[0],end=indices[indices.length-1];
        // Both ground-level neighbours are required to validate the transitions.
        // Endpoint runs have no preceding/following point, so leave them unchanged.
        if(end-start<=8||start===0||end===ys.length-1)continue;
        let valid=true;
        for(let i=start;i<=end+1;i++){
          const a=route.points[i-1],b=route.points[i],ya=i-1<start?a.y:ys[i-1],yb=i>end?b.y:ys[i];
          if(!Number.isFinite(ya)||!Number.isFinite(yb)||Math.abs(yb-ya)>Math.hypot(b.x-a.x,b.z-a.z)*.18+.12){valid=false;break;}
        }
        if(valid){for(const i of indices)route.points[i].y=ys[i];upgraded++;}
      }
      route.distances=[0];route.length=0;for(let i=1;i<route.points.length;i++){route.length+=route.points[i].distanceTo(route.points[i-1]);route.distances.push(route.length);}
    }root.userData.elevatedTrafficStretches=upgraded;
  }
  function connectRoaming(network:ReturnType<typeof createCityRoaming>){
    roaming=network;trafficSpawns.clear();let cars=0,people=0,unassigned=0;
    // Failed spawns must not search every donor and every station in the city.
    // Each car gets a bounded search; only a verified placement becomes visible.
    const planAttempts=new Map<number,number>(),maxInitialPlans=8,maxHomePlans=512;
    // Authored local lane pools retain their complete bounded station search.
    // The small budget applies to cars that would otherwise search city-wide donors.
    const canPlan=(a:Actor)=>a.category!=='vehicle'||(planAttempts.get(a.id)??0)<(homePaths.has(a.homeRoad??'')?maxHomePlans:maxInitialPlans);
    const initialPlan=(a:Actor,p:number[],yaw:number,walking=false)=>{
      if(!canPlan(a))return;
      planAttempts.set(a.id,(planAttempts.get(a.id)??0)+1);
      return network.plan(p,yaw,a.width,a.length,random,walking);
    };
    const authored=new Map(traffic.map(a=>[a.id,{route:a.route,s:a.s,position:a.position.clone(),forward:a.forward.clone(),yaw:a.yaw,pitch:a.pitch}]));
    parkWander=createChaterWander((x,y,z)=>pedestrianClear(x,y,z),(x,y,z)=>pedestrianGround(x,y,z));
    let parkVisitors=0;
    for(const a of actors){
      if(a.category!=='person'||a.baseSpeed===0||!inChaterWanderArea(a.position.x,a.position.y,a.position.z))continue;
      const position=parkWander.spawn();if(!position)continue;
      const path=parkWander.plan(position,parkWander.heading());if(!path)continue;
      a.parkWander=true;a.journey=undefined;a.route=new Route({p:path,loop:false});a.s=0;
      a.speed=a.baseSpeed=parkWander.speed();pose(a);a.yaw=Math.atan2(a.forward.x,a.forward.z);parkVisitors++;
    }
    root.userData.parkVisitors={count:parkVisitors,walkableSamples:parkWander.sampleCount};
    parkWalkers.length=0;parkWalkers.push(...actors.filter(a=>a.parkWander));
    for(const a of actors){if(a.category!=='vehicle'&&a.category!=='person'||a.category==='person'&&(a.baseSpeed===0||a.parkWander))continue;
      const journey=initialPlan(a,a.position.toArray(),a.yaw,a.category==='person');
      if(journey&&(!a.homeRoad||!homePaths.has(a.homeRoad)||roadDensity.at({x:journey.p[0][0],y:journey.p[0][1],z:journey.p[0][2]})===a.homeRoad)){a.journey=journey;a.route=new Route({p:journey.p,loop:false});a.s=0;pose(a);if(a.category==='vehicle')cars++;else people++;}
      else if(a.category==='vehicle'){a.networkWaiting=true;a.speed=0;parked.add(a.id);unassigned++;}
    }
    // A bad authored spawn cannot remain in a lawn. Rehome it to a verified lane
    // in the same city, then give it an independent onward plan.
    const valid=actors.filter(a=>a.category==='vehicle'&&a.journey);
    for(const a of actors.filter(a=>a.category==='vehicle'&&!a.journey&&!homePaths.has(a.homeRoad??'')))for(const donor of [...valid].sort((b,c)=>a.position.distanceToSquared(b.position)-a.position.distanceToSquared(c.position))){
      if(!canPlan(a))break;
      const position=donor.route.sample(Math.min(donor.route.length*.75,20+random()*100),new T.Vector3());
      const journey=initialPlan(a,position.toArray(),donor.yaw);if(!journey)continue;
      a.journey=journey;a.route=new Route({p:journey.p,loop:false});a.s=0;a.networkWaiting=false;parked.delete(a.id);pose(a);cars++;unassigned--;break;
    }
    let adjusted=0;const placed:StreetBody[]=[],failedSpawns:number[]=[];roadDensity.clear();
    const room=(body:StreetBody)=>roadDensity.canAdmit(roadDensity.at(body));
    for(const a of traffic){const previouslyAssigned=!!a.journey;let found=false;
      for(let s=0;a.journey&&s<a.route.length-1;s+=.4){a.s=s;pose(a);const body=actorBody(a);
        if((!homePaths.has(a.homeRoad??'')||roadDensity.at(body)===a.homeRoad)&&room(body)&&vehicleWorldClear(body)&&!placed.some(b=>Math.hypot(body.x-b.x,body.z-b.z)<20&&bodiesOverlap(body,b,1.2))){placed.push(body);roadDensity.add(body);adjusted++;found=true;break;}
      }
      if(!found&&a.homeRoad)for(const source of homePaths.get(a.homeRoad)??[]){
        if(!canPlan(a))break;
        for(let station=Math.min(3,source.length*.1);canPlan(a)&&station<source.length-.5;station+=Math.max(4,source.length/32)){
          const p=source.sample(station,new T.Vector3()),next=source.sample(Math.min(source.length,station+1),new T.Vector3());
          for(const direction of[0,Math.PI]){
          const journey=initialPlan(a,p.toArray(),Math.atan2(next.x-p.x,next.z-p.z)+direction);
          if(!journey)continue;a.journey=journey;a.route=new Route({p:journey.p,loop:false});a.s=0;pose(a);const body=actorBody(a);
          if(roadDensity.at(body)!==a.homeRoad||!room(body)||!vehicleWorldClear(body)||placed.some(b=>Math.hypot(body.x-b.x,body.z-b.z)<20&&bodiesOverlap(body,b,1.2)))continue;
          placed.push(body);roadDensity.add(body);adjusted++;found=true;break;
          }if(found)break;
        }if(found)break;
      }
      // Initial placement alone can seek another connected lane. Runtime traffic
      // never jumps to another station to hide a blocked junction.
      if(!found&&!homePaths.has(a.homeRoad??''))for(const donor of valid){
        if(!canPlan(a))break;
        const position=donor.route.sample(Math.min(donor.route.length*.8,12+random()*180),new T.Vector3());
        const journey=initialPlan(a,position.toArray(),donor.yaw);if(!journey)continue;
        a.journey=journey;a.route=new Route({p:journey.p,loop:false});
        for(let s=0;s<a.route.length-1;s+=1){a.s=s;pose(a);const body=actorBody(a);if(room(body)&&vehicleWorldClear(body)&&!placed.some(b=>Math.hypot(body.x-b.x,body.z-b.z)<20&&bodiesOverlap(body,b,1.2))){placed.push(body);roadDensity.add(body);adjusted++;found=true;break;}}
        if(found)break;
      }
      // Searching is transactional: an exhausted route must never leave a car
      // at the last rejected station (which may be in a lawn or a building).
      if(!found){const original=authored.get(a.id)!;a.route=original.route;a.s=original.s;a.position.copy(original.position);a.forward.copy(original.forward);a.yaw=original.yaw;a.pitch=original.pitch;a.journey=undefined;a.networkWaiting=true;a.speed=0;a.dormant=true;parked.add(a.id);failedSpawns.push(a.id);if(previouslyAssigned){cars--;unassigned++;}}
      if(found){parked.delete(a.id);a.networkWaiting=false;a.dormant=false;if(!previouslyAssigned){cars++;unassigned--;}}
      if(found&&a.kind!=='bus'&&a.homeRoad&&homePaths.has(a.homeRoad)){
        const spots=trafficSpawns.get(a.homeRoad)??[];
        if(spots.length<8&&!spots.some(p=>p.position.distanceToSquared(a.position)<1)){
          let dwell=0;const probe=new T.Vector3();for(let d=2;d<=80&&a.s+d<a.route.length;d+=2){a.route.sample(a.s+d,probe);probe.y=vehicleGround(probe.x,probe.z,probe.y)??probe.y;if(roadDensity.at(probe)!==a.homeRoad)break;dwell=d;}
          spots.push({road:a.homeRoad,position:a.position.clone(),yaw:a.yaw,dwell});spots.sort((a,b)=>b.dwell-a.dwell);trafficSpawns.set(a.homeRoad,spots);
        }
      }
      if(a.kind==='mclaren'||a.kind==='silverwedge'||a.kind==='teslaroadster'){parked.add(a.id);a.speed=0;}
    }
    // A unique selectable car cannot inherit an unsupported authored lane. Keep
    // the verified population/road budgets, but move its model to a safe parked
    // ordinary car. Recheck the larger hero footprint and every nearby actor.
    for(const silver of traffic.filter(a=>(a.kind==='silverwedge'||a.kind==='teslaroadster')&&a.dormant)){
      const candidates=traffic.filter(a=>!a.dormant&&!['bus','harbourgt','mclaren','silverwedge','teslaroadster'].includes(a.kind)&&inCentral(a.position.x,a.position.z))
        .sort((a,b)=>a.position.distanceToSquared(silver.position)-b.position.distanceToSquared(silver.position));
      for(const candidate of candidates){
        const body=actorBody({...candidate,kind:silver.kind,width:silver.width,length:silver.length});
        if(vehicleGround(body.x,body.z,body.y)===null||!vehicleWorldClear(body)||actors.some(a=>a!==candidate&&!a.dormant&&!a.dead&&!a.hit&&a.category!=='boat'&&Math.hypot(a.position.x-body.x,a.position.z-body.z)<20&&bodiesOverlap(body,actorBody(a),.10)))continue;
        const original={kind:candidate.kind,batch:candidate.batch,width:candidate.width,length:candidate.length,wheelbase:candidate.wheelbase};
        candidate.kind=silver.kind;candidate.batch=silver.batch;candidate.width=silver.width;candidate.length=silver.length;candidate.wheelbase=silver.wheelbase;
        Object.assign(silver,original);candidate.speed=0;parked.add(candidate.id);
        if(candidate.kind==='teslaroadster')candidate.wheelbase=2.8294;
        root.userData[candidate.kind==='teslaroadster'?'teslaRoadsterSpawn':'silverWedgeSpawn']={replaced:silver.id,verified:candidate.id,position:candidate.position.toArray(),road:candidate.homeRoad};
        break;
      }
    }
    root.userData.trafficSpawnFailures=failedSpawns;root.userData.trafficDensity.verifiedRoads=roadDensity.entries();root.userData.trafficDensity.spawnCoverage=roadDensity.summary();
    root.userData.trafficInitialPlanning={maxPerVehicle:maxInitialPlans,maxHomePerVehicle:maxHomePlans,attempts:traffic.reduce((sum,a)=>sum+(planAttempts.get(a.id)??0),0)};
    trafficCapacity=traffic.filter(a=>!a.dormant&&a.kind!=='bus'&&homePaths.has(a.homeRoad??'')).length;nextTrafficStream=time+1;
    walkers.forEach(indexPedestrian);
    return {cars,people,parkVisitors,unassigned,verifiedSpawns:adjusted,failedSpawns};
  }
  // Query only a small local cache; a water hit never enters vehicle-impact physics.
  let waterCandidates:Actor[]=[],waterCacheAt=-Infinity,waterRange=0;const waterCenter=new T.Vector3(Infinity,0,0),waterRay=new T.Ray(),waterSphere=new T.Sphere(),waterPoint=new T.Vector3(),waterBox=new T.Box3(),waterLocal=new T.Vector3(),waterDirection=new T.Vector3();
  function waterRayHit(origin:T.Vector3,direction:T.Vector3,length:number){
    if(!Number.isFinite(length)||length<=0)return undefined;
    // Keep the query radius in sync with both short water jets and 70m shots.
    // Padding covers the allowed 6m cache-origin shift and moving actor bounds.
    const queryRange=Math.max(24,Math.ceil(length/16)*16),now=performance.now();if(now-waterCacheAt>160||origin.distanceToSquared(waterCenter)>36||waterRange!==queryRange){waterCacheAt=now;waterRange=queryRange;waterCenter.copy(origin);waterCandidates=[...nearbyPedestrians(origin,queryRange+14).found,...nonPedestrians.filter(a=>!a.dormant&&a.position.distanceToSquared(origin)<(queryRange+14)**2)];}
    let distance=length+1,person:number|undefined;
    for(const a of waterCandidates){
      if(a.dormant||a.dead||a.hit)continue;
      if(a.position.distanceToSquared(origin)>(length+6)**2)continue;
      if(a.category==='person'){
        waterRay.set(origin,direction);for(const height of [.35,.91,1.46]){waterSphere.center.copy(a.position);waterSphere.center.y+=height*a.scale;waterSphere.radius=(height===1.46?.26:.34)*a.scale+.045;const hit=waterRay.intersectSphere(waterSphere,waterPoint);if(hit){const d=origin.distanceTo(hit);if(d<=length&&d<distance){distance=d;person=a.id;}}}
      }else{
        const b=actorBody(a),c=Math.cos(a.yaw),s=Math.sin(a.yaw),dx=origin.x-b.x,dz=origin.z-b.z;waterLocal.set(dx*c-dz*s,origin.y-b.y,dx*s+dz*c);waterDirection.set(direction.x*c-direction.z*s,direction.y,direction.x*s+direction.z*c);waterRay.set(waterLocal,waterDirection);waterBox.min.set(-a.width/2,0,-a.length/2);waterBox.max.set(a.width/2,b.height,a.length/2);const hit=waterRay.intersectBox(waterBox,waterPoint);if(hit){const d=waterLocal.distanceTo(hit);if(d<=length&&d<distance){distance=d;person=undefined;}}
      }
    }
    return distance<=length?{distance,person}:undefined;
  }
  function wetPedestrian(id:number){const a=actors[id];if(a?.category==='person'&&!a.dead&&!a.hit)a.wetUntil=time+1.15;}
  function meleeCandidates(origin:T.Vector3,direction:T.Vector3,range=2.2){
    if(![origin.x,origin.y,origin.z,direction.x,direction.z,range].every(Number.isFinite)||range<=0)return [];
    const length=Math.hypot(direction.x,direction.z);if(length<.0001)return [];
    const reach=Math.min(3.2,range),query=nearbyPedestrians(origin,reach,96);lastMeleeCandidates=query.checked;
    return query.found.filter(a=>!a.dead&&!a.hit&&!a.dormant&&Math.abs(a.position.y-origin.y)<=1.4).map(a=>{
      const dx=a.position.x-origin.x,dz=a.position.z-origin.z,distance=Math.hypot(dx,dz);
      return {a,distance,dot:distance<.01?1:(dx*direction.x+dz*direction.z)/(length*distance)};
    }).filter(row=>row.dot>=.55).sort((a,b)=>a.distance-b.distance||a.a.id-b.a.id).slice(0,4).map(row=>({id:row.a.id,position:row.a.position.clone(),distance:row.distance}));
  }
  function killPedestrian(a:Actor,direction:T.Vector3):PedestrianShot{
    const sampled=pedestrianGround(a.position.x,a.position.y,a.position.z),floor=Number.isFinite(sampled)?sampled:a.position.y;
    stopPanic(a);stopRetaliation(a);a.healthPoints=0;a.dead=pedestrianDeath(direction,floor,a.yaw);deadActors.add(a);a.position.y=floor;a.hit=undefined;a.flinchUntil=undefined;a.recovering=false;a.wetUntil=undefined;a.speed=0;a.walkSpeed=0;a.simulatedDt=0;a.nextSimulation=undefined;deaths++;
    // Commit the life-state before returning the one-time drop; all weapons
    // share this transition, so changing weapons cannot duplicate the reward.
    return {hit:true,killed:true,drop:{position:a.position.clone(),money:20+Math.floor(Math.random()*131)}};
  }
  function hitPedestrianMelee(id:number,source:T.Vector3,direction:T.Vector3,strike:PedestrianMeleeStrike):PedestrianMeleeHit{
    const miss:PedestrianMeleeHit={hit:false,killed:false,reaction:null},a=actors[id];
    if(!a||a.category!=='person'||a.dormant||a.dead||a.hit||!['left','right','kick'].includes(strike)||![source.x,source.y,source.z,direction.x,direction.z].every(Number.isFinite))return miss;
    const dx=a.position.x-source.x,dz=a.position.z-source.z,distance=Math.hypot(dx,dz),facing=Math.hypot(direction.x,direction.z);
    if(distance>(strike==='kick'?2.8:2.35)||Math.abs(a.position.y-source.y)>1.4||facing<.0001||distance>.01&&(dx*direction.x+dz*direction.z)/(distance*facing)<.5||time-(a.lastMeleeAt??-Infinity)<.16)return miss;
    a.lastMeleeAt=time;a.healthPoints=Math.max(0,(a.healthPoints??100)-(strike==='kick'?32:20));meleeHits++;
    if(a.healthPoints===0)return {...killPedestrian(a,direction),reaction:null};
    a.flinchUntil=time+(strike==='kick'?.46:.32);a.speed=0;a.walkSpeed=0;a.nextSimulation=undefined;a.simulatedDt=0;
    if(counterattack&&a.id%3===0&&(a.retaliation||retaliating.size<4)&&(a.bulletHits??0)===0){
      stopPanic(a);a.recovering=false;a.retaliation={until:time+8,nextAttack:time+.55,struck:false};retaliating.add(a);
      trackMeleeReaction(a);return {hit:true,killed:false,reaction:'retaliate'};
    }
    stopRetaliation(a);panicPedestrian(a,source);trackMeleeReaction(a);return {hit:true,killed:false,reaction:'flee'};
  }
  function shootPedestrian(id:number,direction:T.Vector3):PedestrianShot{
    const a=actors[id];if(!a||a.category!=='person'||a.dormant||a.dead)return {hit:false,killed:false};
    meleeReactions.delete(a);a.bulletHits=(a.bulletHits??0)+1;a.healthPoints=Math.max(0,(a.healthPoints??100)-100/PEDESTRIAN_BULLET_HITS);
    if(a.healthPoints>0){
      stopRetaliation(a);
      a.flinchUntil=time+.35;
      // The world alarm supplies the exact shooter position first. A direct hit
      // outside its hearing radius still triggers flight, inferred from the ray.
      if(a.panic)a.panic.until=time+8+(a.id%7)*.4;
      else {panicSource.copy(direction).normalize().multiplyScalar(-5).add(a.position);panicPedestrian(a,panicSource);}
      return {hit:true,killed:false};
    }
    return killPedestrian(a,direction);
  }
  return {dialogueBubbles:pedestrianDialogue.bubbles,setNightFactor:vehicleLights.update,registerNightVehicle:vehicleLights.register,nightLightStats:vehicleLights.stats,disposeNightLights:vehicleLights.dispose,trafficLifecycle:()=>({capacity:trafficCapacity,poolRoads:trafficSpawns.size,retired:trafficRetired,spawned:trafficSpawned,events:trafficEvents.map(e=>({...e}))}),trafficDensity:()=>roadDensity.summary(),waterRayHit,wetPedestrian,shootPedestrian,meleeCandidates,hitPedestrianMelee,setPedestrianCounterattack(hooks:PedestrianCounterattack){counterattack=hooks;},alertGunshot,connectRoaming,setSignalTime(value:number){signalTime=value;},root,update,stats,viewpoint,clearBoat,illustrationWalkers,illustrationCapacity:atlasWalkers.length*3,setVehicleWorldClear(check:VehicleWorldClear){vehicleWorldClear=check;},setVehicleGround(sample:VehicleGround){vehicleGround=sample;},setMarineObstacle(get:()=>StreetBody){marineObstacle=get;},setPedestrianClear(check:typeof pedestrianClear){pedestrianClear=check;},setPedestrianGround(check:typeof pedestrianGround){pedestrianGround=check;},setPedestrianRecoveryClear(check:typeof recoveryClear){recoveryClear=check;},drivableVehicles:()=>traffic.filter(a=>!a.dormant&&inCentral(a.position.x,a.position.z)),canOccupyPlayer,roofAt,roofPlatform,nearestVehicle,takeVehicle,releaseVehicle,parkVehicle,storeTeslaRoadster,teslaRoadsterVehicle:()=>traffic.find(a=>a.kind==='teslaroadster'),clearVehicle,refineCentralSurfaces,setPaused(value:boolean){paused=value;return paused;},setExporting(value:boolean){exporting=value;update(0,cameraPosition);},setPerformanceSampling(enabled:boolean){detailedPerformance.enabled=enabled;diagnosticFrame=0;},debugNearbyWalkers:()=>localWalkerActors.map(a=>a.id),debugSnapshot(){return actors.map(a=>({id:a.id,kind:a.kind,homeRoad:a.homeRoad,dormant:!!a.dormant,generation:a.streamGeneration??0,wet:!!a.wetUntil&&a.wetUntil>time,routeLoop:a.route.data.loop,parkWander:!!a.parkWander,s:a.s,speed:a.speed,position:a.position.toArray(),yaw:a.yaw,body:actorBody(a),bulletHits:a.bulletHits??0,health:a.category==='person'?Math.ceil((a.healthPoints??100)/50):undefined,healthPoints:a.category==='person'?(a.healthPoints??100):undefined,retaliation:a.retaliation?{...a.retaliation}:null,flinching:(a.flinchUntil??0)>time,panic:a.panic?{...a.panic}:null,hit:a.hit?{...a.hit}:null,dead:a.dead?{...a.dead,visible:pedestrianCorpseVisible(a.dead)}:null,recovering:!!a.recovering,journeyLength:a.journey?.length,trafficReason:a.trafficReason,push:a.push?{...a.push}:null,parked:parked.has(a.id),waiting:a.networkWaiting,end:a.journey?.end.to.p}));}};
}
