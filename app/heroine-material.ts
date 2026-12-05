import * as T from 'three';
import {withHeroineShadowFill} from './heroine-lighting';

/** Preserve the approved Tripo albedo and folds, with fabric-only microstructure. */
export function heroineMaterial(source:T.Material){
 if(!(source instanceof T.MeshStandardMaterial))return source.clone();
 const m=new T.MeshPhysicalMaterial();T.MeshStandardMaterial.prototype.copy.call(m,source);
 m.name='Heroine_fabric_PBR';m.metalness=0;m.sheen=.22;m.sheenColor.set(0xc8aaa1);m.sheenRoughness=.85;
 m.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 clothUV;varying float clothHeight;varying vec3 skinRest;');
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclothUV=uv;clothHeight=position.y;skinRest=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 clothUV;varying float clothHeight;varying vec3 skinRest;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
   float skinRegion=max(smoothstep(1.32,1.42,clothHeight),smoothstep(.19,.24,abs(skinRest.x))*smoothstep(.60,.67,clothHeight)*(1.-smoothstep(1.10,1.19,clothHeight)));
   skinRegion=max(skinRegion,(1.-smoothstep(.10,.13,abs(skinRest.x)))*smoothstep(1.02,1.07,clothHeight)*(1.-smoothstep(1.11,1.14,clothHeight)));
   float skinLight=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
   float skinMask=skinRegion*smoothstep(.15,.34,skinLight)*(1.-smoothstep(.16,.35,abs(diffuseColor.r-diffuseColor.g)))*smoothstep(-.04,.04,diffuseColor.r-diffuseColor.b);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.04,.63,.58),skinMask*.82);
   float redFabric=smoothstep(.035,.13,diffuseColor.r-max(diffuseColor.g,diffuseColor.b));
   float denim=smoothstep(.015,.075,diffuseColor.b-diffuseColor.r)*(1.-smoothstep(.86,.96,clothHeight));
   float fabric=max(redFabric,denim)*smoothstep(.11,.2,clothHeight)*(1.-smoothstep(1.37,1.44,clothHeight))*(1.-skinMask);
   vec2 weaveUV=clothUV*1300.;float weaveFilter=1.-smoothstep(.2,.8,max(fwidth(weaveUV.x),fwidth(weaveUV.y)));
   float weave=sin(weaveUV.x*6.283)*sin(weaveUV.y*6.283)*weaveFilter;
   diffuseColor.rgb*=1.+weave*.035*fabric;
  `);
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.83+weave*.035,fabric);roughnessFactor=mix(roughnessFactor,.62,skinMask);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.sheenColor*=fabric;');
 };
 m.customProgramCacheKey=()=> 'heroine-fabric-v4-readable-shadow';return withHeroineShadowFill(m);
}
