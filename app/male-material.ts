import * as T from 'three';
import {heroineShadowFill} from './heroine-lighting';

/** Keep the supplied leather PBR intact and add only missing sky bounce.
 * This reuses the weather-driven uniform; it adds no lights, shadows, textures
 * or per-frame traversal, and never modifies the cached source material. */
export function maleMaterial(source:T.Material):T.Material {
 const material=source.clone();
 if(!(material instanceof T.MeshStandardMaterial))return material;
 const compile=source.onBeforeCompile,cacheKey=source.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.uniforms.maleShadowFill=heroineShadowFill;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float maleShadowFill;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   const vec3 maleLuma=vec3(.2126,.7152,.0722);
   float maleAlbedoLuma=max(dot(diffuseColor.rgb,maleLuma),.001);
   vec3 maleWorldNormal=inverseTransformDirection(normal,viewMatrix);
   float maleSkyBounce=.88+.12*max(maleWorldNormal.y,0.);
   // Daylight needs stronger sky bounce to keep black leather readable against
   // a bright city. Fade that lift out by night, retaining the existing night
   // exposure. Brighter direct light and specular highlights remain unchanged.
   float maleDayFill=1.-smoothstep(.62,.87,maleShadowFill);
   float maleAlbedoPower=mix(.84,.74,maleDayFill);
   float maleAlbedoCap=mix(2.1,3.2,maleDayFill);
   float maleFillGain=mix(.72,.85,maleDayFill);
   float maleReadableLuma=min(pow(maleAlbedoLuma,maleAlbedoPower),maleAlbedoLuma*maleAlbedoCap)*maleShadowFill*maleFillGain*maleSkyBounce;
   float maleMissingLight=max(0.,maleReadableLuma-dot(outgoingLight,maleLuma));
   outgoingLight+=diffuseColor.rgb*(maleMissingLight/maleAlbedoLuma)*(1.-metalnessFactor*.8);
   #include <opaque_fragment>
  `);
 };
 material.customProgramCacheKey=()=>cacheKey+'|male-leather-sky-fill-v2';
 return material;
}
