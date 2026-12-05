import * as T from 'three';
export const roadWeatherUniforms={roadRain:{value:0},roadSnow:{value:0}};

/** Metre-scale asphalt aggregate and paving joints, limited to the IFC 3 km area. */
export function refineCentralRoadMaterials(root:T.Object3D){
 root.traverse(o=>{if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return;
  const asphalt=o.name==='Road_asphalt',paving=o.name==='Road_sidewalk',curb=o.name==='Road_curb';if(!asphalt&&!paving&&!curb)return;
  const m=o.material;m.roughness=asphalt?.72:paving?.87:.87;
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,roadWeatherUniforms);
   shader.fragmentShader='uniform float roadRain,roadSnow;\n'+shader.fragmentShader;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 centralRoadPosition;');
   shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncentralRoadPosition=(modelMatrix*vec4(position,1.)).xyz;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 centralRoadPosition;
float crhash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float crnoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(crhash(i),crhash(i+vec2(1,0)),f.x),mix(crhash(i+vec2(0,1)),crhash(i+vec2(1,1)),f.x),f.y);}
`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
vec2 crp=centralRoadPosition.xz;float scope=1.-smoothstep(2920.,3000.,distance(crp,vec2(-2.31,11.22)));
${asphalt?`float aggregate=crnoise(crp*95.);float wear=crnoise(crp*.34);float repairMark=step(.72,crnoise(crp*.065));vec3 surf=vec3(.115,.13,.135)*( .83 + wear*.3 + aggregate*.13 - repairMark*.07);diffuseColor.rgb=mix(diffuseColor.rgb,surf,scope*.78);`:
 paving?`vec2 unit=vec2(crp.x/.4,crp.y/.6);unit.x+=mod(floor(unit.y),2.)*.5;vec2 f=fract(unit);vec2 aa=max(fwidth(unit),vec2(.005));float joint=max(1.-smoothstep(.012,.012+aa.x,min(f.x,1.-f.x)),1.-smoothstep(.010,.010+aa.y,min(f.y,1.-f.y)));float block=crhash(floor(unit));vec3 surf=mix(vec3(.32,.34,.33)*( .87 + block*.20 ),vec3(.14,.155,.15),joint*.67);diffuseColor.rgb=mix(diffuseColor.rgb,surf,scope*.74);`:
 `float joint=1.-smoothstep(.012,.032,min(fract((crp.x+crp.y)/.75),1.-fract((crp.x+crp.y)/.75)));diffuseColor.rgb*=1.-scope*joint*.23;`}
`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
${asphalt?`float polished=smoothstep(.54,.74,crnoise(crp*.19));roughnessFactor=mix(roughnessFactor,mix(.82,.37,polished),scope);`:'roughnessFactor=mix(roughnessFactor,.81+.12*crnoise(crp*2.),scope);'}
`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
// Band-limited aggregate normal: finer grains fade out before they alias in motion.
vec2 grainUV=crp*38.;float grainFade=1.-smoothstep(.25,1.,max(length(dFdx(grainUV)),length(dFdy(grainUV))));
float grit=crnoise(grainUV)*grainFade*scope*.012;
vec3 surfDx=dFdx(vViewPosition),surfDy=dFdy(vViewPosition);
vec3 gradX=cross(surfDy,normal),gradY=cross(normal,surfDx);float det=dot(surfDx,gradX);
normal=normalize(abs(det)*normal-sign(det)*(dFdx(grit)*gradX+dFdy(grit)*gradY));
`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',`diffuseColor.rgb=mix(diffuseColor.rgb*(1.-roadRain*.22),vec3(.72,.76,.8),roadSnow*.5);\nroughnessFactor=mix(roughnessFactor*(1.-roadRain*.65),.92,roadSnow);\n#include <normal_fragment_begin>`);
  };m.customProgramCacheKey=()=>`central-surface-${asphalt?'asphalt':paving?'paving':'curb'}-weather-3`;m.needsUpdate=true;o.receiveShadow=true;
 });
}
