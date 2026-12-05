import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Water} from 'three/addons/objects/Water.js';
import {createLandmarkNightLights} from './landmark-night-lights';

export function createHarbourNight(scene:T.Scene,renderer:T.WebGLRenderer,camera:T.PerspectiveCamera){
 const night={value:0},time={value:0};
 const lights:{light:T.Light;intensity:number;color:T.Color}[]=[];
 scene.traverse(o=>{if(o instanceof T.Light)lights.push({light:o,intensity:o.intensity,color:o.color.clone()});});
 const originalFog=scene.fog,originalBackground=scene.background;
 const handled=new Set<T.Material>();
 // Add lit windows to actual city building meshes while preserving their daytime materials.
 function windows(root:T.Object3D){root.traverse(o=>{if(!(o instanceof T.Mesh))return;for(const mat of Array.isArray(o.material)?o.material:[o.material]){
  if(!(mat instanceof T.MeshStandardMaterial)||handled.has(mat))continue;handled.add(mat);
  const shaderKey=mat.onBeforeCompile.toString();const previous=mat.onBeforeCompile.bind(mat);
  mat.onBeforeCompile=(s,r)=>{previous(s,r);s.uniforms.hkNight=night;
   s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 hkWorld;varying vec3 hkNormal;').replace('#include <begin_vertex>','#include <begin_vertex>\nhkWorld=(modelMatrix*vec4(position,1.)).xyz;hkNormal=normalize(mat3(modelMatrix)*normal);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 hkWorld;varying vec3 hkNormal;uniform float hkNight;');
   s.fragmentShader=s.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
    float isIfc=(1.-step(42.,abs(hkWorld.x+2.31)))*(1.-step(42.,abs(hkWorld.z-11.22)));
    float floorHeight=mix(3.7,4.35,isIfc),floorBase=mix(0.,5.8,isIfc);
    float facade=abs(hkNormal.x)>abs(hkNormal.z)?hkWorld.z:hkWorld.x;
    vec2 cell=vec2(facade/2.35,(hkWorld.y-floorBase)/floorHeight);
    vec2 grid=fract(cell),pixel=max(fwidth(cell)*.60,vec2(.012));
    vec2 lower=vec2(.12,.26),upper=vec2(.88,.64);
    vec2 hkPane=smoothstep(lower-pixel,lower+pixel,grid)*(1.-smoothstep(upper-pixel,upper+pixel,grid));
    float mask=hkPane.x*hkPane.y;
    vec2 block=floor(hkWorld.xz/45.);float blockCode=mix(dot(block,vec2(7.13,19.71)),5.73,isIfc);
    float storey=floor(cell.y),floorRandom=fract(sin(storey*21.37+blockCode)*1771.37);
    float suiteRandom=fract(sin(floor(facade/10.)*17.71+storey*3.11+blockCode)*2117.13);
    float floorOn=step(mix(.64,.47,isIfc),floorRandom),suiteOn=step(.38,suiteRandom);
    float occupancy=floorOn*suiteOn;
    float waterfront=step(5.,hkWorld.y)*(1.-step(15.,hkWorld.y))*(1.-step(650.,abs(hkWorld.z)));
    occupancy=max(occupancy,waterfront*.52);
    float verticalWall=1.-step(.65,abs(hkNormal.y));
    vec3 officeLight=mix(vec3(1.0,.64,.31),vec3(.57,.77,1.0),step(.76,fract(blockCode*.173+storey*.031)));
    totalEmissiveRadiance+=hkNight*verticalWall*(mask*occupancy*officeLight*1.30+vec3(.005,.010,.017));
    float crownWash=isIfc*smoothstep(396.,407.,hkWorld.y);
    totalEmissiveRadiance+=hkNight*crownWash*vec3(1.75,1.12,.48);
    diffuseColor.rgb*=mix(1.,.42,hkNight);`);
  };mat.customProgramCacheKey=()=> shaderKey+'hong-kong-floor-lighting-v3';mat.needsUpdate=true;
 }});}
 scene.traverse(child=>{if(child.userData.cityBuilding)windows(child);});
 const sea=scene.getObjectByName('Victoria_Harbour') as T.Mesh;const dayWater=sea.material;
 // Planar rendering of the actual skyline, distorted by small rolling ripples.
 const normalBytes=new Uint8Array(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const u=x/128*Math.PI*2,v=y/128*Math.PI*2,i=(y*128+x)*4;const nx=.15*Math.sin(u*5+v*3)+.09*Math.sin(u*11-v*7),nz=.12*Math.cos(u*3-v*8)+.10*Math.cos(v*13+u*4);normalBytes[i]=128+nx*127;normalBytes[i+1]=128+nz*127;normalBytes[i+2]=252;normalBytes[i+3]=255;}
 const normals=new T.DataTexture(normalBytes,128,128,T.RGBAFormat);normals.wrapS=normals.wrapT=T.RepeatWrapping;normals.magFilter=T.LinearFilter;normals.minFilter=T.LinearMipmapLinearFilter;normals.generateMipmaps=true;normals.needsUpdate=true;
 const reflectiveWater=new Water(new T.PlaneGeometry(40000,40000),{textureWidth:1024,textureHeight:1024,waterNormals:normals,waterColor:0x10283b,sunColor:0x071320,sunDirection:new T.Vector3(-1,1,-1).normalize(),distortionScale:3.5,fog:false});reflectiveWater.rotation.x=-Math.PI/2;reflectiveWater.position.y=.015;reflectiveWater.visible=false;scene.add(reflectiveWater);
 const quay=new T.Group();quay.name='night-waterfront-viewpoint';quay.visible=false;scene.add(quay);
 const paving=new T.MeshStandardMaterial({color:0x8b8d8a,roughness:.95}),rail=new T.MeshStandardMaterial({color:0x7b929e,metalness:.65,roughness:.28});
 function box(w:number,h:number,d:number,x:number,y:number,z:number,m:T.Material){const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y+h/2,z);quay.add(o);return o;}
 box(150,.3,18,1100,3.2,-842,paving);
 for(let x=1025;x<=1175;x+=3.5)box(.07,1.15,.07,x,3.5,-833,rail);
 for(const y of[3.9,4.6])box(150,.055,.07,1100,y,-833,rail);
 for(let x=1025;x<1175;x+=2.5)box(.035,.006,18,x,3.506,-842,new T.MeshBasicMaterial({color:0x4a535b}));
 for(const x of[1040,1160]){box(.13,4,.13,x,3.5,-837,rail);box(1.2,.12,.45,x,7.5,-837,new T.MeshStandardMaterial({color:0xffe6b5,emissive:0xffd998,emissiveIntensity:2}));const p=new T.PointLight(0xffd49e,100,30,1.8);p.position.set(x,7.3,-837);quay.add(p);}
 const landmarkLights=createLandmarkNightLights(scene.userData.landmarks||[]);landmarkLights.visible=false;scene.add(landmarkLights);
 const composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));composer.addPass(new UnrealBloomPass(new T.Vector2(1920,1080),.23,.38,1.05));composer.addPass(new OutputPass());
 let enabled=false;
 function enable(value:boolean){if(enabled===value)return;enabled=value;night.value=value?1:0;quay.visible=value;landmarkLights.visible=value;sea.visible=!value;reflectiveWater.visible=value;
  for(const a of lights){a.light.intensity=value?(a.light instanceof T.HemisphereLight?.65:.38):a.intensity;a.light.color.copy(value?new T.Color(0x728fc1):a.color);}
  scene.fog=value?new T.Fog(0x203652,4000,11500):originalFog;scene.background=value?new T.Color(0x203652):originalBackground;sea.material=dayWater;
 }
 function update(t:number){enable(true);time.value=t;(reflectiveWater.material as T.ShaderMaterial).uniforms.time.value=t*.7;camera.fov=36;camera.position.set(1100-t*1.4,5.8,-839+t*.3);camera.lookAt(0,155,360);camera.updateProjectionMatrix();}
 return{enable,update,setSize:(w:number,h:number)=>composer.setSize(w,h),dispose:()=>composer.dispose(),render:()=>composer.render()};
}
