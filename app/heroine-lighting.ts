import * as T from 'three';

// Shared by the loaded heroine and her fallback, never by scenery or pedestrians.
export const heroineShadowFill={value:.88};
export function updateHeroineLighting(elevation:number,cloud:number){
 heroineShadowFill.value=.62+.25*(1-T.MathUtils.smoothstep(elevation,.15,.65))+.1*cloud;
}

/** An albedo-coloured sky bounce lifts only the missing dark-side illumination. */
export function withHeroineShadowFill<M extends T.MeshStandardMaterial>(material:M):M{
 const compile=material.onBeforeCompile,cacheKey=material.customProgramCacheKey();
 material.onBeforeCompile=(shader,renderer)=>{
  compile.call(material,shader,renderer);
  shader.uniforms.heroineShadowFill=heroineShadowFill;
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float heroineShadowFill;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   const vec3 heroineLuma=vec3(.2126,.7152,.0722);
   float albedoLuma=max(dot(diffuseColor.rgb,heroineLuma),.001);
   vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
   float skyBounce=.82+.18*max(worldNormal.y,0.);
   // Compress the very dark baked albedo gently; keep its hue, folds and texture.
   float readableLuma=min(pow(albedoLuma,.82),albedoLuma*2.4)*heroineShadowFill*skyBounce;
   float missingLight=max(0.,readableLuma-dot(outgoingLight,heroineLuma));
   outgoingLight+=diffuseColor.rgb*(missingLight/albedoLuma)*(1.-metalnessFactor);
   #include <opaque_fragment>
  `);
 };
 material.customProgramCacheKey=()=>cacheKey+'|heroine-sky-fill-v1';
 return material;
}
