import * as T from 'three';

/** Photo-estimated 200 x 100 mm running-bond pavers, in local metre coordinates.
 * Analytic filtering preserves fine joints nearby without moire in aerial views.
 * No texture download or separate mesh per brick is required. */
export function createChaterPavers(){
 const material=new T.MeshStandardMaterial({name:'Chater_plaza_200x100_running_bond',color:0xb6bdbd,roughness:.96});
 material.userData={brickWidth:.2,brickDepth:.1,joint:.0025,pattern:'half-offset running bond',estimatedDimensions:true};
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vPlazaMetres;').replace('#include <begin_vertex>','#include <begin_vertex>\nvPlazaMetres=position.xz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
varying vec2 vPlazaMetres;
float brickHash(vec2 id){return fract(sin(dot(id,vec2(127.1,311.7)))*43758.5453);}
`).replace('#include <color_fragment>',`#include <color_fragment>
vec2 brickGrid=vPlazaMetres/vec2(.2,.1);
float brickRow=floor(brickGrid.y);
brickGrid.x+=mod(brickRow,2.)*.5;
vec2 brickCell=fract(brickGrid),brickId=vec2(floor(brickGrid.x),brickRow);
vec2 edgeMetres=min(brickCell,1.-brickCell)*vec2(.2,.1);
vec2 pixelMetres=max(fwidth(vPlazaMetres),vec2(.0001));
vec2 insideBrick=smoothstep(vec2(.00125)-pixelMetres*.5,vec2(.00125)+pixelMetres*.5,edgeMetres);
float patternVisibility=1.-smoothstep(.035,.12,max(pixelMetres.x,pixelMetres.y));
float brickShade=.78+brickHash(brickId)*.32;
vec3 brickColor=mix(vec3(.67,.70,.71),vec3(brickShade),insideBrick.x*insideBrick.y);
diffuseColor.rgb*=mix(vec3(.93),brickColor,patternVisibility);
`);
 };
 material.customProgramCacheKey=()=> 'chater-pedestrian-brick-200x100-v1';
 return material;
}
