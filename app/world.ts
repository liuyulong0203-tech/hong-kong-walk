import type {CharacterId} from './player-outfits';
import {createIndexedCrossings} from './indexed-crossings';
import {configureCentralTrafficDensity} from './central-traffic-density';
import {rebuildHendersonStreet} from './henderson-street';
import {CKC2,ckc2EntrySurface} from './ckc2-photo-model';
import {cutCourtMtrEntrance,courtMtrHeight,courtMtrClear,courtMtrBlocked,COURT_MTR_IDS} from './court-mtr-entrance';
import {createFlyoverClearance} from './flyover-clearance';
import {configureGardenRoadFlyover} from './garden-road-flyover';
import {configurePhotoCleanup} from './configure-photo-cleanup';
import {repairChaterRoadEdge} from './chater-road-edge';
import {cutObsoleteChaterSidewalk} from './chater-street-corner';
import {createDeliveryScooter} from './delivery-scooter';
import {overlapsWalker} from './walk-collision';
import {createStaticBodyClearCache} from './static-body-clear-cache';
import {createLoadReporter,type CityLoadProgress} from './loading-progress';
import {createCityToys} from './city-toys';
import {WEAPONS,type Weapon} from './equipment';
import {createArcadeState,collectArcadePickup,spendPistolRound,registerPedestrianShot,registerPoliceKilled,damagePlayer} from './arcade-state';
import {createMeleePlay} from './melee-play';
import {MELEE_DAMAGE} from './melee-combo';
import {createPolicePlay} from './police-play';
import {removeCkc2EntranceSpur} from './ckc2-spur-removal';
import {createPistolPlay} from './pistol-play';
import {createCityPickups,type CityPickupKind} from './city-pickups';
import {cityPickupSeeds} from './pickup-layout';
import type {UrbanAnalysisData} from './urban-analysis';
import {buildCentralMTREntrance,CENTRAL_MTR_IDS,CENTRAL_MTR,mtrEntranceHeight,mtrEntranceBlocked} from './central-mtr-entrance';
import {configureChaterBridges,murrayStreetHeight,murrayStreetClear} from './chater-murray';
import {cutCenotaphLandscape,inCenotaphLandscape} from './cenotaph-model';
import {createStatueSquareGarden,inStatueSquareGarden,cutStatueSquareGarden} from './statue-square-landscape';
import {buildCourtGatehouse,courtGatehouseBlocked} from './court-gatehouse';
import {createRingContainment} from './ring-containment';
import {createChaterGarden,inChaterGarden,cutChaterGarden,chaterWorld} from './chater-garden';
import {lippoColumnLevelBlocked} from './lippo-model';
import {createPoolReflection} from './pool-reflection';
import {createCityRoaming} from './city-roaming';
import {cutHSBCPlaza} from './ground-cutout';
import {hsbcSiteLocal,hsbcPlazaBlocked} from './hsbc-model';
import {buildStatueSquareFountain,buildCourtMtrEntrance,inSquarePoolTerrace,squareGround} from './statue-square-details';
import {civicGround,civicBlocked} from './civic-access';
import {createBuildingTransforms} from './building-transforms';
import {repairArbuthnotGrade} from './arbuthnot-grade';
import {createRenderedRoadSurface} from './road-surface';
import {createOpenLandDriving} from './drive-open-land';
import {chaterLocal} from './chater-garden';
import {inChaterPool} from './chater-water-layout';
import {applyChaterRoadMarkup,createChaterYellowBox} from './chater-road-markup';
import {buildChaterVentShaft,CHATER_SHAFT_IDS,CHATER_SHAFT_BASE,chaterShaftPhoto} from './chater-vent-shafts';
import {createJunctionAssets,type JunctionAssetsData} from './junction-assets';
import {createFreeFlightLook} from './free-flight-look';
import {createDrivingQuality} from './driving-quality';
import {createFrameLimiter} from './frame-limiter';
import {renderQualitySettings,adaptiveFrameSample} from './render-quality-settings';
import {DEFAULT_GAME_SETTINGS,normalizeGameSettings,type GameSettings} from './game-settings';
import {getLookSettings} from './settings-runtime';
import {freezeStaticTransforms} from './static-transforms';
import {loadHarbourGT} from './harbour-gt';
import {loadMcLarenLODs as loadMcLaren,loadPoliceHelicopter} from './tripo-vehicles';
import {createHelicopter} from './helicopter-system';
import {createYacht} from './yacht-system';
import {createMarineNavigation} from './marine-navigation';
import {centralBusIslandWalk} from './central-activity';
import type {VaultPoint,VaultTarget} from './player-vault';
import {bocSiteSurface,bocSiteYaw} from './boc-base';
import {createCityGlazing} from './city-glazing';
import {hendersonPodiumSurface} from './henderson-podium';
import {hendersonGroundAccess} from './henderson-ground-access';
import {buildHendersonLandscape} from './henderson-landscape';
import {configureFenwickFlyover} from './fenwick-flyover';
import {configureBocLippoFlyover} from './boc-lippo-flyover';
import {configureBocFrontRoad} from './boc-front-road';
import {createHendersonWaterSculpture} from './henderson-water-sculpture';
import {vehicleSurfaceContact} from './vehicle-surface-contact';
import {configureHendersonBridges,configureHendersonOppositeBridge,configureHendersonCivicLink} from './henderson-bridge-layout';
import {HENDERSON,hendersonPlan} from './henderson-model';
import {hendersonAccessSurface,HENDERSON_GARDEN_Y} from './henderson-access';
import {shot,streetFraming} from './harbour-film/route.js';
import {eyeHeights} from './harbour-film/clearance.js';
import {createWeather} from './weather';
import {createNightLighting} from './night-lighting';
import {createStreetLampLighting} from './street-lamp-lighting';
import * as T from 'three';
import {createStreetscape,type StreetscapeData} from './streetscape';
import {createCityLife,type ActivityData,type RouteData} from './city-life';
import {auditSceneRender} from './render-audit';
import {createSilverWedgeCar} from './silver-wedge-car';
import {createReferenceStreetModels,STATUE_SQUARE_MTR,statueSquareMtrHeight,statueSquareMtrClear,statueSquareMtrBlocked} from './central-retail-landmarks';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildIFC,defaults,validate} from './ifc-model';
import {buildBOC,bocDefaults,validateBOC} from './boc-model';
import {buildingsMesh,makeTerrain,makeRoads,landmarkModel,terrainHeight,type Building,type Manifest,type Environment,type RoadSurfaces,type TerrainSurface} from './city-model';
import {createWaterPlay,type WaterHit} from './water-play';
import {createThirdPerson} from './third-person';
import {createCentralDetail,type CentralDetailData} from './central-detail';
import {repairQueenswayGroundGrade,makeSurveyStreetEdgesFlush} from './queensway-ground-grade';
import {refineCentralRoadMaterials} from './central-road-materials';
import {createWalkMap} from './walk-map';
import {loadTeslaRoadsterLODs} from './tesla-roadster';
import {findVehicleSummonSpot} from './vehicle-summon';
import {createRoadsterWorldSupport} from './roadster-world-support';
import {createRoadsterJetEffects} from './roadster-jet-effects';
import {createVehicleSkidMarks} from './vehicle-skid-marks';
import {configureHendersonCivicClearance} from './henderson-civic-clearance';
import {createVehicleDriving,VEHICLE_NAMES} from './vehicle-driving';
import {createCityNavigation,inPlayArea} from './city-navigation';
import type {createFilmDistrict} from './film-district';
import {createArchitectureMode} from './architecture-mode';
export type Mode='fly'|'walk';
export type Presentation={quality:'auto'|'high'|'balanced';time:'day'|'dusk'|'night';motion:boolean};
export async function createWorld(host:HTMLDivElement,status:(s:string)=>void,onProgress?:(progress:CityLoadProgress)=>void){
const report=createLoadReporter(onProgress);report(0,'正在读取城市索引与道路数据');let metadataDone=0;
const inside=createRingContainment();
const [manifest,environment,roadSurfaces,activityData,boatPaths,streetscapeData,centralData,junctionData,urbanAnalysis]=await Promise.all(['/city/manifest.json','/city/environment.json','/city/road-surfaces.json','/city/activity-paths.json','/city/boat-paths.json','/city/streetscape.json','/city/central-detail.json','/city/junctions.json','/city/urban-analysis.json'].map(async url=>{const r=await fetch(url,{cache:'no-store'});if(!r.ok)throw Error('城市数据暂时不可用');const value=await r.json();report(2+6*(++metadataDone)/9,'正在读取城市索引与道路数据 · '+metadataDone+'/9');return value;})) as [Manifest,Environment,RoadSurfaces,ActivityData,RouteData[],StreetscapeData,CentralDetailData,JunctionAssetsData,UrbanAnalysisData];
report(8,'正在建立公园、水系与步行设施');await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
const surfaceTotal=3+streetscapeData.grassFiles.length+2+roadSurfaces.layers.length;let surfaceDone=0;const surfaceLoaded=(detail:string)=>report(10+14*(++surfaceDone)/surfaceTotal,detail);
configureChaterBridges(centralData,(x,z)=>terrainHeight(environment,x,z));
configureHendersonBridges(centralData,activityData);
configureHendersonOppositeBridge(centralData,activityData);
configureHendersonCivicLink(centralData,activityData);
configurePhotoCleanup(centralData,activityData);
// Move the two Chater stop references onto the connected curved pavement.
for(const stop of streetscapeData.stops)if(Math.hypot(stop[0]-138,stop[2]-585)<10){const first=stop[0]>138,[x,z]=chaterWorld(first?-54:-59,first?61.95:57.4);stop[0]=x;stop[1]=terrainHeight(environment,x,z)+.12;stop[2]=z;stop[3]=first?-.64:-.99;}
const hsbcGroundFrame={...manifest.landmarks.find(b=>b.kind==='hsbc')!,rect:manifest.landmarks.find(b=>b.kind==='hsbc')!.rect!};
const lippoGroundFrames=new Map(manifest.landmarks.filter(b=>b.kind==='lippo-low'||b.kind==='lippo-high').map(b=>[b.kind!,{x:b.x,z:b.z,base:b.b}]));
activityData.walks.push(...centralData.walks||[],centralBusIslandWalk((x,z)=>terrainHeight(environment,x,z)));
async function floats(file:string){const r=await fetch('/city/'+file,{cache:'no-store'});if(!r.ok)throw Error('地形或道路加载失败');const data=new Float32Array(await r.arrayBuffer());surfaceLoaded('正在加载地形、海岸、道路与绿化 · '+(surfaceDone+1)+'/'+surfaceTotal);return data;}
const chater=createChaterGarden((x,z)=>terrainHeight(environment,x,z));const statueSquare=createStatueSquareGarden((x,z)=>terrainHeight(environment,x,z));activityData.walks.push(...chater.walks,...statueSquare.walks);
const textures=await Promise.all(['paving','grass','asphalt'].map(async name=>{const t=await new T.TextureLoader().loadAsync('/city/materials/'+name+'.png');t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;surfaceLoaded('正在加载铺地、草地与路面材质');return t;}));const grass=(await Promise.all(streetscapeData.grassFiles.map(floats))).map(p=>cutCourtMtrEntrance(cutCenotaphLandscape(cutStatueSquareGarden(cutChaterGarden(p)))));
const [p,edge]=await Promise.all([floats('terrain-surface.bin'),floats('terrain-coast.bin')]);const terrainSurface:TerrainSurface={p:cutCourtMtrEntrance(cutCenotaphLandscape(cutStatueSquareGarden(cutChaterGarden(cutHSBCPlaza(p,hsbcGroundFrame).positions)))),edge};await Promise.all(roadSurfaces.layers.map(async layer=>{const positions=await floats(layer.file);layer.p=['sidewalk','curb'].includes(layer.name)?cutCourtMtrEntrance(cutObsoleteChaterSidewalk(cutChaterGarden(positions))):positions;}));const queenswayGrade=repairQueenswayGroundGrade(environment,roadSurfaces.layers,terrainSurface,grass,activityData,streetscapeData,junctionData,centralData);const flushStreetEdges=makeSurveyStreetEdgesFlush(environment,roadSurfaces.layers);const roadGrade=repairArbuthnotGrade(environment,roadSurfaces.layers,terrainSurface);
repairChaterRoadEdge(roadSurfaces.layers,(x,z)=>terrainHeight(environment,x,z));
const hendersonStreet=rebuildHendersonStreet(HENDERSON,roadSurfaces.layers,grass,terrainSurface,(x,z)=>terrainHeight(environment,x,z));
configureGardenRoadFlyover(centralData,environment,activityData,roadSurfaces.layers);
configureBocLippoFlyover(centralData,environment,activityData);
configureFenwickFlyover(centralData,environment,roadSurfaces.layers);
configureHendersonCivicClearance(centralData,activityData);
configureBocFrontRoad(centralData,environment,activityData,roadSurfaces.layers,grass,terrainSurface,(x,z)=>terrainHeight(environment,x,z),streetscapeData);
removeCkc2EntranceSpur(environment,activityData,roadSurfaces.layers,junctionData);
const flyoverClearance=createFlyoverClearance(centralData.bridges);
const approachAsphalt:number[]=[];
for(const layer of roadSurfaces.layers)if(layer.p&&(layer.name==='sidewalk'||layer.name==='curb')){
 layer.p=flyoverClearance.cut(layer.p,layer.name==='sidewalk'?approachAsphalt:undefined);
}
const asphaltLayer=roadSurfaces.layers.find(l=>l.name==='asphalt');
if(asphaltLayer&&approachAsphalt.length)roadSurfaces.layers.push({...asphaltLayer,p:new Float32Array(approachAsphalt)});
flyoverClearance.clearTrees(streetscapeData);
const correctedGround=(x:number,z:number,y:number)=>roadGrade.ground?.(x,z,y)??y;
for(const route of [...activityData.roads,...activityData.walks])for(const point of route.p)point[1]=correctedGround(point[0],point[2],point[1]);
configureCentralTrafficDensity(activityData,environment);
// Reverse-Z keeps distant-city precision while allowing early depth rejection.
// Writing logarithmic fragment depth prevented early-Z on the tested Intel GPU.
const canvas=document.createElement('canvas'),context=canvas.getContext('webgl2',{antialias:true,alpha:false});
if(!context)throw Error('浏览器无法创建 WebGL 2，请启用硬件加速后重试');
const reverseDepth=Boolean(context.getExtension('EXT_clip_control'));
const renderer=new T.WebGLRenderer({canvas,context,antialias:true,reversedDepthBuffer:reverseDepth,logarithmicDepthBuffer:!reverseDepth});renderer.info.autoReset=false;let quality=createDrivingQuality(devicePixelRatio);renderer.setPixelRatio(quality.ratio);renderer.setClearColor(0xb9d4e0);renderer.toneMapping=T.ACESFilmicToneMapping;host.appendChild(renderer.domElement);const scene=new T.Scene();scene.userData.landmarks=manifest.landmarks;scene.fog=new T.Fog(0xb9d4e0,4800,16000);const camera=new T.PerspectiveCamera(48,1,.3,22000);const controls=new OrbitControls(camera,renderer.domElement);controls.enabled=false;controls.enableRotate=false;controls.enableDamping=false;controls.maxDistance=11000;controls.minDistance=15;controls.maxPolarAngle=Math.PI*.49;scene.add(new T.HemisphereLight(0xffffff,0x547b79,2));const sun=new T.DirectionalLight(0xffedcf,3);sun.position.set(-800,1400,-700);scene.add(sun,sun.target);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-115,right:115,top:115,bottom:-115,near:100,far:950});sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=renderer.capabilities.reversedDepthBuffer?.00015:-.00015;sun.shadow.normalBias=.12;sun.shadow.autoUpdate=false;let shadowX=Infinity,shadowZ=Infinity;const city=new T.Group();city.name='Central_5000m_reference_reconstruction';scene.add(city);city.add(makeTerrain(environment,terrainSurface,textures[1]),makeRoads(environment,roadSurfaces,{paving:textures[0],asphalt:textures[2]}));
report(24,'正在加载汽车、游艇与直升机模型');let vehicleDone=0;async function vehicleLoaded<A>(asset:Promise<A>){const model=await asset;report(24+10*(++vehicleDone)/4,'正在加载交通工具 · '+vehicleDone+'/4');return model;}const [harbourGT,mclaren,policeHelicopter,teslaRoadster]=await Promise.all([vehicleLoaded(loadHarbourGT()),vehicleLoaded(loadMcLaren()),vehicleLoaded(loadPoliceHelicopter()),vehicleLoaded(loadTeslaRoadsterLODs())]);
report(34,'正在生成街景、天桥与地标建筑');await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
const studio=new RoomEnvironment(),pmrem=new T.PMREMGenerator(renderer),reflection=pmrem.fromScene(studio,.04);studio.dispose();pmrem.dispose();const referenceStreetModels=createReferenceStreetModels(reflection.texture);const glazing=createCityGlazing(renderer,scene,city);const life=createCityLife(activityData,boatPaths,reflection.texture,streetscapeData.stops.map(p=>p.slice(0,4).map(Number)),harbourGT,mclaren,createSilverWedgeCar(),teslaRoadster);city.add(life.root,chater.root,statueSquare.root);chater.root.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial&&/Chater_(water|glass|stainless)/.test(o.material.name))o.material.envMap=reflection.texture;});streetscapeData.trees=streetscapeData.trees.filter(p=>!inChaterGarden(p[0],p[2],1)&&!inStatueSquareGarden(p[0],p[2],1)&&!inCenotaphLandscape(p[0],p[2],.1)&&!(p[0]>108&&p[0]<144&&p[2]>575&&p[2]<604)&&!inSquarePoolTerrace(p[0],p[2],2)&&Math.hypot(p[0]-237.6,p[2]-600.8)>7).filter(p=>{const q=hsbcSiteLocal(hsbcGroundFrame,p[0],p[2]);return Math.abs(q.x)>35.6||q.z< -62||q.z>32;});streetscapeData.shrubs=streetscapeData.shrubs.filter(p=>!inChaterGarden(p[0],p[2])&&!inStatueSquareGarden(p[0],p[2])&&!inCenotaphLandscape(p[0],p[2])&&!inSquarePoolTerrace(p[0],p[2]));const streetscape=createStreetscape(streetscapeData,grass,textures[1],textures[2]);city.add(streetscape.root);const detail=createCentralDetail(centralData,environment,streetscapeData,activityData,reflection.texture,{roadLayers:roadSurfaces.layers,junctions:junctionData,flyoverClearance});city.add(detail.root);refineCentralRoadMaterials(city);detail.ingest(manifest.landmarks);
const scooter=createDeliveryScooter();city.add(scooter.root);life.registerNightVehicle(scooter.root);
const marine=createMarineNavigation(environment,manifest.radius),yacht=createYacht(reflection.texture,terrainHeight(environment,121.6,-165.5)+.07);city.add(yacht.root);const helicopter=createHelicopter(reflection.texture,terrainHeight(environment,86,-164)+.08,policeHelicopter);city.add(helicopter.root);const sea=city.getObjectByName('Victoria_Harbour') as T.Mesh<T.PlaneGeometry,T.MeshStandardMaterial>;sea.material.normalMap=yacht.seaNormal;sea.material.normalScale.set(.3,.3);sea.material.envMap=null;sea.material.roughness=.45;sea.material.envMapIntensity=0;sea.material.metalness=0;sea.material.needsUpdate=true;life.setMarineObstacle(()=>({x:yacht.vehicle.position.x,y:-1,z:yacht.vehicle.position.z,yaw:yacht.vehicle.yaw,width:6.4,length:22.5,height:5}));
let poolReflection:ReturnType<typeof createPoolReflection>|undefined,chaterReflection:ReturnType<typeof createPoolReflection>|undefined;
let nightLighting:ReturnType<typeof createNightLighting>|undefined;
let streetLampLighting:ReturnType<typeof createStreetLampLighting>|undefined;
const weather=createWeather(scene,renderer,camera,sun,host);weather.setEnabled(false);
function release(o:T.Object3D,materials=true){const mats=new Set<T.Material>();o.traverse(v=>{if(v instanceof T.Mesh){v.geometry.dispose();if(materials)for(const m of Array.isArray(v.material)?v.material:[v.material])mats.add(m);}});mats.forEach(m=>m.dispose());}
function collapse(root:T.Object3D){root.updateMatrixWorld(true);const bins=new Map<T.Material,T.BufferGeometry[]>();root.traverse(v=>{if(v instanceof T.Mesh&&!Array.isArray(v.material)){const g=v.geometry.clone().applyMatrix4(v.matrixWorld);if(g.index)g.setIndex(null); // convert separately below when required
const flat=v.geometry.index?v.geometry.toNonIndexed().applyMatrix4(v.matrixWorld):v.geometry.clone().applyMatrix4(v.matrixWorld);g.dispose();if(!flat.getAttribute('uv'))flat.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(flat.getAttribute('position').count*2),2));const list=bins.get(v.material)||[];list.push(flat);bins.set(v.material,list);}});const group=new T.Group();for(const [m,list] of bins){const g=mergeGeometries(list,false);list.forEach(g=>g.dispose());if(g){const mesh=new T.Mesh(g,m);mesh.name=m.name;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);}}release(root,false);return group;}
const materials=[detail.facadeMaterial];
let bocParams={...bocDefaults},boc:T.Group,hsbc:T.Group,hkcec:T.Group,ckc:T.Group,plaza:T.Group,wheel:T.Group;let params={...defaults},ifc:T.Group,mode:Mode='fly',disposed=false,warmingShaders=false,frame=0,last=performance.now(),yaw=0,pitch=0;const keys=new Set<string>(),records:Building[]=[...manifest.landmarks];let loaded=0;let districts:ReturnType<typeof createFilmDistrict>|undefined,activityPaused=false,districtRequest=0;
const cells=new Map<string,Building[]>();
function indexBuilding(b:Building){
 const pts=b.r.flat(2),xs=pts.map(p=>p[0]),zs=pts.map(p=>p[1]);
 // Fine cells avoid testing an entire block for every tyre/pedestrian sample.
 // Special landmarks retain their previous broad phase: their columns and
 // public passages can extend beyond the cadastral footprint.
 const unit=b.kind?100:25,factor=b.kind?4:1;
 const x0=Math.floor(Math.min(...xs)/unit)*factor,x1=Math.floor(Math.max(...xs)/unit)*factor+factor-1,z0=Math.floor(Math.min(...zs)/unit)*factor,z1=Math.floor(Math.max(...zs)/unit)*factor+factor-1;
 for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){const key=x+'_'+z,list=cells.get(key)||[];list.push(b);cells.set(key,list);}
}
const filmPierIds=new Set([95683,98226,225842,70842,122298,213352,285475,293966]);
const {cityFilmDetails}=await import('./harbour-film/scene.js');
const filmDetails=cityFilmDetails();
let landmarkDone=0;
for(const b of manifest.landmarks){report(34+8*(landmarkDone++)/manifest.landmarks.length,'正在生成地标建筑 · '+(b.n||b.en));await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));indexBuilding(b);const original=landmarkModel(b);const g=collapse(original);g.name=b.en;g.userData.cityBuilding=true;g.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=b.id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(b.id),1));}});if(['old-boc','fareast','bankamerica','hutchison','hongkongclub','henderson','fairmont','admiralty-one','admiralty-two','united','pacific-one','conrad','admiralty-base','united-base','pacific-base','conrad-base'].includes(b.kind||'')||b.kind?.startsWith('lippo-'))g.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)o.material.envMap=reflection.texture;});filmDetails.landmark(b,original,g);city.add(g);if(b.kind==='ifc')ifc=g;if(b.kind==='boc'||b.kind==='hsbc'||b.kind==='hkcec'||b.kind==='ckc'||b.kind==='plaza'||b.kind==='wheel'){if(b.kind==='boc')boc=g;else if(b.kind==='hsbc')hsbc=g;else if(b.kind==='ckc')ckc=g;else if(b.kind==='plaza')plaza=g;else if(b.kind==='wheel')wheel=g;else hkcec=g;g.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)o.material.envMap=reflection.texture;});}}
city.add(buildStatueSquareFountain(3.9,reflection.texture),buildCourtMtrEntrance(reflection.texture));
let invalidateRoutes=()=>{},invalidateTrafficGeometry=()=>{};
const buildingLayout=createBuildingTransforms(city,records,change=>{invalidateTrafficGeometry();invalidateRoutes();detail.refreshBuildingBounds(change.meshes);if(change.committed){cells.clear();records.forEach(indexBuilding);glazing.invalidate();const destination=navigation.destinations.find(d=>d.id===(change.record.kind||String(change.id)));if(destination){destination.x=change.record.x;destination.z=change.record.z;navigation.invalidate();}}});
const renderedRoad=createRenderedRoadSurface(roadSurfaces.layers);
const renderedGrass=createRenderedRoadSurface(grass.map(p=>({name:'grass',p})),25,['grass']);
applyChaterRoadMarkup(junctionData,renderedRoad.height);city.add(createChaterYellowBox(renderedRoad.height));
const surveyedPavement=createRenderedRoadSurface([...roadSurfaces.layers,{name:'sidewalk',p:chater.pavementPositions}],25,['sidewalk','curb']);
// Commercial forecourts finish after the streamed building tiles. Query the
// live sampler so pedestrians and tyres stand on the same new paving mesh.
const renderedPavement={height(x:number,z:number,y:number){
 const a=surveyedPavement.height(x,z,y),b=detail.commercialPaving.height(x,z,y);
 return b===undefined?a:a===undefined?b:Math.abs(b-y)<Math.abs(a-y)?b:a;
}};
const ckc2Entry=ckc2EntrySurface();
const hendersonAccess=hendersonAccessSurface(HENDERSON),hendersonPodium=hendersonPodiumSurface(HENDERSON,hendersonPlan().getSpacedPoints(180));
const hendersonGround=hendersonGroundAccess(HENDERSON,hendersonPlan(),(x,z)=>{const p=buildingLayout.forward('henderson',x,z),terrain=terrainHeight(environment,p.x,p.z);return Math.max(terrain,renderedPavement.height(p.x,p.z,terrain)??terrain,renderedRoad.height(p.x,p.z,terrain)??terrain,renderedGrass.height(p.x,p.z,terrain)??terrain)+.025;},hendersonStreet.surface);
const hendersonLandscape=collapse(buildHendersonLandscape(hendersonGround.landscape)),hendersonRecord=manifest.landmarks.find(b=>b.kind==='henderson')!;hendersonLandscape.name='Henderson_raised_ground_landscape';hendersonLandscape.userData.cityBuilding=true;hendersonLandscape.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=hendersonRecord.id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(hendersonRecord.id),1));if(o.material instanceof T.MeshStandardMaterial)o.material.envMap=reflection.texture;}});city.add(hendersonLandscape);
const hendersonWaterSculpture=createHendersonWaterSculpture(HENDERSON,reflection.texture);hendersonWaterSculpture.root.userData.cityBuilding=true;hendersonWaterSculpture.root.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=hendersonRecord.id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(hendersonRecord.id),1));}});city.add(hendersonWaterSculpture.root);
const bocRecord=manifest.landmarks.find(b=>b.kind==='boc')!,bocRect=bocRecord.rect!;let bocSite=bocSiteSurface({x:bocRecord.x,z:bocRecord.z,base:bocRecord.b,yaw:bocSiteYaw(bocRect)});
function layoutVault(kind:string,v:VaultTarget,inverse=false):VaultTarget{const point=inverse?buildingLayout.inverse:buildingLayout.forward,a=point(kind,v.x,v.z),b=point(kind,v.x+v.dx,v.z+v.dz);return {...v,x:a.x,z:a.z,dx:b.x-a.x,dz:b.z-a.z};}
function playerGround(x:number,z:number,referenceY?:number){
 const pad=helicopter.padHeight(x,z);if(pad!==undefined&&!districts?.activeId)return pad;
 const dock=yacht.dockHeight(x,z);if(dock!==undefined&&!districts?.activeId)return dock;
 if(districts?.activeId&&districts.activeId!=='panorama')return districtGround(x,z);
 const current=referenceY??player?.position.y??terrainHeight(environment,x,z),h=buildingLayout.inverse('henderson',x,z),b=buildingLayout.inverse('boc',x,z),c=buildingLayout.inverse('court',x,z),n=buildingLayout.inverse('cenotaph',x,z);
 const ck=buildingLayout.inverse('hutchison',x,z),ckFloor=ckc2Entry.height(ck.x,ck.z,current);if(ckFloor!==undefined)return ckFloor;
 if(inCenotaphLandscape(n.x,n.z)&&current<12)return civicGround(n.x,n.z,current,'cenotaph')??4.04;
 const referenceMetroFloor=statueSquareMtrHeight(x,z,current);if(referenceMetroFloor!==undefined)return referenceMetroFloor;
 const courtMetroFloor=courtMtrHeight(x,z,current);if(courtMetroFloor!==undefined)return courtMetroFloor;
 const metroFloor=mtrEntranceHeight(x,z,current);if(metroFloor!==undefined)return metroFloor;
 const stairFloor=murrayStreetHeight(x,z,current);if(stairFloor!==undefined)return stairFloor;
 const parkFloor=chater.height(x,z,current)??statueSquare.height(x,z);if(parkFloor!==undefined&&current<16)return current>8?Math.max(parkFloor,detail.ground(x,z,current)):parkFloor;
 const hp=buildingLayout.inverse('hsbc',x,z),hl=hsbcSiteLocal(hsbcGroundFrame,hp.x,hp.z);if(Math.abs(hl.x)<35.6&&Math.abs(hl.z)<32&&current>hsbcGroundFrame.b-1&&current<hsbcGroundFrame.b+6.2)return hsbcGroundFrame.b;
 const lowFloor=hendersonGround.height(h.x,h.z,current),access=hendersonAccess.height(h.x,h.z,current);
 const interior=hendersonPodium.height(h.x,h.z,current);
 if(lowFloor!==undefined)return Math.max(lowFloor,access??-Infinity,interior??-Infinity);
 if(interior!==undefined)return Math.max(interior,access??-Infinity);
 return Math.max(squareGround(x,z),correctedGround(x,z,detail.ground(x,z,current)),access??-Infinity,bocSite.height(b.x,b.z,current)??-Infinity,civicGround(c.x,c.z,current,'court')??-Infinity,civicGround(n.x,n.z,current,'cenotaph')??-Infinity);
}
function playerClear(x:number,z:number,y:number,vault?:VaultTarget){
 if(courtGatehouseBlocked(x,z,y))return false;
 if(!districts?.activeId&&helicopter.padHeight(x,z)!==undefined)return true;
 if(!districts?.activeId&&yacht.dockHeight(x,z)!==undefined)return true;
 if(districts?.activeId&&districts.activeId!=='panorama')return districts.canWalk(x,z);
 if(!streetscape.canWalk(x,z,y)||!detail.vehicleHeadroomClear(x,z,y-.85,1.75))return false;
 const ck=buildingLayout.inverse('hutchison',x,z);if(!ckc2Entry.forecourtClear(ck.x,ck.z,y-.85))return false;if(y>CKC2.base-.15&&y<CKC2.base+8.85&&ckc2Entry.contains(ck.x,ck.z))return ckc2Entry.canWalk(ck.x,ck.z,y-.85);
 const referenceMetroClear=statueSquareMtrClear(x,z,y);if(referenceMetroClear!==undefined)return referenceMetroClear;
 const courtMetroClear=courtMtrClear(x,z,y);if(courtMetroClear!==undefined)return courtMetroClear;
 const stairClear=murrayStreetClear(x,z,y);if(stairClear!==undefined)return stairClear;
 if(inChaterGarden(x,z)&&y<16)return chater.canWalk(x,z,y)&&(y<11||detail.canWalk(x,z,y,vault));
 if(inStatueSquareGarden(x,z)&&y<12)return statueSquare.canWalk(x,z);
 if(inSquarePoolTerrace(x,z)&&y>4.2)return true;
 const h=buildingLayout.inverse('henderson',x,z),b=buildingLayout.inverse('boc',x,z),hv=vault?layoutVault('henderson',vault,true):undefined;
 const lowClear=hendersonGround.clear(h.x,h.z,y);
 if(lowClear!==undefined)return lowClear&&hendersonAccess.canWalk(h.x,h.z,y,hv);
 const interior=hendersonPodium.height(h.x,h.z,y-.85);
 if(interior!==undefined&&y>interior-.1&&y<interior+2.4)return hendersonPodium.canWalk(h.x,h.z,y)&&hendersonAccess.canWalk(h.x,h.z,y,hv);
 const access=hendersonAccess.height(h.x,h.z,y-.85),onAccess=access!==undefined&&access>HENDERSON.base+HENDERSON_GARDEN_Y+.3&&y>access&&y<access+2.2;
 return Math.hypot(x,z)<manifest.radius&&environment.land.some(p=>inside(x,z,p[0])&&!p.slice(1).some(r=>inside(x,z,r)))&&!blocked(x,z,y)&&bocSite.canWalk(b.x,b.z,y)&&hendersonAccess.canWalk(h.x,h.z,y,hv)&&(onAccess||detail.canWalk(x,z,y,vault));
}
let police:ReturnType<typeof createPolicePlay>;
function dynamicClear(x:number,y:number,z:number){if(police&&!police.canOccupyPlayer(x,y,z))return false;if(scooter.root.visible&&!driving.active&&overlapsWalker({x:scooter.vehicle.position.x,y:scooter.vehicle.position.y,z:scooter.vehicle.position.z,yaw:scooter.vehicle.yaw,width:.72,length:2.05,height:1.4},{x,y,z},.04))return false;return districts?.activeId&&districts.activeId!=='panorama'?districts.canOccupyPlayer(x,y,z):life.canOccupyPlayer(x,y,z);}
function playerVault(p:VaultPoint,dx:number,dz:number){
 if(districts?.activeId&&districts.activeId!=='panorama')return;
 const a=buildingLayout.inverse('henderson',p.x,p.z),b=buildingLayout.inverse('henderson',p.x+dx,p.z+dz),v=hendersonAccess.vaultTarget({...p,x:a.x,z:a.z},b.x-a.x,b.z-a.z);
 return [detail.vaultTarget(p,dx,dz),v?layoutVault('henderson',v):undefined].filter((v):v is VaultTarget=>Boolean(v)).sort((a,b)=>a.distance-b.distance)[0];
}
const player=createThirdPerson(camera,renderer.domElement,keys,playerGround,playerClear,dynamicClear,playerVault,{at:(x,z,y)=>life.roofAt(x,z,y),get:id=>life.roofPlatform(id)});city.add(player.root);
// Nearby road segments provide a continuous road surface, with elevated alignments kept separate.
type DriveSegment={a:number[];b:number[];width:number;dx:number;dz:number;lengthSq:number;direction:T.Vector3};const driveCells=new Map<string,DriveSegment[]>();for(const r of environment.roads)for(let i=1;i<r.p.length;i++){const a=r.p[i-1],b=r.p[i],dx=b[0]-a[0],dz=b[2]-a[2],item={a,b,width:r.width||12,dx,dz,lengthSq:dx*dx+dz*dz||1,direction:new T.Vector3(dx,0,dz).normalize()};for(let x=Math.floor(Math.min(a[0],b[0])/50);x<=Math.floor(Math.max(a[0],b[0])/50);x++)for(let z=Math.floor(Math.min(a[2],b[2])/50);z<=Math.floor(Math.max(a[2],b[2])/50);z++){const k=x+'_'+z,list=driveCells.get(k)||[];list.push(item);driveCells.set(k,list);}}
// A segment may occupy several cells. Cache each neighbourhood once, preserving lookup order.
const driveNeighbourhoods=new Map<string,DriveSegment[]>();
function nearbyDriveSegments(x:number,z:number){const cx=Math.floor(x/50),cz=Math.floor(z/50),key=cx+'_'+cz;let rows=driveNeighbourhoods.get(key);if(!rows){const unique=new Set<DriveSegment>();for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const r of driveCells.get((cx+i)+'_'+(cz+j))||[])unique.add(r);rows=[...unique];driveNeighbourhoods.set(key,rows);}return rows;}
function driveSurface(x:number,z:number,previousY:number){const roadY=renderedRoad.height(x,z,previousY),flyover=detail.drivableHeight(x,z,previousY);if(flyover!==undefined&&(roadY===undefined||flyover>=roadY-.08))return flyover;if(roadY!==undefined&&Math.abs(roadY-previousY)<2)return roadY+.025;return null;}
const renderedOpenLand=createRenderedRoadSurface([{name:'land',p:terrainSurface.p}],25,['land']);
const controlledSurface=createOpenLandDriving({road:driveSurface,paved:renderedPavement.height,grass:renderedGrass.height,terrain:renderedOpenLand.height,
 land:(x,z)=>Math.hypot(x,z)<manifest.radius&&environment.land.some(p=>inside(x,z,p[0])&&!p.slice(1).some(r=>inside(x,z,r))),
 dry:(x,z,y)=>{if(inChaterGarden(x,z)&&y<10){const q=chaterLocal(x,z);if(inChaterPool(q.u,q.v))return false;}return !inStatueSquareGarden(x,z)||y>10||statueSquare.canWalk(x,z);},
 site:(x,z,y)=>{const park=chater.height(x,z,Math.min(y,terrainHeight(environment,x,z)+1))??statueSquare.height(x,z);if(park!==undefined)return park;const h=buildingLayout.inverse('henderson',x,z),court=hendersonGround.height(h.x,h.z,y);if(court!==undefined)return court;const b=buildingLayout.inverse('boc',x,z),boc=bocSite.height(b.x,b.z,y);if(boc!==undefined)return boc;const ck=buildingLayout.inverse('hutchison',x,z),entrance=ckc2Entry.height(ck.x,ck.z,y);if(entrance!==undefined)return entrance;const hp=buildingLayout.inverse('hsbc',x,z),q=hsbcSiteLocal(hsbcGroundFrame,hp.x,hp.z);if(Math.abs(q.x)<35.6&&Math.abs(q.z)<32&&y>hsbcGroundFrame.b-1&&y<hsbcGroundFrame.b+6.2)return hsbcGroundFrame.b;return undefined;}
});
function controlledVehicleClear(x:number,z:number,y:number){if(inChaterGarden(x,z)&&y<16)return streetscape.canWalk(x,z,y)&&chater.canDrive(x,z,y)&&detail.canWalk(x,z,y);return playerClear(x,z,y);}
function roadFootprint(x:number,z:number,y:number,yaw:number,width:number,length:number){return trafficWorldClear({x,y,z,yaw,width:width+.5,length:length+.5,height:length>7?4.8:1.9});}
const junctions=createJunctionAssets(junctionData,(x,z,y)=>renderedRoad.height(x,z,y)??y,(x,z,y)=>{const road=renderedRoad.height(x,z,y);return road!==undefined&&Math.abs(road-y)<4;});streetscape.root.add(junctions.root);
function flightFloor(x:number,z:number){return helicopter.padHeight(x,z)??Math.max(.3,terrainHeight(environment,x,z)+.12);}
function flightClear(x:number,y:number,z:number,yaw:number){if(Math.hypot(x,z)>manifest.radius-30||y>650)return false;for(const [along,side,h]of [[0,0,.4],[2.8,0,1.4],[-7.5,0,2.4],[0,1.3,1.5],[0,-1.3,1.5],[0,6.4,3.4],[0,-6.4,3.4],[6.4,0,3.4],[-6.4,0,3.4]]){const xx=x+Math.sin(yaw)*along+Math.cos(yaw)*side,zz=z+Math.cos(yaw)*along-Math.sin(yaw)*side;if(y+h<flightFloor(xx,zz)||blocked(xx,zz,y+h))return false;}return true;}
const roadsterSupport=createRoadsterWorldSupport({
 surfaces:[renderedRoad.height,renderedPavement.height,renderedGrass.height,renderedOpenLand.height,detail.drivableHeight,controlledSurface.height],drivable:controlledSurface.height,
 inBounds:(x,z)=>inPlayArea(x,z),
 pointClear:(x,z,y)=>!blocked(x,z,y)&&streetscape.canWalk(x,z,y)&&detail.canWalk(x,z,y)&&controlledVehicleClear(x,z,y),
 headroom:detail.allBridgeHeadroomClear,
 dynamicClear:(v,x,y,z,heading)=>(!police||police.canOccupyVehicle(x,y,z,v.width,v.length,heading))&&life.clearVehicle(v,x,y,z,heading),
});
const roadsterJets=createRoadsterJetEffects(),skidMarks=createVehicleSkidMarks(controlledSurface.height);roadsterJets.root.userData.nightLighting=false;city.add(roadsterJets.root,skidMarks.root);
function clearVehicleEffects(){roadsterJets.update(0,null,false);skidMarks.clear();}
const driving=createVehicleDriving(camera,renderer.domElement,keys,controlledSurface.height,(v,x,y,z,heading)=>{if(v.kind==='helicopter')return flightClear(x,y,z,heading);if(v.kind==='yacht'){if(!marine.hullClear(x,z,heading)||!yacht.clearDock(x,z,heading)||!life.clearBoat(x,z,heading))return false;for(const along of [-10,-5,0,5,10])for(const side of [-2.8,0,2.8]){const xx=x+Math.sin(heading)*along+Math.cos(heading)*side,zz=z+Math.cos(heading)*along-Math.sin(heading)*side;if(blocked(xx,zz,1)||blocked(xx,zz,3.5))return false;}return true;}if(!vehicleSurfaceContact(x,z,y,heading,v.width,v.length,controlledSurface.height,(xx,zz,h)=>detail.vehicleHeadroomClear(xx,zz,h,v.kind==='bus'?4.3:v.kind==='scooter'?1.9:2.2)&&controlledVehicleClear(xx,zz,h+.8)))return false;if(v.kind==='scooter'){if(police&&!police.canOccupyVehicle(x,y,z,v.width,v.length,heading))return false;for(const along of [-.7,0,.7])if(!life.canOccupyPlayer(x+Math.sin(heading)*along,y,z+Math.cos(heading)*along))return false;return true;}return (!police||police.canOccupyVehicle(x,y,z,v.width,v.length,heading))&&life.clearVehicle(v,x,y,z,heading,true);},flightFloor,controlledSurface.speedFactor,roadsterSupport,detail.flyoverSlide);
life.setVehicleGround(driveSurface);
function trafficWorldClear(body:import('./walk-collision').StreetBody){
 return vehicleSurfaceContact(body.x,body.z,body.y,body.yaw,body.width,body.length,driveSurface,(x,z,h)=>detail.vehicleHeadroomClear(x,z,h,body.height)&&playerClear(x,z,h+.8));
}
// Only AI static support/obstacle queries use this cache. Driving's surface
// checks and the player/actor collision solvers above continue to run live.
const trafficStaticClear=createStaticBodyClearCache(trafficWorldClear,2048);
invalidateTrafficGeometry=trafficStaticClear.invalidate;
life.setVehicleWorldClear(trafficStaticClear.check);
const architecture=createArchitectureMode(scene,city,renderer,records,[life.root,streetscape.root,yacht.root,helicopter.root,scooter.root,player.root,roadsterJets.root,skidMarks.root],sun,{urbanAnalysis,life:life.root,streetscape:streetscape.root,trees:streetscapeData.trees.map(p=>p.slice(0,5).map(Number)),walkerCapacity:life.illustrationCapacity,walkers:life.illustrationWalkers,layout:buildingLayout,roads:environment.roads});
function setArchitectureMode(value:boolean){if(police)police.root.visible=!value;meleePlay.stop();waterPlay.stop();pistolPlay.stop();pistolPlay.root.visible=false;if(pickups)pickups.root.visible=!value;waterPlay.root.visible=false;if(value){leaveDistrict();baseSetMode('fly');setMapOpen(false);keys.clear();}architecture.activate(value);weather.setEnabled(!value);if(!value){shadowX=Infinity;shadowZ=Infinity;sun.shadow.needsUpdate=true;detail.update(camera.position,true,camera,false);}controls.enabled=false;}
const navigation=createCityNavigation(environment,manifest);let mapOpen=false,interfaceOpen=false,toyAlbumOpen=false;let selectedWeapon:Weapon='unarmed';
let opening=false,openingAngle=-.62;const presentation:Presentation={quality:'auto',time:'dusk',motion:true};
let gameSettings:GameSettings={...DEFAULT_GAME_SETTINGS};
let renderBudget=renderQualitySettings(gameSettings.quality,devicePixelRatio,quality.ratio);
const frameLimiter=createFrameLimiter(gameSettings.frameRate);
function applyRenderBudget(){
 renderBudget=renderQualitySettings(gameSettings.quality,devicePixelRatio,quality.ratio);
 renderer.setPixelRatio(renderBudget.pixelRatio);renderer.shadowMap.enabled=renderBudget.shadowSize>0;
 if(renderBudget.shadowSize>0&&sun.shadow.mapSize.x!==renderBudget.shadowSize){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(renderBudget.shadowSize,renderBudget.shadowSize);}
 const extent=renderBudget.shadowExtent;Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent});sun.shadow.camera.updateProjectionMatrix();shadowX=shadowZ=Infinity;sun.shadow.needsUpdate=true;
}
function setGameSettings(next:GameSettings){
 const previous=gameSettings;gameSettings=normalizeGameSettings(next);
 presentation.quality=gameSettings.quality==='auto'?'auto':gameSettings.quality==='high'||gameSettings.quality==='ultra'?'high':'balanced';
 if(previous.quality!==gameSettings.quality||previous.frameRate!==gameSettings.frameRate){quality=createDrivingQuality(devicePixelRatio);frameLimiter.setFrameRate(gameSettings.frameRate);applyRenderBudget();}
}
applyRenderBudget();
let filmTour=false,tourTime=0;
let coast:T.Group|undefined,coastLoad:Promise<void>|undefined;
function setFilmTour(active:boolean){
 filmTour=active;tourTime=0;camera.clearViewOffset();
 if(coast)coast.visible=false;
 if(active&&!coastLoad)coastLoad=filmDetails.coast().then(group=>{
  if(disposed){release(group);return;}coast=group;group.visible=filmTour&&tourTime>=45.2;city.add(group);
 }).catch(error=>{coastLoad=undefined;status(String(error));});
 if(active){weather.setHour(21);weather.setClockPaused(true);updateOpeningCamera(0);}
 else{weather.setDusk(presentation.time!=='day');if(presentation.time==='night')weather.setHour(21);camera.fov=48;camera.updateProjectionMatrix();updateOpeningCamera(0);}
}
function updateOpeningCamera(dt:number){
 if(filmTour){
  tourTime=Math.min(53,tourTime+dt);const view=shot(tourTime);
  const sample=tourTime*20, i=Math.floor(sample);
  const floor=T.MathUtils.lerp(eyeHeights[i],eyeHeights[Math.min(i+1,eyeHeights.length-1)],sample-i);
  const height=Math.max(view.y,floor);camera.position.set(view.x,height,view.z);
  camera.lookAt(view.x-Math.cos(view.yaw)*30,height+30*Math.tan(view.tilt),view.z-Math.sin(view.yaw)*30);
  camera.fov=T.MathUtils.radToDeg(2*Math.atan(view.w*.5625/(2*view.range)));
  camera.updateProjectionMatrix();camera.projectionMatrix.elements[9]=streetFraming(view,tourTime,.3);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  if(coast)coast.visible=tourTime>=45.2;
  if(tourTime>=45.2)weather.setHour(21-2.7*T.MathUtils.smootherstep(tourTime,45.2,49.8));
  return;
 }
 if(presentation.motion)openingAngle+=dt*.018;camera.position.set(205+Math.sin(openingAngle)*1100,720+Math.sin(openingAngle*.7)*45,390-Math.cos(openingAngle)*1100);camera.lookAt(205,100,390);orient();}
function setOpening(value:boolean){if(value){if(architecture.active)setArchitectureMode(false);leaveDistrict();setMode('fly');setMapOpen(false);waterPlay.stop();pistolPlay.stop();toys.exit();opening=true;keys.clear();player.setInputEnabled(false);player.resetPose();player.root.visible=false;camera.fov=48;camera.near=.3;camera.updateProjectionMatrix();weather.setEnabled(true);weather.setDusk(presentation.time!=='day');if(presentation.time==='night')weather.setHour(21);weather.setClockPaused(true);updateOpeningCamera(0);}else{opening=false;weather.setClockPaused(false);player.setInputEnabled(!interfaceOpen&&!mapOpen);} }
function setPresentation(next:Partial<Presentation>){if(next.quality&&['auto','high','balanced'].includes(next.quality))setGameSettings({...gameSettings,quality:next.quality==='balanced'?'medium':next.quality});if(typeof next.motion==='boolean')presentation.motion=next.motion;if(next.time&&['day','dusk','night'].includes(next.time)&&next.time!==presentation.time){presentation.time=next.time;weather.setDusk(next.time!=='day');if(next.time==='night')weather.setHour(21);glazing.invalidate();}}
async function renderCharacterPreview(width=360,height=420){
 await player.ready;if(opening)player.resetPose();
 const root=player.root,parent=root.parent,position=root.position.clone(),quaternion=root.quaternion.clone(),visible=root.visible;
 const preview=new T.Scene(),view=new T.PerspectiveCamera(32,width/height,.05,15);view.position.set(1.7,1.25,3.15);view.lookAt(0,.86,0);
 preview.add(new T.HemisphereLight(0xe8f4ff,0x343743,2.8));const key=new T.DirectionalLight(0xffedcf,4);key.position.set(3,5,4);preview.add(key);const rim=new T.DirectionalLight(0x8abce0,2);rim.position.set(-3,3,-2);preview.add(rim);
 const target=new T.WebGLRenderTarget(width,height,{type:T.UnsignedByteType});target.texture.colorSpace=T.SRGBColorSpace;
 const oldTarget=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),viewport=renderer.getViewport(new T.Vector4()),scissor=renderer.getScissorTest();
 try{preview.add(root);root.position.set(0,0,0);root.quaternion.identity();root.visible=true;root.updateMatrixWorld(true);renderer.setRenderTarget(target);renderer.setScissorTest(false);renderer.setClearColor(0x000000,0);renderer.clear();renderer.render(preview,view);
  const pixels=new Uint8Array(width*height*4);renderer.readRenderTargetPixels(target,0,0,width,height,pixels);const out=document.createElement('canvas');out.width=width;out.height=height;const ctx=out.getContext('2d')!;const image=ctx.createImageData(width,height);for(let y=0;y<height;y++)image.data.set(pixels.subarray((height-1-y)*width*4,(height-y)*width*4),y*width*4);ctx.putImageData(image,0,0);return out.toDataURL('image/png');
 }finally{if(parent)parent.add(root);else preview.remove(root);root.position.copy(position);root.quaternion.copy(quaternion);root.visible=visible;root.updateMatrixWorld(true);renderer.setRenderTarget(oldTarget);renderer.setViewport(viewport);renderer.setScissorTest(scissor);renderer.setClearColor(color,alpha);target.dispose();}
}
function enterGardenRoadStreet(){
 // Street-level approach beside the Chater Garden bus shelters, facing the BOC forecourt.
 const direction=new T.Vector3(.86,0,.51).normalize();
 for(const [x,z] of [[129.6,582],[128,580],[131.5,585],[127,578],[132,588],[135,592],chaterWorld(-54,59),chaterWorld(-57,57)]){
  const streetY=terrainHeight(environment,x,z);
  const y=playerGround(x,z,streetY);
  if(Math.abs(y-streetY)>1.5||!playerClear(x,z,y+.85)||!dynamicClear(x,y,z))continue;
  leaveDistrict();
  flyLook.stop();controls.enabled=false;keys.clear();mode='walk';
  player.enter(city,new T.Vector3(x,y,z),direction,-.22,true);
  status('花园道街口 · 遮打花园巴士站');
  return;
 }
 throw new Error('Garden Road starting area is occupied');
}
function startExperience(destination:'henderson'|'ifc'|'chater'){setOpening(false);interfaceOpen=false;if(destination==='henderson')enterGardenRoadStreet();else visit(destination,true);player.setInputEnabled(true);shadowX=Infinity;sun.shadow.needsUpdate=true;}
const playerStatus=createArcadeState();
let pickups:ReturnType<typeof createCityPickups>|undefined,pickupMessage='',pickupMessageUntil=0;
function playEnabled(){return !opening&&player.active&&!driving.active&&!architecture.active&&!mapOpen&&!interfaceOpen&&!toyAlbumOpen&&!toys.active&&!document.hidden&&playerStatus.health>0&&(!districts?.activeId||districts.activeId==='panorama');}
function canMelee(){return selectedWeapon==='unarmed'&&playEnabled()&&player.info().grounded;}
function policeEnabled(){return !opening&&!architecture.active&&!mapOpen&&!interfaceOpen&&!toyAlbumOpen&&!toys.active&&!document.hidden&&playerStatus.health>0&&(player.active||driving.active)&&(!districts?.activeId||districts.activeId==='panorama');}
function canSpray(){return selectedWeapon==='watergun'&&playEnabled();}
function canFire(){return selectedWeapon==='pistol'&&playerStatus.pistolOwned&&playEnabled();}
function announcePickup(message:string){pickupMessage=message;pickupMessageUntil=performance.now()+3800;}
function collectPickup(kind:CityPickupKind,amount:number){const message=collectArcadePickup(playerStatus,kind,amount);if(!message)return false;announcePickup(message);if(kind==='pistol')selectWeapon('pistol');return true;}
function nearestPickupHint(){
 if(!playEnabled()||!pickups)return '';
 const item=pickups.nearest(player.position);if(!item)return '';
 if(item.kind==='health'&&playerStatus.health>=100)return '爱心 · 生命已满';
 if(item.kind==='star'&&playerStatus.danger===0)return '五角星 · 当前无通缉';
 const names={pistol:'手枪与弹药',health:'爱心 · 生命 +35',star:'五角星 · 清除通缉',money:`现金 $${item.amount}`};
 return `${names[item.kind]} · 靠近领取 ${Math.ceil(item.distance)}m`;
}
const waterProbe=new T.Vector3();
function traceWater(origin:T.Vector3,direction:T.Vector3,length:number):WaterHit|undefined{
 const civilian=life.waterRayHit(origin,direction,length),officer=police.rayHit(origin,direction,length),dynamic=officer&&(!civilian||officer.distance<civilian.distance)?officer:civilian,end=dynamic?.distance??length,steps=Math.max(1,Math.ceil(end/.18));
 for(let i=0;i<=steps;i++){const d=end*i/steps;waterProbe.copy(origin).addScaledVector(direction,d);if(waterProbe.y<playerGround(waterProbe.x,waterProbe.z,waterProbe.y-.04)+.015||!playerClear(waterProbe.x,waterProbe.z,waterProbe.y))return {distance:Math.max(0,d-.025)};}
 return dynamic;
}
function toyEnabled(){return !mapOpen&&!interfaceOpen&&!toyAlbumOpen&&!architecture.active&&!driving.active&&!document.hidden&&(!districts?.activeId||districts.activeId==='panorama');}
const toys=createCityToys(scene,camera,renderer,player,keys,playerGround,(x,z,y)=>playerClear(x,z,y)&&dynamicClear(x,y-.2,z),toyEnabled);
function activateToy(){if(playerStatus.health<=0)return false;if(selectedWeapon!=='rc'&&selectedWeapon!=='camera')return false;waterPlay.stop();return toys.enter(selectedWeapon);}
function exitToy(){return toys.exit();}
const waterPlay=createWaterPlay(renderer.domElement,camera,player,canSpray,traceWater,life.wetPedestrian);scene.add(waterPlay.root);
const pistolPlay=createPistolPlay({canvas:renderer.domElement,camera,player,enabled:canFire,trace:traceWater,consumeRound:()=>spendPistolRound(playerStatus),alarm(position){return life.alertGunshot(position).scream;},hit(id,direction){if(id<0)return police.hit(id,50).hit;const result=life.shootPedestrian(id,direction);if(!result.hit)return false;registerPedestrianShot(playerStatus,result.killed);if(result.drop){pickups?.dropMoney(result.drop.position,result.drop.money);announcePickup('路人已倒地 · 靠近领取现金');}else announcePickup('命中 · 路人受伤逃跑');return true;},empty(){announcePickup('弹药用尽 · 寻找蓝色手枪补给');}});scene.add(pistolPlay.root);
const combatProbe=new T.Vector3();
function combatClear(from:T.Vector3,to:T.Vector3){const count=Math.max(1,Math.ceil(from.distanceTo(to)/.25));for(let i=1;i<=count;i++){combatProbe.copy(from).lerp(to,i/count);if(!playerClear(combatProbe.x,combatProbe.z,combatProbe.y)||combatProbe.y<playerGround(combatProbe.x,combatProbe.z,combatProbe.y-.04)+.015)return false;}return true;}
function combatDamage(amount:number){if(!policeEnabled())return;const lost=damagePlayer(playerStatus,amount);if(lost)announcePickup(playerStatus.health===0?'失去行动能力 · 正在返回安全位置':`受到攻击 · 生命 -${lost}`);if(playerStatus.health===0){keys.clear();meleePlay.stop();pistolPlay.stop();waterPlay.stop();player.setInputEnabled(false);if(driving.vehicle)driving.vehicle.speed=0;}}
police=createPolicePlay({roads:environment.roads,walks:activityData.walks,getTarget:()=>{const v=driving.vehicle;return v?{position:v.position,driving:!['helicopter','yacht'].includes(v.kind),speed:v.speed}:player.active?{position:player.position,driving:false,speed:0}:null;},wanted:()=>playerStatus.danger,enabled:policeEnabled,ground:(x,z,y)=>driveSurface(x,z,y??0)??playerGround(x,z,y),clear:combatClear,damage:combatDamage,forceExit(){const v=driving.vehicle;if(!v||Math.abs(v.speed)>4)return;v.speed=0;keys.clear();if(interactVehicle())announcePickup('警车已拦截 · 警察要求下车');},arrest:processArrest,officerKilled(){registerPoliceKilled(playerStatus);announcePickup('警员倒地 · 三星通缉，警方开始武装追捕');}});scene.add(police.root);
const meleeFrom=new T.Vector3(),meleeTo=new T.Vector3(),meleeDirection=new T.Vector3();
const meleePlay=createMeleePlay({canvas:renderer.domElement,enabled:canMelee,pose:player.setMeleePose,impact(strike){const heading=player.info().heading;meleeDirection.set(Math.sin(heading),0,Math.cos(heading));const range=strike==='kick'?2.25:1.9,candidates=[...life.meleeCandidates(player.position,meleeDirection,range),...police.meleeCandidates(player.position,meleeDirection,range)].sort((a,b)=>a.distance-b.distance);meleeFrom.copy(player.position).y+=1.05;for(const candidate of candidates){meleeTo.copy(candidate.position).y+=1.05;if(!combatClear(meleeFrom,meleeTo))continue;if(candidate.id<0){const hit=police.hit(candidate.id,MELEE_DAMAGE[strike]);if(hit.hit){playerStatus.danger=Math.max(1,playerStatus.danger);return true;}continue;}const hit=life.hitPedestrianMelee(candidate.id,player.position,meleeDirection,strike);if(!hit.hit)continue;const witnessed=police.witnessesAssault(candidate.position);if(witnessed)playerStatus.danger=Math.max(1,playerStatus.danger);if(hit.drop)pickups?.dropMoney(hit.drop.position,hit.drop.money);announcePickup(witnessed?'巡警目击殴打 · 正在追捕':hit.killed?'路人倒地':hit.reaction==='retaliate'?'路人正在还击 · 后退躲避':'命中 · 路人逃跑');return true;}return false;}});
life.setPedestrianCounterattack({enabled:playEnabled,clear:combatClear,damage:combatDamage});
let fallPeak:number|undefined,lastPlayPosition:T.Vector3|undefined,recoveryTime=0;const safeReturn=new T.Vector3();
// Street-facing edge of the surveyed Wan Chai District Headquarters footprint.
const stationDoor=new T.Vector3(965.7,4,733.5);
const stationSign=document.createElement('canvas');stationSign.width=768;stationSign.height=192;
const lettering=stationSign.getContext('2d')!;
lettering.fillStyle='#15314b';lettering.fillRect(0,0,768,192);
lettering.fillStyle='#fff';lettering.textAlign='center';lettering.font='600 76px sans-serif';
lettering.fillText('灣仔警署',384,92);lettering.font='500 34px sans-serif';lettering.fillText('WAN CHAI POLICE STATION',384,151);
const signTexture=new T.CanvasTexture(stationSign);signTexture.colorSpace=T.SRGBColorSpace;
const stationMarker=new T.Group();stationMarker.name='Wan_Chai_Police_Station_Entrance';
stationMarker.position.set(stationDoor.x+.6,playerGround(stationDoor.x+.6,stationDoor.z,4),stationDoor.z);
stationMarker.rotation.y=Math.atan2(1,.4375);
const signPost=new T.Mesh(new T.BoxGeometry(.13,2.5,.14),new T.MeshStandardMaterial({color:0x737e82}));
signPost.position.y=1.25;stationMarker.add(signPost);
const signFace=new T.Mesh(new T.BoxGeometry(3.1,.78,.09),new T.MeshBasicMaterial({map:signTexture}));
signFace.position.y=2.42;stationMarker.add(signFace);city.add(stationMarker);
let arrestEffectUntil=0;
function processArrest(){
 keys.clear();meleePlay.stop();pistolPlay.stop();waterPlay.stop();stopDriving();
 playerStatus.money-=100;playerStatus.danger=0;
 weather.skipHours(12);glazing.invalidate();
 const spawn=stationDoor.clone();
 // Leave standing room between the facade and the player on Arsenal Street.
 for(let offset=5;offset<=10;offset++){
  spawn.x=stationDoor.x+offset;spawn.y=playerGround(spawn.x,spawn.z,stationDoor.y);
  if(playerClear(spawn.x,spawn.z,spawn.y+.85)&&dynamicClear(spawn.x,spawn.y,spawn.z))break;
 }
 mode='walk';player.enter(city,spawn,new T.Vector3(-1,0,-.38),.10,true);
 safeReturn.copy(spawn);lastPlayPosition=undefined;fallPeak=undefined;
 arrestEffectUntil=performance.now()+3500;host.classList.add('arrest-scene');
 announcePickup('湾仔警署 · 罚款 $100 · 12 小时后');
}
function updatePlayerHealth(dt:number){
 if(arrestEffectUntil&&performance.now()>=arrestEffectUntil){arrestEffectUntil=0;host.classList.remove('arrest-scene');}
 if(playerStatus.health===0&&!opening&&!mapOpen&&!interfaceOpen&&!toyAlbumOpen&&!toys.active&&!architecture.active&&!document.hidden){recoveryTime+=dt;if(recoveryTime>2.5){playerStatus.health=100;playerStatus.danger=0;recoveryTime=0;stopDriving();mode='walk';player.enter(city,safeReturn,new T.Vector3(0,0,1));player.setInputEnabled(true);announcePickup('已恢复 · 返回安全落脚点');}return;}
 if(!playEnabled()){fallPeak=undefined;lastPlayPosition=undefined;return;}
 const info=player.info(),p=player.position;
 if(!lastPlayPosition||lastPlayPosition.distanceTo(p)>15){fallPeak=undefined;safeReturn.copy(p);}
 if(!info.grounded)fallPeak=Math.max(fallPeak??p.y,p.y);
 else{
  if(fallPeak!==undefined&&fallPeak-p.y>4){const lost=damagePlayer(playerStatus,(fallPeak-p.y-4)*9);if(lost)announcePickup(playerStatus.health===0?'失去行动能力 · 正在返回安全位置':`跌落受伤 · 生命 -${lost}`);}
  fallPeak=undefined;if(playerStatus.health>0)safeReturn.copy(p);else{pistolPlay.stop();waterPlay.stop();keys.clear();player.setInputEnabled(false);}
 }
 (lastPlayPosition??=new T.Vector3()).copy(p);
}

function selectWeapon(weapon:Weapon){if(!WEAPONS.includes(weapon))return;if(weapon==='pistol'&&!playerStatus.pistolOwned){announcePickup('先寻找并领取蓝色悬浮手枪');return;}toys.exit();waterPlay.stop();pistolPlay.stop();meleePlay.stop();selectedWeapon=weapon;player.setWeapon(weapon);player.setWaterAim(canSpray()||canFire());}
function cycleWeapon(direction:number){if(!player.active||driving.active||architecture.active||mapOpen||interfaceOpen||toyAlbumOpen)return;const owned=WEAPONS.filter(w=>w!=='pistol'||playerStatus.pistolOwned);selectWeapon(owned[(owned.indexOf(selectedWeapon)+(direction<0?-1:1)+owned.length)%owned.length]);}
let lastWeaponWheel=-Infinity;
const weaponWheel=(event:WheelEvent)=>{if(event.ctrlKey||!event.deltaY||!player.active||driving.active||architecture.active||mapOpen||interfaceOpen||toyAlbumOpen)return;event.preventDefault();event.stopImmediatePropagation();const now=performance.now();if(now-lastWeaponWheel<150)return;lastWeaponWheel=now;cycleWeapon(event.deltaY>0?1:-1);};
renderer.domElement.addEventListener('wheel',weaponWheel,{passive:false,capture:true});
let driveMessage='';
function navigationPosition(){if(toys.mode==='rc')return toys.position;return driving.vehicle?.position||(player.active?player.position:camera.position);}
function boardScooter(){scooter.update(true);player.ride(scooter.model,new T.Vector3(0,0,-.12));player.updateScooter(0,scooter.grips);driving.enter(scooter.vehicle);driveMessage='W / ↑ 加速 · S / ↓ 刹车 · A/D 转向 · 停稳后 F 下车';return true;}
function summonScooter(anchor:T.Vector3){
 const candidates:{x:number;z:number;y:number;yaw:number;d:number}[]=[];
 for(const r of nearbyDriveSegments(anchor.x,anchor.z)){const t=T.MathUtils.clamp(((anchor.x-r.a[0])*r.dx+(anchor.z-r.a[2])*r.dz)/r.lengthSq,.03,.97),len=Math.sqrt(r.lengthSq);
  for(const side of [-1,1])for(const along of [-4,0,4]){const offset=Math.min(2.4,r.width/2-1),x=r.a[0]+r.dx*t+side*r.dz/len*offset+r.dx/len*along,z=r.a[2]+r.dz*t-side*r.dx/len*offset+r.dz/len*along;candidates.push({x,z,y:anchor.y,yaw:Math.atan2(r.dx,r.dz),d:Math.hypot(x-anchor.x,z-anchor.z)});}
 }
 for(const p of candidates.sort((a,b)=>a.d-b.d)){if(p.d>100)continue;const y=driveSurface(p.x,p.z,p.y);if(y===null||!roadFootprint(p.x,p.z,y,p.yaw,.72,2.05)||!playerClear(p.x,p.z,y+.85))continue;
  if(![-.85,0,.85].every(d=>life.canOccupyPlayer(p.x+Math.sin(p.yaw)*d,y,p.z+Math.cos(p.yaw)*d)))continue;
  scooter.place(new T.Vector3(p.x,y,p.z),p.yaw);return true;
 }driveMessage='附近道路暂时没有空位，请移动几步再试';return false;
}
function startDriving(kind?:string){if(playerStatus.health<=0)return false;
 if(kind==='teslaroadster'){
  if(districts?.activeId&&districts.activeId!=='panorama'){driveMessage='请先返回原城市，再召唤 Roadster';return false;}
  const car=life.teslaRoadsterVehicle(),anchor=navigationPosition().clone();
  if(!car){driveMessage='Roadster 暂时不可用，请重新进入城市后重试';return false;}
  const spot=findVehicleSummonSpot(anchor,nearbyDriveSegments(anchor.x,anchor.z),car.width,car.length,(x,y,z,heading)=>{
   const ground=driveSurface(x,z,y);
   if(ground===null||!inPlayArea(x,z)||!roadFootprint(x,z,ground,heading,car.width,car.length))return null;
   if(!life.clearVehicle(car,x,ground,z,heading)||police&&!police.canOccupyVehicle(x,ground,z,car.width,car.length,heading))return null;
   return ground;
  });
  if(!spot){driveMessage='附近道路没有安全空位，请移动几步后再召唤';return false;}
  // The search above is read-only: failed summons keep the current mode/car.
  // A new validated parking spot also safely cancels this singleton's old hop.
  if(driving.vehicle===car)driving.resetJump();
  if(!life.parkVehicle(car.id,new T.Vector3(spot.x,spot.y,spot.z),spot.yaw)){driveMessage='暂时无法停放 Roadster，请重试';return false;}
  leaveDistrict();setMode('walk');const vehicle=life.takeVehicle(car.id);
  if(!vehicle){driveMessage='暂时无法驾驶 Roadster，请重试';return false;}
  player.leave();driving.enter(vehicle);driveMessage='Roadster 已召唤 · E 喷气跃起 · 空格＋转向漂移 · 停稳后 F 下车';return true;
 }
const riderAnchor=player.active?player.position.clone():undefined;leaveDistrict();setMode('walk');if(kind==='scooter'){if(!summonScooter(riderAnchor??player.position))return false;return boardScooter();}if(kind==='helicopter'||kind==='policehelicopter'){helicopter.setVariant(kind);player.ride(helicopter.model,new T.Vector3(.52,.6,.92));driving.enter(helicopter.vehicle);driveMessage='E 上升 · Q 下降 · 空格减速悬停 · F 登离机';return true;}if(kind==='yacht'){player.ride(yacht.model,new T.Vector3(.94,1.16,-.85));driving.enter(yacht.vehicle);driveMessage='已登船 · W 加速，A/D 操舵 · 靠近码头停稳后 F 下船';return true;}const anchor=player.position.clone();const options=life.drivableVehicles().filter(v=>kind?v.kind===kind:v.kind!=='bus').sort((a,b)=>a.position.distanceToSquared(anchor)-b.position.distanceToSquared(anchor));for(const a of options){if(!inPlayArea(a.position.x,a.position.z)||driveSurface(a.position.x,a.position.z,a.position.y)===null||!life.clearVehicle(a,a.position.x,a.position.y,a.position.z,a.yaw))continue;const v=life.takeVehicle(a.id);if(!v)continue;player.leave();driving.enter(v);driveMessage='';return true;}driveMessage='附近没有可用车辆，请换一个街区';return false;}
function setMapOpen(open:boolean){mapOpen=open;driving.setInputEnabled(!opening&&!open&&!interfaceOpen);waterPlay.stop();pistolPlay.stop();player.setInputEnabled(!opening&&!mapOpen&&!interfaceOpen&&!toys.active&&!toyAlbumOpen);keys.clear();if(open)document.exitPointerLock?.();controls.enabled=false;}
function stopDriving(){if(driving.active){
 // A transition must never park a car in mid-air if all recovery points became occupied.
 if(driving.vehicle?.jetActive&&!driving.abortJump()){life.storeTeslaRoadster();driving.resetJump();}
 roadsterJets.update(0,null,false);const v=driving.leave();if(v?.kind==='yacht'||v?.kind==='helicopter'||v?.kind==='scooter'){player.leave();city.add(player.root);}else life.releaseVehicle();}}
function visitHelipad(){leaveDistrict();setMode('walk');player.enter(city,helicopter.boarding,new T.Vector3(-1,0,0));status('中环海滨停机坪 · 靠近直升机按 F 登机');}
function returnHelicopter(){if(driving.vehicle?.kind!=='helicopter')return;driving.leave();helicopter.reset();driving.enter(helicopter.vehicle);driveMessage='已返回停机坪 · 按 F 离机';}
function returnYachtToDock(){if(driving.vehicle?.kind!=='yacht')return;driving.leave();yacht.reset();driving.enter(yacht.vehicle);driveMessage='已返回游艇码头 · 按 F 下船';}
function visitYachtDock(){leaveDistrict();setMode('walk');player.enter(city,new T.Vector3(121.6,0,-166.2),new T.Vector3(0,0,-1));driveMessage='沿栈桥前往浮动码头，靠近游艇按 F 登船';}
function interactVehicle(){if(playerStatus.health<=0)return false;if(toys.active||toyAlbumOpen)return false;if(mapOpen||mode!=='walk')return false;if(driving.active){const v=driving.vehicle!;if(v.jetActive){driveMessage='喷气跃起中，请落地并停稳后按 F 下车';return false;}if(v.kind==='helicopter'){if(!helicopter.atPad()){driveMessage='请在停机坪降落并停稳后离机，或点击“返回停机坪”';return false;}stopDriving();player.enter(city,helicopter.boarding,new T.Vector3(-1,0,0));driveMessage='已离机 · 按 F 可再次登机';return true;}if(v.kind==='yacht'){if(!yacht.atDock()){driveMessage='请靠近游艇码头并停稳后下船，也可点击“返回码头”';return false;}stopDriving();player.enter(city,yacht.boarding,new T.Vector3(-1,0,0));driveMessage='已下船 · 沿栈桥步行回到海滨';return true;}if(Math.abs(v.speed)>.4){driveMessage='请先减速停车，再按 F 下车';return false;}for(const along of [0,-.35,.35,-.7,.7])for(const side of [-1,1]){const distance=v.width/2+.65,x=v.position.x+Math.cos(v.yaw)*side*distance+Math.sin(v.yaw)*v.length*along,z=v.position.z-Math.sin(v.yaw)*side*distance+Math.cos(v.yaw)*v.length*along,y=playerGround(x,z,v.position.y);if(Math.abs(y-v.position.y)>1.4||!playerClear(x,z,y+.85)||!dynamicClear(x,y,z))continue;stopDriving();player.enter(city,new T.Vector3(x,y,z),new T.Vector3(Math.sin(v.yaw),0,Math.cos(v.yaw)));driveMessage='';return true;}driveMessage='车门旁没有安全落脚点，请换个位置停车';return false;}
 if(!player.active||districts?.activeId&&districts.activeId!=='panorama'){driveMessage='请回到原城市街区靠近停靠车辆';return false;}if(scooter.root.visible&&player.position.distanceTo(scooter.vehicle.position)<2.7)return boardScooter();if(helicopter.atPad()&&player.position.distanceTo(helicopter.boarding)<5){player.ride(helicopter.model,new T.Vector3(.52,.6,.92));driving.enter(helicopter.vehicle);driveMessage='';return true;}if(yacht.atDock()&&player.position.distanceTo(yacht.boarding)<4.5){player.ride(yacht.model,new T.Vector3(.94,1.16,-.85));driving.enter(yacht.vehicle);driveMessage='';return true;}const a=life.nearestVehicle({x:player.position.x,y:player.position.y,z:player.position.z});if(!a){driveMessage='靠近已停下或缓慢行驶的汽车，按 F 上车';return false;}const v=life.takeVehicle(a.id);if(!v)return false;player.leave();driving.enter(v);driveMessage='';return true;}
function drivingState(){if(toys.active)return {...driving.info(),available:false,atHelicopter:false,atYacht:false,nearbyName:'',message:''};const info=driving.info(),a=player.active&&(!districts?.activeId||districts.activeId==='panorama')?life.nearestVehicle({x:player.position.x,y:player.position.y,z:player.position.z}):undefined;const atHelicopter=player.active&&helicopter.atPad()&&player.position.distanceTo(helicopter.boarding)<5;const atYacht=player.active&&yacht.atDock()&&player.position.distanceTo(yacht.boarding)<4.5;const atScooter=player.active&&scooter.root.visible&&player.position.distanceTo(scooter.vehicle.position)<2.7;return {...info,available:!!a||atYacht||atHelicopter||atScooter,atHelicopter,nearbyName:atScooter?'外卖小电驴':atHelicopter?helicopter.vehicle.name||'直升机':atYacht?'橄榄金运动游艇':a?VEHICLE_NAMES[a.kind]||'汽车':'',atYacht,message:driveMessage};}
const minimap=createWalkMap(environment,manifest,(x,z)=>{const out=new Set<Building>();for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++)for(const b of cells.get((Math.floor(x/25)+i)+'_'+(Math.floor(z/25)+j))||[])out.add(b);return [...out];});
function walker(){if(scooter.root.visible)return player.active?{x:player.position.x,y:player.position.y,z:player.position.z,vehicleId:player.vehicleId}:driving.vehicle?.kind==='scooter'?{x:scooter.vehicle.position.x,y:scooter.vehicle.position.y,z:scooter.vehicle.position.z,radius:1.05,height:1.8,vehicleId:-300}:null;return player.active?{x:player.position.x,y:player.position.y,z:player.position.z,vehicleId:player.vehicleId}:null;}
function startStreetVisit(){
 const car=life.drivableVehicles().find(v=>v.kind==='mclaren');if(!car){visit('ifc',true);return;}
 // Find a real pedestrian route next to a road; keep the vehicle in a valid, level lane.
 const choices=[...[110,115,120,125].flatMap(x=>[591,594,597,600,603].map(z=>[x,4,z])),...activityData.walks.flatMap(r=>r.p)].filter(p=>Math.hypot(p[0]-118,p[2]-600)<65).sort((a,b)=>Math.hypot(a[0]-118,a[2]-600)-Math.hypot(b[0]-118,b[2]-600));
 let chosen:T.Vector3|undefined,heading=car.yaw;
 for(const p of choices){const y=playerGround(p[0],p[2]);if(!playerClear(p[0],p[2],y+.85)||!dynamicClear(p[0],y,p[2]))continue;
  for(const r of nearbyDriveSegments(p[0],p[2])){const t=T.MathUtils.clamp(((p[0]-r.a[0])*r.dx+(p[2]-r.a[2])*r.dz)/r.lengthSq,.08,.92),cx=r.a[0]+t*r.dx,cz=r.a[2]+t*r.dz,len=Math.sqrt(r.lengthSq),sign=Math.sign((p[0]-cx)*r.dz-(p[2]-cz)*r.dx)||1,off=Math.min(2.6,r.width/2-1.7),x=cx+sign*r.dz/len*off,z=cz-sign*r.dx/len*off,d=Math.hypot(x-p[0],z-p[2]);if(d<2.5||d>6)continue;const yy=driveSurface(x,z,y);if(yy===null||Math.abs(yy-y)>.6)continue;const angle=Math.atan2(r.dx,r.dz);if(!roadFootprint(x,z,yy,angle,car.width,car.length)||!playerClear(x,z,yy+.85))continue;life.parkVehicle(car.id,new T.Vector3(x,yy,z),angle);chosen=new T.Vector3(p[0],y,p[2]);heading=angle;break;}if(chosen)break;
 }
 if(!chosen){for(const side of [-1,1]){const x=car.position.x+Math.cos(car.yaw)*side*3,z=car.position.z-Math.sin(car.yaw)*side*3,y=playerGround(x,z);if(playerClear(x,z,y+.85)){chosen=new T.Vector3(x,y,z);break;}}}
 life.parkVehicle(car.id,car.position.clone(),car.yaw);mode='walk';keys.clear();player.enter(city,chosen??car.position.clone().add(new T.Vector3(3,0,0)),new T.Vector3(260-(chosen?.x??car.position.x),0,635-(chosen?.z??car.position.z)).normalize(),-.15);life.update(0,camera.position,walker(),camera);detail.update(camera.position,true,camera);shadowX=Infinity;sun.shadow.needsUpdate=true;
}
function overview(){camera.position.set(2800,1700,-3200);controls.target.set(-70,130,130);controls.update();orient();}
overview();
function nearestRoad(x:number,z:number){let p=[x,2,z],dist=Infinity;for(const road of environment.roads)for(const q of road.p){const d=(q[0]-x)**2+(q[2]-z)**2;if(d<dist){dist=d;p=q;}}return p;}
function orient(){const dir=new T.Vector3();camera.getWorldDirection(dir);yaw=Math.atan2(-dir.x,-dir.z);pitch=Math.asin(T.MathUtils.clamp(dir.y,-1,1));}
function districtGround(x:number,z:number){if(!districts)return 0;if(districts.activeId!=='panorama'&&districts.activeId!=='kennedy'&&Math.abs(x)<16.55&&z>=162&&z<=168&&(player.active?player.position.y:camera.position.y)<6)return 0;return districts.ground(x,z);}
function baseSetMode(next:Mode){toys.exit();flyLook.stop();mode=next;controls.enabled=false;keys.clear();if(districts?.activeId&&districts.activeId!=='panorama'){camera.fov=60;camera.updateProjectionMatrix();if(next==='walk'){if(!districts.canWalk(camera.position.x,camera.position.z)){if(districts.activeId==='kennedy')camera.position.set(9.2,4,55);else if(districts.activeId==='stairs')camera.position.set(35.7,8,130);else camera.position.set(15.4,2,65);}camera.position.y=districtGround(camera.position.x,camera.position.z)+1.7;}orient();return;}if(next==='walk'){const p=nearestRoad(camera.position.x,camera.position.z);camera.position.set(p[0],terrainHeight(environment,p[0],p[2])+1.8,p[2]);}orient();}
function setMode(next:Mode){if(architecture.active)setArchitectureMode(false);stopDriving();driveMessage='';player.leave();baseSetMode(next);if(next==='walk'){
 const start=camera.position.clone(),anchor=start.clone();if(!districts?.activeId||districts.activeId==='panorama'){let distance=Infinity;for(const route of activityData.walks)for(const q of route.p){const d=(q[0]-anchor.x)**2+(q[2]-anchor.z)**2;if(d<distance&&playerClear(q[0],q[2],playerGround(q[0],q[2])+.85)){if(dynamicClear(q[0],q[1],q[2])){distance=d;start.set(q[0],q[1],q[2]);}}}}
 player.enter(districts?.activeId&&districts.activeId!=='panorama'?districts.exportRoot():city,start,camera.getWorldDirection(new T.Vector3()));status('WASD 行走 · Shift 跑步 · 空格跳跃 · A/D 左右平移 · 拖拽改变朝向');}}
function leaveDistrict(){clearVehicleEffects();toys.exit();stopDriving();player.leave();districtRequest++;districts?.leave();invalidateTrafficGeometry();camera.fov=48;camera.near=.3;camera.updateProjectionMatrix();controls.minDistance=15;controls.maxDistance=11000;}
async function visitFilmDistrict(id:string){clearVehicleEffects();toys.exit();stopDriving();player.leave();const request=++districtRequest;status('正在载入街景…');await loading;if(request!==districtRequest||disposed)return false;const assets=await import('./film-district');if(request!==districtRequest||disposed)return false;districts??=assets.createFilmDistrict(renderer,camera,reflection.texture,scene);districts.enter(id as import('./film-district').FilmDistrictId);invalidateTrafficGeometry();districts.resize(host.clientWidth,host.clientHeight);mode='fly';controls.enabled=false;keys.clear();controls.minDistance=.8;controls.maxDistance=id==='panorama'?11000:500;camera.near=.08;camera.updateProjectionMatrix();controls.target.copy(camera.position).add(camera.getWorldDirection(new T.Vector3()).multiplyScalar(id==='kennedy'?360:id==='panorama'?3100:24));controls.update();orient();status('街景已载入 · 可旋转、步行与飞行');return true;}
async function visitCentral(id:string){await loading;if(disposed)return;leaveDistrict();const view=detail.viewpoint(id);if(!view)return;setMode('fly');let best=Infinity;const start=view.position.clone();if(id!=='bocbase')for(const road of environment.roads)for(const p of road.p){const d=(p[0]-view.position.x)**2+(p[2]-view.position.z)**2,y=terrainHeight(environment,p[0],p[2])+3.3;if(d<best&&playerClear(p[0],p[2],y)){best=d;start.set(p[0],y,p[2]);}}camera.position.copy(start);controls.target.copy(view.target);controls.minDistance=2;controls.maxPolarAngle=Math.PI*.94;controls.update();orient();status('维港 3 km 精细街区 · 可选择主角漫游进入街道');}
function visit(id:string,walk=false){leaveDistrict();if(id==='chater'){setMode('fly');camera.position.set(272,44,606);controls.target.set(197,8,527);controls.update();orient();if(walk){mode='walk';keys.clear();const start=new T.Vector3(221.6667,5.65,560.2697);for(const v of [18,15,12,8,4,-1]){const[x,z]=chaterWorld(23.5,v);if(dynamicClear(x,5.65,z)&&[-.4,0,.4].every(dx=>playerClear(x+dx,z,6.5))){start.set(x,5.65,z);break;}}player.enter(city,start,new T.Vector3(.2744,0,-.9616),-.05);}status('遮打花园 · 喷泉、跌水与棕榈步道');return;}if(id==='overview'&&walk)id='ifc';if(id==='overview'){setMode('fly');overview();return;}const b=manifest.landmarks.find(b=>b.kind===id);if(!b)throw Error('地标不存在');setMode('fly');camera.position.set(b.x+(id==='fairmont'?0:id==='henderson'?-210:id.startsWith('lippo-')?-165:id==='wheel'?65:270),b.b+(id==='fairmont'?75:id==='henderson'?105:id.startsWith('lippo-')?95:id==='wheel'?40:Math.min(220,b.h*.6)),b.z-(id==='fairmont'?-175:id==='henderson'?155:id.startsWith('lippo-')?185:id==='wheel'?115:340));controls.target.set(b.x,b.b+b.h*(id==='henderson'||id==='fairmont'?.5:.42),b.z);const photoViews:Record<string,number[][]>={'lippo-high':[[590,225,580],[434,100,670]],'lippo-low':[[590,225,580],[434,100,670]],'old-boc':[[159,94,531],[86.27,42,574.83]],cenotaph:[[108,14,363],[93.78,8.9,388.36]],court:[[58,32,450],[108.89,23.1,497.12]],fareast:[[601.34,146.08,387.34],[482.47,84.45,593.22]],bankamerica:[[450.92,121.9,344.56],[383.51,70.8,529.77]],hutchison:[[218,122,650],[337.65,102,480.22]],hongkongclub:[[284.03,74.32,372.18],[181.26,43.56,431.51]]};const pv=photoViews[id];if(pv){const p=buildingLayout.forward(id,pv[0][0],pv[0][2]),t=buildingLayout.forward(id,pv[1][0],pv[1][2]);camera.position.set(p.x,pv[0][1],p.z);controls.target.set(t.x,pv[1][1],t.z);}controls.update();orient();if(walk){const p=nearestRoad(b.x+65,b.z-80);camera.position.set(p[0],terrainHeight(environment,p[0],p[2])+1.8,p[2]);camera.lookAt(b.x,camera.position.y+12,b.z);setMode('walk');}}
function hendersonFloorPoint(localX:number,localY:number,localZ:number){
 const c=Math.cos(HENDERSON.yaw),s=Math.sin(HENDERSON.yaw);
 const p=buildingLayout.forward('henderson',HENDERSON.x+localX*c+localZ*s,HENDERSON.z-localX*s+localZ*c);
 return new T.Vector3(p.x,HENDERSON.base+localY,p.z);
}
function visitHendersonLevel(level:'gallery'|'lobby'){
 leaveDistrict();setMode('walk');
 const local=level==='gallery'?new T.Vector3(-16.55,5,0):new T.Vector3(4.5,14,0);
 const start=hendersonFloorPoint(local.x,local.y,local.z);
 const direction=hendersonFloorPoint(local.x+1,local.y,local.z).sub(start);
 player.enter(city,start,direction);
 status(level==='gallery'?'The Henderson · 柱内有盖行人层 · 玻璃栏板连廊':'The Henderson · 玻璃大厅 · 暖金属曲面与镜面顶棚');}
function blocked(x:number,z:number,y:number){for(const b of cells.get(Math.floor(x/25)+'_'+Math.floor(z/25))||[]){if(y<b.b-1||y>b.b+b.h+1)continue;if((CKC2.replaceIds as readonly number[]).includes(b.id)&&y<CKC2.base+8.85){const ck=buildingLayout.inverse('hutchison',x,z);if(ckc2Entry.contains(ck.x,ck.z)){if(!ckc2Entry.canWalk(ck.x,ck.z,y-.85))return true;continue;}}if(b.id===STATUE_SQUARE_MTR.id){if(statueSquareMtrBlocked(x,z,y))return true;continue;}if(COURT_MTR_IDS.includes(b.id)){if(courtMtrBlocked(x,z,y))return true;continue;}if(CENTRAL_MTR_IDS.includes(b.id)){if(mtrEntranceBlocked(x,z,y))return true;continue;}const original=b.kind?buildingLayout.inverse(b.kind,x,z):{x,z};if(b.kind==='lippo-low'||b.kind==='lippo-high'){const frame=lippoGroundFrames.get(b.kind)!,dx=original.x-frame.x,dz=original.z-frame.z,c=Math.cos(-.67),sn=Math.sin(-.67),solid=lippoColumnLevelBlocked(dx*c-dz*sn,dx*sn+dz*c,y-frame.base);if(solid!==undefined){if(solid)return true;continue;}}if(b.kind==='hsbc'){const q=hsbcSiteLocal(hsbcGroundFrame,original.x,original.z),solid=hsbcPlazaBlocked(q.x,q.z,y-b.b);if(solid!==undefined){if(solid)return true;continue;}}const civic=civicBlocked(b.kind,original.x,original.z,y);if(civic!==undefined){if(civic)return true;continue;}if(b.kind==='henderson'&&y<HENDERSON.base+25.1){const low=hendersonGround.blocked(original.x,original.z,y);if(low!==undefined){if(low)return true;continue;}const h=original,floor=hendersonPodium.height(h.x,h.z,y-.85)??hendersonAccess.height(h.x,h.z,y-.85);if(floor!==undefined&&y>floor-.05&&y<floor+2.4&&(!hendersonPodium.contains(h.x,h.z)||hendersonPodium.canWalk(h.x,h.z,y)))continue;}for(const p of b.r){if(inside(x,z,p[0])&&!p.slice(1).some(r=>inside(x,z,r)))return true;}}return false;}
function key(e:KeyboardEvent,on:boolean){if((e.target as HTMLElement)?.closest('input,select,[role=slider],textarea'))return;const k=e.code==='Space'?' ':e.key.toLowerCase();if(opening||mapOpen||interfaceOpen||toyAlbumOpen||architecture.active||playerStatus.health<=0)return;if(k==='e'&&player.active&&!driving.active&&(selectedWeapon==='rc'||selectedWeapon==='camera')){if(on&&!e.repeat)toys.active?exitToy():activateToy();e.preventDefault();return;}if(toys.active&&(k==='c'||k==='r')){if(on&&!e.repeat)k==='c'?toys.toggleView():toys.recover();e.preventDefault();return;}if(['1','2','3','4','5','6'].includes(k)&&player.active&&!driving.active){if(on&&!e.repeat)selectWeapon(WEAPONS[Number(k)-1]);e.preventDefault();return;}if(k==='r'&&driving.active){if(on&&!e.repeat)driving.recover();e.preventDefault();return;}if(k==='c'&&driving.active){if(on&&!e.repeat)driving.cycleView();e.preventDefault();return;}if(k==='f'){if(on&&!e.repeat)interactVehicle();e.preventDefault();return;}if(['w','a','s','d','q','e',' ','shift','arrowup','arrowdown','arrowleft','arrowright'].includes(k)){keys[on?'add':'delete'](k);e.preventDefault();}}const down=(e:KeyboardEvent)=>key(e,true),up=(e:KeyboardEvent)=>key(e,false),blur=()=>keys.clear();window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
const flyLook=createFreeFlightLook(renderer.domElement,camera,()=>mode==='fly'&&!opening&&!interfaceOpen&&!mapOpen&&!architecture.active,(dx,dy)=>{const look=getLookSettings();yaw-=dx*.004*look.lookSensitivity;pitch=T.MathUtils.clamp(pitch-dy*.004*look.lookSensitivity*(look.invertY?-1:1),-1.4,1.4);});
const observer=new ResizeObserver(()=>{renderer.setSize(host.clientWidth,host.clientHeight);camera.aspect=host.clientWidth/host.clientHeight;camera.updateProjectionMatrix();districts?.resize(host.clientWidth,host.clientHeight);architecture.resize();});observer.observe(host);
const frameProfile={samples:0,frameMs:0,cpuMs:0,environmentMs:0,controlsMs:0,gameplayMs:0,actorsMs:0,visibilityMs:0,renderMs:0,drawCalls:0,triangles:0,renderPasses:0};
type FrameCosts=Omit<typeof frameProfile,'samples'>;
let performanceCapture:FrameCosts[]|null=null;
function recordFrame(values:FrameCosts){const weight=frameProfile.samples++<4?1:.12;for(const key of Object.keys(values) as (keyof typeof values)[])frameProfile[key]+=(values[key]-frameProfile[key])*weight;if(performanceCapture&&!document.hidden)performanceCapture.push(values);}
async function measurePerformance(durationMs=4000){
 if(performanceCapture)throw Error('已有性能采样正在进行');
 const frames:FrameCosts[]=[];performanceCapture=frames;
 let hiddenDuringCapture=document.hidden;
 const onVisibility=()=>{hiddenDuringCapture ||= document.hidden;};
 document.addEventListener('visibilitychange',onVisibility);
 try{await new Promise(resolve=>setTimeout(resolve,Math.max(1000,Math.min(10000,durationMs))));}
 finally{performanceCapture=null;document.removeEventListener('visibilitychange',onVisibility);}
 const costs:Record<string,{mean:number;p95:number;max:number}>={};
 for(const key of Object.keys(frameProfile).filter(k=>k!=='samples') as (keyof FrameCosts)[]){const values=frames.map(f=>f[key]).sort((a,b)=>a-b);costs[key]={mean:values.reduce((a,b)=>a+b,0)/(values.length||1),p95:values[Math.max(0,Math.ceil(values.length*.95)-1)]??0,max:values.at(-1)??0};}
 return {frames:frames.length,hiddenDuringCapture,visibility:document.visibilityState,costs,timing:'CPU submission time, not GPU duration; draw counts include all render passes'};
}
function render(t:number){if(disposed)return;frame=requestAnimationFrame(render);if(document.hidden||warmingShaders){last=t;frameLimiter.reset();return;}if(opening&&!filmTour){
 // The pixel orbit is decoded by the browser. Only the four startup probes
 // need the renderer while the menu covers the city.
 if(glazing.stats().captures<4)glazing.update(t);
 last=t;frameLimiter.reset();return;
}const pacedFrame=frameLimiter.advance(t);if(!pacedFrame)return;renderer.info.reset();const renderFrameStart=renderer.info.render.frame;const profileStart=performance.now(),profileInterval=pacedFrame.elapsedMs;life.setSignalTime(t/1000);hendersonWaterSculpture.update(t/1000);filmDetails.update(t/1000,weather.nightFactor,architecture.active,camera.position.y>180?1600:750);junctions.update(t/1000,architecture.active?architecture.camera:camera,driving.active&&!architecture.active);if(architecture.active){referenceStreetModels.updateNight(0);detail.updateNight(0);streetLampLighting?.update(0);life.setNightFactor(0);const atlasDt=Math.max(0,Math.min(profileInterval/1000,.05));last=t;architecture.update(atlasDt);chater.update(t/1000,architecture.camera);const illustrated=architecture.style==='illustration';life.update(atlasDt,architecture.target,null,architecture.camera,true);if(illustrated)architecture.animate(atlasDt);streetscape.update(architecture.camera.position,false,architecture.camera,false,illustrated);detail.update(architecture.camera.position,false,architecture.camera,false,illustrated);architecture.render();return;}const adaptiveRatio=gameSettings.quality==='auto'?quality.update(adaptiveFrameSample(profileInterval,gameSettings.frameRate),true):quality.ratio,ratio=gameSettings.quality==='auto'?Math.min(devicePixelRatio,adaptiveRatio):renderBudget.pixelRatio;if(ratio!==renderer.getPixelRatio())renderer.setPixelRatio(ratio);const driveDt=Math.max(0,Math.min(profileInterval/1000,.10)),dt=Math.min(driveDt,.05);last=t;const streetShadow=renderBudget.shadowSize>0&&!districts?.activeId&&Math.hypot(camera.position.x+2.31,camera.position.z-11.22)<3000&&camera.position.y-terrainHeight(environment,camera.position.x,camera.position.z)<130;sun.castShadow=streetShadow;if(streetShadow&&Math.hypot(camera.position.x-shadowX,camera.position.z-shadowZ)>6){shadowX=camera.position.x;shadowZ=camera.position.z;const sy=terrainHeight(environment,shadowX,shadowZ);sun.target.position.set(shadowX,sy,shadowZ);sun.position.set(shadowX-300,sy+525,shadowZ-262.5);sun.shadow.needsUpdate=true;}weather.update();referenceStreetModels.updateNight(weather.nightFactor);detail.updateNight(weather.nightFactor);nightLighting?.update(weather.nightFactor);streetLampLighting?.update(weather.nightFactor,camera.position);life.setNightFactor(weather.nightFactor);chater.update(t/1000,camera);player.setWaterAim(canSpray()||canFire());driving.setRoadGrip(weather.grip);glazing.update(t, false, driving.vehicle&&['harbourgt','mclaren','silverwedge'].includes(driving.vehicle.kind)?driving.vehicle.position:null,driving.active);const profileEnvironment=performance.now();meleePlay.update(dt);if(opening){driving.pauseAudio();updateOpeningCamera(dt);}else if(mapOpen||interfaceOpen||toyAlbumOpen){driving.pauseAudio();}else if(toys.active)toys.update(dt);else if(driving.active){if(playerStatus.health>0)driving.update(driveDt);else driving.pauseAudio();}else if(mode==='walk'){if(playerStatus.health>0)player.update(dt);}else{camera.rotation.set(pitch,yaw,0,'YXZ');const v=new T.Vector3(),forward=new T.Vector3(-Math.sin(yaw),Math.sin(pitch),-Math.cos(yaw)),right=new T.Vector3(Math.cos(yaw),0,-Math.sin(yaw));if(keys.has('w'))v.add(forward);if(keys.has('s'))v.sub(forward);if(keys.has('d'))v.add(right);if(keys.has('a'))v.sub(right);if(keys.has('e'))v.y++;if(keys.has('q'))v.y--;if(v.lengthSq())camera.position.add(v.normalize().multiplyScalar(dt*85*(keys.has('shift')?3:1)));camera.position.y=Math.max(.8,camera.position.y);}if(driving.vehicle?.kind==='scooter'){scooter.update(true);player.updateScooter(dt,scooter.grips);player.root.visible=driving.info().camera!=='车头';}else scooter.update();const effectsPaused=opening||mapOpen||interfaceOpen||toyAlbumOpen||playerStatus.health<=0,effectsDt=effectsPaused?0:driveDt;
 const effectCar=driving.vehicle?.kind==='teslaroadster'?driving.vehicle:null;
 roadsterJets.update(effectsDt,effectCar,!!effectCar&&!!effectCar.jetThrust);
 skidMarks.update(effectsDt,driving.vehicle,camera.position);
 const profileControls=performance.now();waterPlay.update(dt);pistolPlay.update(dt);police.update(dt);updatePlayerHealth(dt);pickups?.update(opening||mapOpen||interfaceOpen||toyAlbumOpen?0:dt,playEnabled()?player.position:null,!opening&&!architecture.active&&(!districts?.activeId||districts.activeId==='panorama'),camera.position); helicopter.update(mapOpen?0:dt,driving.vehicle?.kind==='helicopter');helicopter.setCockpit(driving.vehicle?.kind==='helicopter'&&driving.info().camera==='驾驶舱');if(driving.vehicle?.kind==='helicopter'){player.updatePilot(dt);player.root.visible=driving.info().camera!=='驾驶舱';}yacht.update(mapOpen?0:dt,t/1000);if(driving.vehicle?.kind==='yacht'){player.updateHelm(dt);player.root.visible=driving.info().camera!=='驾驶舱';}const profileGameplay=performance.now();if(districts?.activeId){districts.tick(dt,activityPaused||player.active);if(districts.activeId==='panorama'){life.update(dt,camera.position,walker(),camera);if(!toys.active)player.followPlatform();detail.update(camera.position,false,camera,driving.active||player.active&&!renderBudget.detailed);streetscape.update(camera.position,false,camera,driving.active||player.active&&!renderBudget.detailed);}districts.render();}else{life.update(dt,camera.position,walker(),camera);if(!toys.active)player.followPlatform();const profileActors=performance.now();detail.update(camera.position,false,camera,driving.active||player.active&&!renderBudget.detailed);streetscape.update(camera.position,false,camera,driving.active||player.active&&!renderBudget.detailed);const profileVisibility=performance.now();renderer.render(scene,camera);const profileEnd=performance.now();recordFrame({frameMs:profileInterval,cpuMs:profileEnd-profileStart,environmentMs:profileEnvironment-profileStart,controlsMs:profileControls-profileEnvironment,gameplayMs:profileGameplay-profileControls,actorsMs:profileActors-profileGameplay,visibilityMs:profileVisibility-profileActors,renderMs:profileEnd-profileVisibility,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,renderPasses:renderer.info.render.frame-renderFrameStart});}}
frame=requestAnimationFrame(render);
const visibility=()=>{last=performance.now();frameLimiter.reset();quality=createDrivingQuality(devicePixelRatio);keys.clear();if(document.hidden)driving.pauseAudio();};document.addEventListener('visibilitychange',visibility);
report(42,'正在加载中环及周边建筑街区');let tilesDone=0;
const queue=[...manifest.tiles].sort((a,b)=>a.x*a.x+a.z*a.z-b.x*b.x-b.z*b.z);async function worker(){while(queue.length&&!disposed){const tile=queue.shift()!;const response=await fetch('/city/'+tile.key+'.json',{cache:'no-store'});if(!response.ok)throw Error('街区加载失败');const rows=(await response.json() as Building[]).filter(b=>![91136,298811,298812,170201].includes(b.id));const referenceModels=referenceStreetModels.ingest(rows);if(referenceModels.length)city.add(...referenceModels);for(const b of rows)if([97328,97651,98561,78964].includes(b.id)){b.modelled=true;b.h=3.5;}for(const b of rows)if(b.id===26576){b.modelled=true;b.b=terrainHeight(environment,b.x,b.z)+.10;b.h=4.05;b.n='终审法院门房';b.en='Court Gatehouse';b.kind='court-gate';const model=buildCourtGatehouse(reflection.texture);model.position.set(b.x,b.b,b.z);const gate=collapse(model);gate.name='Court_photo_gatehouse';gate.userData.cityBuilding=true;gate.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=b.id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(b.id),1));}});city.add(gate);}for(const b of rows)if(CENTRAL_MTR_IDS.includes(b.id)){b.modelled=true;b.b=CENTRAL_MTR.base;b.h=CENTRAL_MTR.height;b.n='港铁中环站入口';b.kind='central-mtr';if(b.id===97331){const entrance=buildCentralMTREntrance(reflection.texture);entrance.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=b.id;o.castShadow=o.receiveShadow=true;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(b.id),1));}});city.add(entrance);}}for(const b of rows)if(CHATER_SHAFT_IDS.includes(b.id)){
 const texture=await chaterShaftPhoto();if(disposed)return;
 const top=b.b+b.h;b.modelled=true;b.b=CHATER_SHAFT_BASE;b.h=top-b.b;b.n='遮打花园通风构筑物';b.kind='chater-vent';
 const shaft=buildChaterVentShaft(b.id,texture);shaft.position.set(b.x,b.b,b.z);shaft.rotation.y=-.278;shaft.userData.cityBuilding=true;
 shaft.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=b.id;o.castShadow=o.receiveShadow=true;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(b.id),1));}});city.add(shaft);
 }if(disposed)return;for(const b of rows)if(b.q!=='official'&&!b.modelled)b.b=terrainHeight(environment,b.x,b.z);records.push(...rows);rows.forEach(indexBuilding);const visibleRows=rows.filter(b=>!filmPierIds.has(b.id));detail.ingest(visibleRows);detail.addBuildings(visibleRows);const group=buildingsMesh(visibleRows,materials,detail.styleFootprint);group.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;o.receiveShadow=true;}});group.name='Block_'+tile.key;group.userData.cityBuilding=true;city.add(group);invalidateTrafficGeometry();loaded+=rows.length;report(42+42*(++tilesDone)/manifest.tiles.length,'正在加载建筑街区 · '+tilesDone+'/'+manifest.tiles.length+' · '+loaded.toLocaleString()+' 栋');await new Promise(resolve=>setTimeout(resolve,0));}}
const loading=Promise.all([worker(),worker()]).then(async()=>{if(!disposed){report(84,'正在细化立面、入口与街道设施');await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));detail.finish();buildingLayout.restore();invalidateTrafficGeometry();detail.update(camera.position,true,camera);for(const root of city.children)if(root!==life.root&&root!==player.root&&root!==yacht.root&&root!==helicopter.root&&root!==scooter.root&&root!==police.root&&root!==roadsterJets.root&&root!==skidMarks.root)freezeStaticTransforms(root);glazing.initialise();poolReflection=createPoolReflection(scene,city,'Ornamental_pool_water',['Statue_Square_south_water']);chaterReflection=createPoolReflection(scene,city,'Chater_Garden_reflective_water',['Chater_Garden_west_water']);life.refineCentralSurfaces(detail.transportHeight);life.setPedestrianGround((x,y,z)=>{const park=chater.height(x,z,y)??statueSquare.height(x,z);if(park!==undefined)return park;const h=buildingLayout.inverse('henderson',x,z),floor=hendersonGround.height(h.x,h.z,y);return floor===undefined?(renderedPavement.height(x,z,y)??renderedRoad.height(x,z,y)??correctedGround(x,z,detail.ground(x,z,y))):Math.max(floor,hendersonPodium.height(h.x,h.z,y)??-Infinity,hendersonAccess.height(h.x,h.z,y)??-Infinity);});life.setPedestrianRecoveryClear((x,y,z)=>playerClear(x,z,y+.85));life.setPedestrianClear((x,y,z)=>{if(inStatueSquareGarden(x,z))return statueSquare.canWalk(x,z)&&Math.abs((statueSquare.height(x,z)??y)-y)<.42;if(inChaterGarden(x,z))return chater.canWalk(x,z,y+.85)&&Math.abs((chater.height(x,z,y)??y)-y)<.42;const ground=terrainHeight(environment,x,z),h=buildingLayout.inverse('henderson',x,z),floor=Math.max(correctedGround(x,z,detail.ground(x,z,y)),hendersonAccess.height(h.x,h.z,y)??-Infinity);if(!playerClear(x,z,y+.85)||Math.abs(floor-y)>.42||(y<ground+1.2&&hendersonAccess.onRoad(h.x,h.z)))return false;for(const r of driveCells.get(Math.floor(x/50)+'_'+Math.floor(z/50))||[]){const dx=r.b[0]-r.a[0],dz=r.b[2]-r.a[2],t=T.MathUtils.clamp(((x-r.a[0])*dx+(z-r.a[2])*dz)/(dx*dx+dz*dz||1),0,1);if(Math.abs(y-T.MathUtils.lerp(r.a[1],r.b[1],t))<1.2&&Math.hypot(x-r.a[0]-dx*t,z-r.a[2]-dz*t)<r.width/2+.35)return false;}return true;});report(88,'正在连接道路、过街路口与行人路线');await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
const crossing=createIndexedCrossings(junctionData);
const roaming=createCityRoaming(environment.roads,activityData.walks,junctionData,roadFootprint,(x,y,z)=>playerClear(x,z,y+.85)&&(renderedRoad.height(x,z,y)===undefined||crossing(x,y,z)));
invalidateRoutes=()=>roaming.invalidate();
const routing=life.connectRoaming(roaming);city.userData.routing=routing;
life.setPedestrianClear((x,y,z)=>playerClear(x,z,y+.85)&&(renderedRoad.height(x,z,y)===undefined||crossing(x,y,z)));
// Fixed supply on the covered pedestrian gallery, three metres along the deck from its entry.
const galleryPistol=hendersonFloorPoint(-16.55,5,3);
pickups=createCityPickups({seeds:[{kind:'pistol',x:galleryPistol.x,y:galleryPistol.y,z:galleryPistol.z},...cityPickupSeeds(activityData.walks,playerClear)],ground:playerGround,clear:playerClear,collect:collectPickup});scene.add(pickups.root);pickups.root.visible=false;
report(91,'正在生成玻璃幕墙环境');
// Wait for the final city environment, then compile both street-shadow variants
// before enabling driving. Otherwise first entry into a new street can block for seconds.
while(!disposed&&glazing.stats().captures<4){report(91+glazing.stats().captures,'正在生成玻璃幕墙环境 · '+glazing.stats().captures+'/4');await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));}
if(disposed)return;
streetLampLighting=createStreetLampLighting(detail.lampPlacements,(x,z,g)=>Math.max(renderedPavement.height(x,z,g)??g,renderedRoad.height(x,z,g)??g));city.add(streetLampLighting.root);streetLampLighting.update(weather.nightFactor,camera.position);
nightLighting=createNightLighting(city);filmDetails.finish(city,records);nightLighting.update(weather.nightFactor);life.setNightFactor(weather.nightFactor);
report(95,'正在编译光照、阴影与城市材质');await new Promise<void>(resolve=>requestAnimationFrame(()=>resolve()));
warmingShaders=true;const savedShadow=sun.castShadow;
try{sun.castShadow=true;await renderer.compileAsync(scene,camera);report(97,'正在编译远景材质');sun.castShadow=false;await renderer.compileAsync(scene,camera);}
finally{sun.castShadow=savedShadow;warmingShaders=false;last=performance.now();frameLimiter.reset();quality=createDrivingQuality(devicePixelRatio);}
if(disposed)return;
report(99,'正在加载角色与交互装备');await player.initialReady;
if(opening){weather.setEnabled(true);weather.setDusk(presentation.time!=='day');if(presentation.time==='night')weather.setHour(21);updateOpeningCamera(0);}else{startStreetVisit();weather.reset();weather.setEnabled(true);}
report(100,'中环街区已就绪');
status(`中环 1 km 已细化 · ${detail.stats().buildings.toLocaleString()} 个建筑构件 · ${detail.stats().entrances} 处入口`);}}).catch(e=>{status(e.message);throw e;});
async function exportGLB(all=false,landmark:'ifc'|'boc'|'hsbc'|'hkcec'|'ckc'|'plaza'|'wheel'='ifc'){await loading;const target=all?(districts?.activeId&&districts.activeId!=='panorama'?districts.exportRoot():city):landmark==='boc'?boc:landmark==='hsbc'?hsbc:landmark==='hkcec'?hkcec:landmark==='ckc'?ckc:landmark==='plaza'?plaza:landmark==='wheel'?wheel:ifc;let data:ArrayBuffer|object;if(all){life.setExporting(true);streetscape.setExporting(true);detail.setExporting(true);}try{data=await new GLTFExporter().parseAsync(target,{binary:true});}finally{if(all){life.setExporting(false);streetscape.setExporting(false);detail.setExporting(false);}}if(!(data instanceof ArrayBuffer))throw Error('导出失败');const url=URL.createObjectURL(new Blob([data],{type:'model/gltf-binary'}));const a=document.createElement('a');a.href=url;a.download=all?(districts?.activeId?'hong-kong-'+districts.activeId+'.glb':'central-5000m.glb'):landmark==='boc'?'bank-of-china-tower.glb':landmark==='hsbc'?'hsbc-main-building.glb':landmark==='hkcec'?'hong-kong-convention-exhibition-centre.glb':landmark==='ckc'?'cheung-kong-center.glb':landmark==='wheel'?'hong-kong-observation-wheel.glb':landmark==='plaza'?'central-plaza-hong-kong.glb':'two-ifc-parametric.glb';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return data.byteLength;}
const dialoguePoint=new T.Vector3();
function dialogueState(){if(opening||interfaceOpen||mapOpen||mode!=='walk'||driving.active||architecture.active)return [];return life.dialogueBubbles().flatMap(b=>{dialoguePoint.set(...b.position).project(camera);if(dialoguePoint.z< -1||dialoguePoint.z>1||Math.abs(dialoguePoint.x)>.94||Math.abs(dialoguePoint.y)>.88)return [];return [{id:b.id,text:b.text,x:(dialoguePoint.x+1)/2,y:(1-dialoguePoint.y)/2}];});}
return {setFilmTour,dialogueState,measurePerformance,setGameSettings,getGameSettings:()=>({...gameSettings}),getFrameRate:()=>frameLimiter.fps,renderCharacterPreview,setOpening,startExperience,setPresentation,getPresentation:()=>({...presentation}),setCharacter:(id:CharacterId)=>player.setCharacter(id),toyState(){return {...toys.state(),weapon:selectedWeapon,available:player.active&&!driving.active&&!architecture.active&&(!districts?.activeId||districts.activeId==='panorama'),blocked:!toyEnabled()};},activateToy,exitToy,toggleToyView:toys.toggleView,setPhotoAspect:toys.setAspect,recoverToy:toys.recover,takePhoto(){return toys.capture(weather.snapshot().time);},setToyAlbumOpen(open:boolean){toyAlbumOpen=open;pistolPlay.stop();keys.clear();player.setInputEnabled(!toys.active&&toyEnabled());},hudState(){return {...playerStatus,time:weather.snapshot().time,weapon:selectedWeapon,...waterPlay.state(),...pistolPlay.state(),canMelee:canMelee(),...meleePlay.state(),pickupMessage:performance.now()<pickupMessageUntil?pickupMessage:'',pickupHint:nearestPickupHint()};},setSpraying:waterPlay.setSpraying,attack:meleePlay.attack,captureLook(){if(driving.active)driving.captureLook();else player.captureLook();},setFiring:pistolPlay.setFiring,cycleWeapon,setInterfaceOpen(value:boolean){interfaceOpen=value;waterPlay.stop();pistolPlay.stop();meleePlay.stop();player.idle(0);driving.setInputEnabled(!opening&&!mapOpen&&!value);player.setInputEnabled(!opening&&!mapOpen&&!interfaceOpen&&!toys.active&&!toyAlbumOpen);keys.clear();},architecture,setArchitectureMode,setNight(){if(districts?.activeId)leaveDistrict();weather.setHour(21);glazing.invalidate();},setDusk(value:boolean){if(districts?.activeId)leaveDistrict();weather.setDusk(value);glazing.invalidate();},manifest,loading,startDriving,visitHelipad,returnHelicopter,visitYachtDock,returnYachtToDock,setMapOpen,toggleEngineAudio:()=>driving.toggleAudio(),cycleDriveView:()=>driving.cycleView(),navigationData:()=>({roads:navigation.roads,land:navigation.land,destinations:navigation.destinations}),navigationState(){const p=navigationPosition();navigation.update(p.x,p.y,p.z);return {...navigation.state(),x:p.x,z:p.z,heading:driving.vehicle?.yaw??player.info().heading,inArea:inPlayArea(p.x,p.z)};},selectDestination(id:string|null){const p=navigationPosition();navigation.select(id,p.x,p.y,p.z);},interactVehicle,drivingState,drawMinimap(canvas:HTMLCanvasElement){if(toys.mode==='rc')return minimap.draw(canvas,{x:toys.position.x,z:toys.position.z,heading:toys.heading});if(driving.active){const v=driving.vehicle!;return minimap.draw(canvas,{x:v.position.x,z:v.position.z,heading:v.yaw,route:['yacht','helicopter'].includes(v.kind)?undefined:navigation.state().path,aircraft:v.kind==='helicopter',marine:v.kind==='yacht',dock:v.kind==='helicopter'?[helicopter.home.x,helicopter.home.z]:[yacht.boarding.x,yacht.boarding.z]});}if(!player.active)return null;const d=districts?.activeId;return minimap.draw(canvas,{x:player.position.x,z:player.position.z,heading:player.info().heading,route:navigation.state().path,reference:d&&d!=='panorama'?(d==='kennedy'?'坚尼地城参考街景':'中环参考街景'):undefined});},updateBOC(input:unknown){const savedLayout=buildingLayout.get(bocRecord.id);buildingLayout.reset(bocRecord.id);bocParams=validateBOC(input);bocSite=bocSiteSurface({x:bocRecord.x,z:bocRecord.z,base:bocRecord.b,yaw:bocSiteYaw(bocRect)},bocParams.width);city.remove(boc);release(boc);const b=manifest.landmarks.find(b=>b.kind==='boc')!;const model=buildBOC(bocParams);model.position.set(b.x,b.b,b.z);const rect=b.rect!;model.rotation.y=bocSiteYaw(rect);boc=collapse(model);boc.userData.cityBuilding=true;boc.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=b.id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(b.id),1));}});boc.traverse(o=>{if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)o.material.envMap=reflection.texture;});city.add(boc);freezeStaticTransforms(boc);glazing.upgrade(boc);buildingLayout.forget(bocRecord.id);buildingLayout.apply(bocRecord.id,savedLayout);nightLighting?.refresh(boc);invalidateTrafficGeometry();return {...bocParams};},visit,visitHendersonLevel,visitCentral,visitFilmDistrict,setMode,activityView(kind:'street'|'harbour'){leaveDistrict();const v=life.viewpoint(kind);setMode('fly');camera.position.copy(v.position);controls.target.copy(v.target);controls.update();orient();},setActivityPaused(value:boolean){activityPaused=value;return life.setPaused(value);},key(k:string,on:boolean){if(playerStatus.health<=0)return;if(k.toLowerCase()==='f'){if(on)interactVehicle();return;}keys[on?'add':'delete'](k.toLowerCase());},info(){return {opening,presentation:{...presentation},settings:{...gameSettings},frameRate:frameLimiter.fps,renderBudget:{...renderBudget},weather:weather.snapshot(),player:player.info(),driving:driving.info(),parameters:{...params},mode,district:districts?.activeId||null,loadedBuildings:loaded,radius:manifest.radius,activity:life.stats(),gameplay:{...playerStatus,police:police.stats(),melee:meleePlay.state(),...pistolPlay.debug(),pickups:pickups?.stats()},streetscape:streetscape.stats(),centralDetail:detail.stats(),streetGrade:{queensway:queenswayGrade,edges:flushStreetEdges},junctions:junctions.stats,glazing:glazing.stats(),nightLighting:nightLighting?.stats(),streetLights:streetLampLighting?.stats(),vehicleLights:life.nightLightStats(),skidMarks:skidMarks.stats(),water:{reflectionEnabled:false,pools:[poolReflection?.stats(),chaterReflection?.stats()]},camera:camera.position.toArray(),frameProfile:{...frameProfile},trafficStaticClear:trafficStaticClear.stats(),renderScale:renderer.getPixelRatio(),renderAudit:auditSceneRender(scene,camera),renderedTriangles:renderer.info.render.triangles,drawCalls:renderer.info.render.calls};},update(input:unknown){const record=manifest.landmarks.find(b=>b.kind==='ifc')!,savedLayout=buildingLayout.get(record.id);buildingLayout.reset(record.id);params=validate(input);city.remove(ifc);release(ifc);const b=manifest.landmarks.find(b=>b.kind==='ifc')!;const model=buildIFC(params);model.position.set(b.x,5.8,b.z);ifc=collapse(model);ifc.userData.cityBuilding=true;ifc.traverse(o=>{if(o instanceof T.Mesh){o.userData.sourceBuildingId=b.id;o.geometry.setAttribute('architectureId',new T.Float32BufferAttribute(new Float32Array(o.geometry.getAttribute('position').count).fill(b.id),1));}});city.add(ifc);freezeStaticTransforms(ifc);glazing.upgrade(ifc);buildingLayout.forget(record.id);buildingLayout.apply(record.id,savedLayout);nightLighting?.refresh(ifc);invalidateTrafficGeometry();return {...params};},resetView:()=>visit('overview'),exportGLB,dispose(){host.classList.remove('arrest-scene');signTexture.dispose();roadsterJets.root.removeFromParent();roadsterJets.dispose();skidMarks.dispose();pickups?.dispose();pistolPlay.dispose();meleePlay.dispose();police.dispose();toys.dispose();waterPlay.dispose();renderer.domElement.removeEventListener('wheel',weaponWheel,true);poolReflection?.dispose();chaterReflection?.dispose();chater.dispose();architecture.dispose();junctions.dispose();flyLook.dispose();scooter.dispose();helicopter.dispose();yacht.dispose();nightLighting?.dispose();streetLampLighting?.dispose();life.disposeNightLights();glazing.dispose();weather.dispose();driving.dispose();player.dispose();detail.dispose();disposed=true;districtRequest++;districts?.dispose();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);observer.disconnect();controls.dispose();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);release(scene);reflection.dispose();textures.forEach(t=>t.dispose());renderer.dispose();renderer.domElement.remove();}};
}
export type World=Awaited<ReturnType<typeof createWorld>>;
