import {bocGlazingShader} from './boc-glazing';
import * as T from 'three';

const CENTER=new T.Vector2(-2.31,11.22),RADIUS=1500;
/** Local environment probes: real scene silhouettes, never a painted reflection on the facade. */
export function createCityGlazing(renderer:T.WebGLRenderer,scene:T.Scene,city:T.Group){
 const capture=new T.Scene(),pmrem=new T.PMREMGenerator(renderer),owned=new Set<T.Material>();
 const probes=[[-425,42,217],[275,65,540],[0,90,-180],[299,13.8,565],[14,14,604],[536,62,721]].map(p=>{
  const cube=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const camera=new T.CubeCamera(p[1]<20?.12:.8,21000,cube);camera.position.set(...p as [number,number,number]);
  return {camera,cube,filtered:null as T.WebGLRenderTarget|null,materials:new Set<T.MeshStandardMaterial>()};
 });
 const variants=new Map<string,T.MeshPhysicalMaterial>();let ready=false,pending=0,last=-Infinity,count=0;
 const vehicleMaterials=new Set<T.MeshStandardMaterial>();
 let captureFace=-1,faceTime=-Infinity,vehicleProbe=1;
 const center=new T.Vector3();
 function upgrade(root:T.Object3D){
  root.updateWorldMatrix(true,true);
  root.traverse(o=>{if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
   const original=o.material as T.MeshStandardMaterial;
   // Detailed street atlases already contain their glass/wall split and colour.
   // Never repaint those panes with the legacy fixed 4-by-4 blue-glass mask.
   if(!original.isMeshStandardMaterial||original.userData.cityGlazing||original.userData.preserveOptics||original.userData.hkFacadeAtlas)return;
   const facade=original.name.startsWith('Central_facade_'),glazing=original.name.includes('Glass')||original.name==='Recessed_shop_glass';
   if(!facade&&!glazing)return;
   o.geometry.computeBoundingSphere();center.copy(o.geometry.boundingSphere!.center).applyMatrix4(o.matrixWorld);
   if(Math.hypot(center.x-CENTER.x,center.z-CENTER.y)>RADIUS+o.geometry.boundingSphere!.radius)return;
   let pi=0,best=Infinity;probes.slice(0,3).forEach((p,i)=>{const d=(p.camera.position.x-center.x)**2+(p.camera.position.z-center.z)**2;if(d<best){best=d;pi=i;}});
   const key=original.uuid+'/'+pi;let m=variants.get(key);
   if(!m){
    m=new T.MeshPhysicalMaterial();T.MeshStandardMaterial.prototype.copy.call(m,original);
    m.name=original.name+'_Local_PBR';m.userData.cityGlazing=true;m.clearcoat=1;m.clearcoatRoughness=.065;m.ior=1.52;m.specularIntensity=1;m.envMapIntensity=1.5;
    // No transparent shell over an opaque duplicate: coated office glazing remains depth-writing.
    m.transmission=0;m.envMap=probes[pi].filtered?.texture??original.envMap;
    const kind=facade?original.name.split('_')[2]:'landmark';
    const tint=original.color.clone();if(kind!=='landmark'||(tint.b>tint.r*.95))tint.set(0x9baeb8);
    m.onBeforeCompile=shader=>{
     shader.uniforms.glazingTint={value:tint};
     const hasUv=facade;
     shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 glazingWorld;'+(hasUv?'varying vec2 glazingUV;':''));
     shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nglazingWorld=(modelMatrix*vec4(position,1.)).xyz;'+(hasUv?'glazingUV=uv;':''));
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 glazingTint;varying vec3 glazingWorld;'+(hasUv?'varying vec2 glazingUV;':''));
     let mask=original.userData.bocPaneGrid?'float pane=1.-bocGrid;':'float pane=1.;';
     if(facade){const gap=kind==='glass'?.035:kind==='old'?.19:.145;
      mask=`vec2 cell=fract(glazingUV*4.);vec2 aa=max(fwidth(glazingUV*4.),vec2(.001));float pane=smoothstep(${gap},${gap}+aa.x,cell.x)*(1.-smoothstep(${1-gap}-aa.x,${1-gap},cell.x))*smoothstep(.11,.11+aa.y,cell.y)*(1.-smoothstep(.85-aa.y,.85,cell.y));pane*=smoothstep(.012,.025,abs(cell.x-.5));`;
      if(kind==='porthole')mask='vec2 cell=fract(glazingUV*4.);float pane=1.-smoothstep(.235,.25,length(cell-vec2(.5,.48)));';
     }else if(original.map)mask='float pane=smoothstep(.06,.20,dot(texture2D(map,vMapUv).rgb,vec3(.2126,.7152,.0722)));';
     shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\n${mask}\nfloat localGlass=pane*(1.-smoothstep(1475.,1500.,length(glazingWorld.xz-vec2(-2.31,11.22))));diffuseColor.rgb=mix(diffuseColor.rgb,glazingTint,localGlass);`);
     shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.055,localGlass);');
     shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(metalnessFactor,.58,localGlass);');
     shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat*=localGlass;');
     if(original.userData.bocPaneGrid)bocGlazingShader(shader);
    };
    m.customProgramCacheKey=()=>`city-glazing-v1-${kind}-${!!original.map}-${!!original.userData.bocPaneGrid}`;
    variants.set(key,m);probes[pi].materials.add(m);owned.add(m);count++;
   }
   o.material=m;
  });
 }
 function initialise(){
  // Reflection-only copies share geometry, but use matte materials to prevent recursive feedback.
  const proxyMats=new Map<T.Material,T.Material>();
  for(const group of city.children){if(!group.userData.cityBuilding)continue;const copy=group.clone(true);copy.traverse(o=>{if(!(o instanceof T.Mesh))return;o.castShadow=o.receiveShadow=false;const old=o.material as T.MeshStandardMaterial;let m=proxyMats.get(old);if(!m){m=new T.MeshStandardMaterial({color:old.color??0x8b9da3,map:old.map,roughness:.85,metalness:0,emissive:old.emissive,emissiveIntensity:old.emissiveIntensity,side:old.side,transparent:old.transparent,opacity:old.opacity,depthWrite:old.depthWrite});proxyMats.set(old,m);owned.add(m);}o.material=m;});capture.add(copy);}
  const roadReflection=city.getObjectByName('Continuous_road_surfaces');if(roadReflection)capture.add(roadReflection.clone(true));
  const sea=city.getObjectByName('Victoria_Harbour');if(sea)capture.add(sea.clone());
  const sky=scene.getObjectByName('Weather_sky');if(sky){const copy=sky.clone();copy.position.set(0,0,0);capture.add(copy);}
  capture.fog=scene.fog?.clone()??null;ready=true;upgrade(city);
  // Cars and streets reflect the same sun/clouds as the surrounding architecture.
  city.traverse(o=>{if(!(o instanceof T.Mesh))return;for(const m of Array.isArray(o.material)?o.material:[o.material]){
   if(!(m instanceof T.MeshStandardMaterial)||m.userData.cityGlazing)continue;
   if(m.name.startsWith('harbour-gt-')||m.name.startsWith('tripo-mclaren-')){vehicleMaterials.add(m);m.envMapIntensity=m.name.endsWith('glass')?1.15:.9;}
   if(m.name.startsWith('Henderson_Podium_')&&(m.metalness>.65)){probes[3].materials.add(m);m.envMapIntensity=m.name.includes('mirror')?.9:.72;}
   if(m.userData.hendersonGroundGlazing){probes[3].materials.add(m);m.envMapIntensity=.85;}
   if(m.userData.photoGlazing||m.name.startsWith('HSBC_Aluminium_')||m.name==='HSBC_Architectural_Glass'){
    o.geometry.computeBoundingSphere();center.copy(o.geometry.boundingSphere!.center).applyMatrix4(o.matrixWorld);
    let nearest=0;for(let i=1;i<3;i++)if(probes[i].camera.position.distanceToSquared(center)<probes[nearest].camera.position.distanceToSquared(center))nearest=i;
    if(m.userData.hsbcStreetGlazing)nearest=4;
    else if(m.userData.photoGlazing&&center.x>390&&center.z>575)nearest=5;
    probes[nearest].materials.add(m);if(!m.userData.photoGlazing)m.envMapIntensity=m.userData.hsbcStreetGlazing?1.2:m.name==='HSBC_Architectural_Glass'?.85:.8;
   }
   const car=/^(vehicle-paint|luxury-paint|vehicle-glass|luxury-tinted-glass)/.test(m.name);
   if(car||o.name==='Road_asphalt'||m.name==='Bridge_glass_balustrade'){
    probes[1].materials.add(m);m.envMapIntensity=car?1.1:.65;
   }
  }});
 }
 function syncCapture(){
  for(const light of [...capture.children])if(light instanceof T.Light)capture.remove(light);
  for(const light of scene.children)if(light instanceof T.HemisphereLight||light instanceof T.DirectionalLight){const copy=light.clone();copy.castShadow=false;capture.add(copy);}
  capture.fog=scene.fog?.clone()??null;
 }
 function bindMap(material:T.MeshStandardMaterial,texture:T.Texture){
  if(material.envMap===texture)return;
  const recompile=!material.envMap||material.envMap.mapping!==texture.mapping;
  material.envMap=texture;if(recompile)material.needsUpdate=true;
 }
 function update(now:number,force=false,vehicleFocus:T.Vector3|null=null,driving=false){
  if(!ready)return;
  // Reuse the city's prefiltered reflections while driving. View direction and sunlight
  // still produce moving highlights without rendering six extra city views for the car.
  if(vehicleFocus){
   let nearest=vehicleProbe;
   for(let i=0;i<3;i++)if(probes[i].filtered&&probes[i].camera.position.distanceToSquared(vehicleFocus)<probes[nearest].camera.position.distanceToSquared(vehicleFocus)*.72)nearest=i;
   vehicleProbe=nearest;
  }
  const vehicleMap=probes[vehicleProbe].filtered?.texture??probes.find(p=>p.filtered)?.filtered?.texture;
  if(vehicleMap)for(const m of vehicleMaterials)bindMap(m,vehicleMap);
  if(!force&&pending>=probes.length&&(driving||now-last<20000))return;
  if(!force&&now-faceTime<80)return;
  const p=probes[pending%probes.length];
  if(captureFace<0){syncCapture();p.camera.coordinateSystem=renderer.coordinateSystem;p.camera.updateCoordinateSystem();p.camera.updateMatrixWorld(true);captureFace=0;}
  const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel(),shadow=renderer.shadowMap.enabled,xr=renderer.xr.enabled;
  renderer.shadowMap.enabled=false;renderer.xr.enabled=false;
  try{
   if(captureFace<6){
    p.cube.texture.generateMipmaps=captureFace===5;renderer.setRenderTarget(p.cube,captureFace);
    renderer.render(capture,p.camera.children[captureFace] as T.Camera);captureFace++;
   }else{
    // Reuse the target and defer filtering to its own frame; don't recompile materials.
    p.filtered=pmrem.fromCubemap(p.cube.texture,p.filtered??undefined);
    for(const m of p.materials)bindMap(m,p.filtered.texture);
    if(pending%probes.length===1){scene.environment=p.filtered.texture;scene.environmentIntensity=.45;}
    pending++;last=now;captureFace=-1;
   }
   faceTime=now;
  }finally{renderer.setRenderTarget(target,face,mip);renderer.shadowMap.enabled=shadow;renderer.xr.enabled=xr;}
 }
 return {initialise,upgrade,update,invalidate(){pending=0;captureFace=-1;faceTime=-Infinity;},stats:()=>({radius:RADIUS,materials:count,probes:probes.length,captures:pending,vehicleProbe,vehicleReflection:'cached-city-probe'}),dispose(){scene.environment=null;probes.forEach(p=>{p.filtered?.dispose();p.cube.dispose();});owned.forEach(m=>m.dispose());pmrem.dispose();capture.clear();}};
}
