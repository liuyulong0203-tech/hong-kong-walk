import * as THREE from 'three';
import { createCentralScenes } from './central-scenes-v2';
import { createKennedyScene } from './kennedy-v2';
import {overlapsWalker,type StreetBody} from './walk-collision';

export type FilmDistrictId='intersection'|'tram'|'bridge'|'busstop'|'tropical'|'luxury'|'stairs'|'kennedy'|'panorama';
type Sizable={setSize?:(width:number,height:number)=>void;resize?:(width:number,height:number)=>void};
type CentralSet=ReturnType<typeof createCentralScenes>&Sizable&{dispose?:()=>void};
type KennedySet=ReturnType<typeof createKennedyScene>&Sizable;
export type FilmDistrict={
  enter:(id:FilmDistrictId)=>void;
  leave:()=>void;
  tick:(dt:number,paused?:boolean)=>void;
  render:()=>void;
  resize:(width:number,height:number)=>void;
  ground:(x:number,z:number)=>number;
  canWalk:(x:number,z:number)=>boolean;
  canOccupyPlayer:(x:number,y:number,z:number)=>boolean;
  /** Actual active scene, suitable as the input to the host's exporter. */
  exportRoot:()=>THREE.Scene;
  readonly activeId:FilmDistrictId|null;
  dispose:()=>void;
};
const IDS=new Set<FilmDistrictId>(['intersection','tram','bridge','busstop','tropical','luxury','stairs','kennedy','panorama']);
type CameraState={position:THREE.Vector3;quaternion:THREE.Quaternion;up:THREE.Vector3;
  fov:number;aspect:number;near:number;far:number;zoom:number;
  projection:THREE.Matrix4;projectionInverse:THREE.Matrix4};
function cameraState():CameraState{return{position:new THREE.Vector3(),quaternion:new THREE.Quaternion(),up:new THREE.Vector3(),
  fov:50,aspect:1,near:.1,far:2000,zoom:1,projection:new THREE.Matrix4(),projectionInverse:new THREE.Matrix4()};}
function rememberCamera(camera:THREE.PerspectiveCamera,state:CameraState){
  state.position.copy(camera.position);state.quaternion.copy(camera.quaternion);state.up.copy(camera.up);
  state.fov=camera.fov;state.aspect=camera.aspect;state.near=camera.near;state.far=camera.far;state.zoom=camera.zoom;
  state.projection.copy(camera.projectionMatrix);state.projectionInverse.copy(camera.projectionMatrixInverse);
}
function restoreCamera(camera:THREE.PerspectiveCamera,state:CameraState){
  camera.position.copy(state.position);camera.quaternion.copy(state.quaternion);camera.up.copy(state.up);
  camera.fov=state.fov;camera.aspect=state.aspect;camera.near=state.near;camera.far=state.far;camera.zoom=state.zoom;
  camera.projectionMatrix.copy(state.projection);camera.projectionMatrixInverse.copy(state.projectionInverse);
  camera.updateMatrix();camera.updateMatrixWorld(true);
}
type Resources={geometries:Set<THREE.BufferGeometry>;materials:Set<THREE.Material>;textures:Set<THREE.Texture>};
function resources():Resources{return{geometries:new Set(),materials:new Set(),textures:new Set()};}
function texturesIn(value:unknown,target:Set<THREE.Texture>,depth=0){
  if(!value||depth>3)return;
  if((value as THREE.Texture).isTexture){target.add(value as THREE.Texture);return;}
  if(Array.isArray(value)){for(const item of value)texturesIn(item,target,depth+1);return;}
  if(typeof value==='object'&&'value' in value)texturesIn((value as {value:unknown}).value,target,depth+1);
}
function collectResources(root:THREE.Object3D,result:Resources){
  root.traverse(object=>{
    const renderable=object as THREE.Mesh;
    if(renderable.geometry?.isBufferGeometry)result.geometries.add(renderable.geometry);
    const list=renderable.material?(Array.isArray(renderable.material)?renderable.material:[renderable.material]):[];
    for(const material of list){
      if(result.materials.has(material))continue;result.materials.add(material);
      for(const value of Object.values(material))texturesIn(value,result.textures);
      const uniforms=(material as THREE.ShaderMaterial).uniforms;
      if(uniforms)for(const uniform of Object.values(uniforms))texturesIn(uniform,result.textures);
    }
  });
  if((root as THREE.Scene).isScene){const scene=root as THREE.Scene;texturesIn(scene.environment,result.textures);texturesIn(scene.background,result.textures);}
}

/** The adapter owns independent street/Kennedy sets. cityScene and its resources
 * remain host-owned. No scenes are constructed until their first enter().
 * Panorama uses the existing daytime city without changing its lights/materials.
 * Add setSize(w,h) to the Kennedy factory result to forward composer resizing.
 */
export function createFilmDistrict(renderer:THREE.WebGLRenderer,camera:THREE.PerspectiveCamera,
  environmentTexture:THREE.Texture,cityScene:THREE.Scene):FilmDistrict{
  let central:CentralSet|null=null,kennedy:KennedySet|null=null;
  let active:FilmDistrictId|null=null,simulationTime=3,disposed=false;
  const size=renderer.getSize(new THREE.Vector2());let width=Math.max(1,size.x),height=Math.max(1,size.y),resizeVersion=0,savedResizeVersion=0;
  const movingCamera=cameraState(),cityCamera=cameraState();let cityCameraSaved=false;
  const assertAlive=()=>{if(disposed)throw new Error('This FilmDistrict has been disposed.');};
  function fit(set:Sizable){if(set.setSize)set.setSize(width,height);else if(set.resize)set.resize(width,height);}
  function centralSet(){
    if(!central){
      central=createCentralScenes(renderer,camera,environmentTexture);
      central.scene.traverse(object=>{
        const light=object as THREE.DirectionalLight;
        if(light.isLight&&light.castShadow&&light.shadow){light.shadow.mapSize.set(2048,2048);light.shadow.needsUpdate=true;}
      });
      fit(central);
    }
    return central;
  }
  function kennedySet(){if(!kennedy){kennedy=createKennedyScene(renderer,camera);fit(kennedy);}return kennedy;}
  function updateSet(){
    if(active==='kennedy')kennedy!.update(simulationTime);
    else if(active&&active!=='panorama')central!.update(active,simulationTime);
  }
  function enter(id:FilmDistrictId){
    assertAlive();if(!IDS.has(id))throw new Error(`Unknown film district: ${id}`);
    if(!active){rememberCamera(camera,cityCamera);cityCameraSaved=true;savedResizeVersion=resizeVersion;}
    if(id==='kennedy')kennedySet();else if(id!=='panorama')centralSet();
    active=id;simulationTime=3;
    if(id==='panorama'){
      camera.fov=47;camera.position.set(1800,1100,-2600);
      camera.lookAt(80,120,-150);camera.updateProjectionMatrix();
    }else updateSet();
  }
  function leave(){
    active=null;simulationTime=3;
    if(cityCameraSaved){
      restoreCamera(camera,cityCamera);
      if(savedResizeVersion!==resizeVersion){camera.aspect=width/height;camera.updateProjectionMatrix();}
      cityCameraSaved=false;
    }
  }
  function tick(dt:number,paused=false){
    // The host's normal city loop owns panorama simulation and camera controls.
    if(disposed||!active||paused||active==='panorama')return;
    if(Number.isFinite(dt)&&dt>0)simulationTime=(simulationTime+dt)%6;
    rememberCamera(camera,movingCamera);
    try{updateSet();}finally{restoreCamera(camera,movingCamera);}
  }
  function render(){
    if(disposed)return;
    const enabled=renderer.shadowMap.enabled,type=renderer.shadowMap.type;
    try{
      if(active==='kennedy')kennedy!.render();
      else if(active&&active!=='panorama'){renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.render(central!.scene,camera);}
      else renderer.render(cityScene,camera);
    }finally{renderer.shadowMap.enabled=enabled;renderer.shadowMap.type=type;}
  }
  function resize(w:number,h:number){
    if(disposed||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
    width=Math.max(1,Math.floor(w));height=Math.max(1,Math.floor(h));resizeVersion++;
    if(central)fit(central);if(kennedy)fit(kennedy);
    camera.aspect=width/height;camera.updateProjectionMatrix();
    // renderer.setSize stays host-owned so this adapter cannot resize another view.
  }
  const bridgeStairs=(x:number,z:number)=>Math.abs(Math.abs(x)-17.6)<=.96&&z>=148.34&&z<=163.41;
  const hillStairs=(x:number,z:number)=>x>=21.81&&x<=36.25&&z>=125.5&&z<=134.5;
  const bridgeDeck=(x:number,z:number)=>Math.abs(x)<=22&&z>=162&&z<=168;
  function centralGround(x:number,z:number){
    if(hillStairs(x,z))return .2+Math.min(37,Math.max(0,Math.floor((x-21.81)/.38)))*.19;
    // Check flights before the broad deck domain: the upper flight lies beneath
    // its front edge and must climb all the way to 7.8, without an early jump.
    if(bridgeStairs(x,z)){
      if(z<154.735)return Math.min(20,Math.max(1,Math.floor((z-148.335)/.32)+1))*.195;
      if(z<156.735)return 3.9;
      return 3.9+Math.min(20,Math.max(1,Math.floor((z-156.735)/.32)+1))*.195;
    }
    if(bridgeDeck(x,z))return 7.8;
    const sidewalk=Math.abs(x)>=14.2&&Math.abs(x)<=20&&Math.abs(z)>14&&Math.abs(z-130)>14;
    return sidewalk?.2:0;
  }
  function ground(x:number,z:number){
    if(!Number.isFinite(x)||!Number.isFinite(z)||!active)return 0;
    // Deliberate placeholder: the host dispatches panorama to real city terrain.
    if(active==='panorama')return 0;
    if(active==='kennedy')return 2+Math.max(0,190-z)*.012+(Math.abs(x)>=8.1?.16:0);
    return centralGround(x,z);
  }
  function canWalk(x:number,z:number){
    if(!active||!Number.isFinite(x)||!Number.isFinite(z))return false;
    if(active==='panorama')return false; // Host must supply city land/water collision.
    if(active==='kennedy')return Math.abs(x)<10.5&&z>=-5&&z<=207;
    if(hillStairs(x,z)||bridgeStairs(x,z)||bridgeDeck(x,z))return true;
    const mainStreet=Math.abs(x)<=20&&z>=-135&&z<=276;
    const crossStreet=Math.abs(x)<=120&&(Math.abs(z)<=14||Math.abs(z-130)<=14);
    return mainStreet||crossStreet;
  }
  function exportRoot(){return active==='kennedy'?kennedy!.scene:active&&active!=='panorama'?central!.scene:cityScene;}
  const collisionRoots=new WeakMap<THREE.Scene,THREE.Group[]>();
  function canOccupyPlayer(x:number,y:number,z:number){
    if(!active||active==='panorama')return true;let clear=true;const p=new THREE.Vector3(),q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),scene=exportRoot();let roots=collisionRoots.get(scene);if(!roots){roots=[];scene.traverse(o=>{if(o instanceof THREE.Group&&(o.userData.kind||o.name.startsWith('street-adult')||o.name.startsWith('film-')))roots!.push(o);});collisionRoots.set(scene,roots);}
    roots.forEach(o=>{if(!clear||!o.visible)return;const kind=o.userData.kind||o.name.replace(/^film-/,'');const person=kind==='pedestrian'||o.name.startsWith('street-adult');const vehicle=['sedan','taxi','suv','bus','tram','ferrari','porsche'].includes(kind);if(!person&&!vehicle)return;for(let n:THREE.Object3D|null=o.parent;n;n=n.parent)if(!n.visible)return;
      o.getWorldPosition(p);if(Math.hypot(x-p.x,z-p.z)>15)return;o.getWorldQuaternion(q);e.setFromQuaternion(q,'YXZ');o.getWorldScale(s);const dim=o.userData.nominalDimensions;const body:StreetBody={x:p.x,y:p.y,z:p.z,yaw:e.y,width:(person?.95:(dim?.width||o.userData.nominalBodyWidth||2.5)+.3)*s.x,length:(person?.9:dim?.length||o.userData.nominalBodyLength||(kind==='bus'?12:kind==='tram'?9.7:5))*s.z,height:(person?1.9:dim?.height||o.userData.nominalRoofHeight||(kind==='bus'||kind==='tram'?4.8:2.2))*s.y,round:!!person};if(overlapsWalker(body,{x,y,z},.04))clear=false;
    });return clear;
  }
  function dispose(){
    if(disposed)return;leave();
    // Collect protections at disposal time: the host can have added city objects
    // after adapter construction. Shared factory caches are protected by identity.
    const protectedResources=resources(),owned=resources();collectResources(cityScene,protectedResources);
    protectedResources.textures.add(environmentTexture);
    for(const set of [central,kennedy])if(set)collectResources(set.scene,owned);
    central?.dispose?.();kennedy?.dispose?.();
    for(const texture of owned.textures)if(!protectedResources.textures.has(texture))texture.dispose();
    for(const material of owned.materials)if(!protectedResources.materials.has(material))material.dispose();
    for(const geometry of owned.geometries)if(!protectedResources.geometries.has(geometry))geometry.dispose();
    for(const set of [central,kennedy])if(set){
      set.scene.traverse(object=>{const light=object as THREE.DirectionalLight;if(light.isLight&&light.shadow)light.shadow.dispose();});
      set.scene.clear();
    }
    // Panorama and all shared city resources remain owned by the host.
    central=null;kennedy=null;disposed=true;
  }
  return{enter,leave,tick,render,resize,ground,canWalk,canOccupyPlayer,exportRoot,dispose,get activeId(){return active;}};
}
