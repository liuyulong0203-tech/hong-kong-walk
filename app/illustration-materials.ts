import * as T from 'three';
import {applyHKFacadeAtlasShader} from './hk-facades';

type Surface = 'building'|'glass'|'trim'|'ink'|'footprint'|'road'|'paving'|'water'|'green'|'ground'|'actor'|'detail';
type PaintedMaterial = T.Material & {color?:T.Color;map?:T.Texture|null;envMap?:T.Texture|null;vertexColors?:boolean;metalness?:number};

/** An alternate material set: never mutate the roaming materials or split building batches. */
export function createIllustrationMaterials(selected:{value:number}){
 const cache=new Map<string,T.MeshBasicMaterial|T.MeshStandardMaterial>();
 function classify(mesh:T.Mesh,source:PaintedMaterial,building:boolean):Surface{
  const name=mesh.name+' '+source.name;
  if(building){
   if(source.userData.hkFacadeAtlas)return 'building';
   if(mesh.name==='Simplified_official_footprints')return 'footprint';
   if(/glass|glazing|window|facade_glass/i.test(name))return 'glass';
   if(/panel_joints|recessed_louvres|gasket/i.test(name)||source.color&&Math.max(source.color.r,source.color.g,source.color.b)<.09)return 'ink';
   if(/metal|silver|white.*trim|mullion|frame|fin\b|column|rib|beam|truss|railing|balustrade/i.test(name)||(source.metalness||0)>.3&&!!source.color&&Math.min(source.color.r,source.color.g,source.color.b)>.4)return 'trim';
   return 'building';
  }
  if(/Victoria_Harbour/.test(name))return 'water';
  if(/Road_asphalt|Bridge_surface_asphalt|Crossing_underlay/i.test(name))return 'road';
  if(/Road_sidewalk|paving|pavement|Bridge_surface_deck/i.test(name))return 'paving';
  if(/green_ground|planter_green|shrub|leaf|foliage|palms/i.test(name))return 'green';
  if(/Terrain_clipped|Vector_coast/i.test(name))return 'ground';
  if(mesh instanceof T.InstancedMesh)return 'actor';
  return 'detail';
 }
 function material(mesh:T.Mesh,source:PaintedMaterial,building:boolean,selection=false){
  const role=classify(mesh,source,building),grass=role==='ground'&&!!mesh.userData.groundGrass;
  const vegetation=role==='green'||grass||!building&&/garden_lawn|grass|hedge|canop/i.test(mesh.name+' '+source.name);
  const key=[source.uuid,role,grass,vegetation,selection].join('/');let mat=cache.get(key);if(mat)return mat;
  const facade=building?source.name.match(/^Central_facade_(glass|stone|old|porthole)_(\d)/):null;
  const facadeKind=facade?.[1],variant=Number(facade?.[2]||0);
  const hkFacade=building&&!!source.userData.hkFacadeAtlas,bocPaneGrid=building&&!!source.userData.bocPaneGrid;
  const glazed=role==='glass';
  // Real architectural mullions survive the material switch. Do not draw an
  // unrelated world-space grid across them; BOC's shader-only panes use its UVs.
  const curtainGrid=glazed&&(!!facadeKind||bocPaneGrid),usesFacadeUV=!!facadeKind||bocPaneGrid;
  // Coated glazing stays opaque and depth-writing, with the city's existing reflection probe.
  const translucent=!building&&/shadow|wake/i.test(mesh.name);
  const color=source.color?.clone()||new T.Color(0xc8c1af);
  // The original facade atlases combine wall/window colours with tiny mullion lines.
  // Use the same wall families as broad painted fields, then draw the window blocks below.
  if(facadeKind)color.set(facadeKind==='old'?['#a7aca2','#bcbab0','#a1b0ab'][variant%3]:facadeKind==='stone'?'#b9b7aa':facadeKind==='porthole'?'#a4a7a0':'#8eaaaf');
  if(/panel_joints/.test(source.name))color.lerp(new T.Color('#829298'),.50);
  if(role==='road')color.set('#51585a');else if(role==='paving')color.set('#a5a99e');else if(role==='water')color.set('#6295a3');else if(role==='green')color.set('#a4ada3');else if(role==='ground')color.set(mesh.userData.groundGrass?'#b3b9ab':'#b6b8af');
  else if(!translucent){const hsl={h:0,s:0,l:0};color.getHSL(hsl);color.setHSL(hsl.h,hsl.s*(building?.68:.85),T.MathUtils.clamp(hsl.l,building?.04:.055,.88));}
  // Triple only the illustration vegetation palette's saturation; preserve hue/lightness.
  if(vegetation){const hsl={h:0,s:0,l:0};color.getHSL(hsl);color.setHSL(hsl.h,Math.min(1,hsl.s*3),hsl.l);}
  const map=facadeKind||role==='road'||role==='water'||role==='ground'||role==='green'?null:source.map;
  const options={name:'Illustration_'+role+'_'+source.name,color,map,side:source.side,vertexColors:source.vertexColors&&role!=='ground'&&role!=='green',transparent:translucent,opacity:translucent?source.opacity:1,depthWrite:translucent?source.depthWrite:true,alphaTest:translucent?source.alphaTest:0};
  mat=glazed?new T.MeshStandardMaterial({...options,roughness:.19,metalness:.48,envMap:source.envMap||null,envMapIntensity:.85}):new T.MeshBasicMaterial(options);
  mat.polygonOffset=source.polygonOffset;mat.polygonOffsetFactor=source.polygonOffsetFactor;mat.polygonOffsetUnits=source.polygonOffsetUnits;
  const declarations=`varying vec3 illustrationWorld; varying vec3 illustrationNormal; ${usesFacadeUV?'varying vec2 illustrationUV;':''} ${building?'attribute float architectureId; varying float illustrationId;':''}`;
  mat.onBeforeCompile=shader=>{
   if(hkFacade)applyHKFacadeAtlasShader(shader,!!source.userData.hkFacadeFrameFill);
   shader.uniforms.architectureSelected=selected;
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+declarations)
    .replace('#include <project_vertex>',`#include <project_vertex>
      vec4 atlasPosition=vec4(transformed,1.0); vec3 atlasNormal=normal;
      #ifdef USE_INSTANCING
       atlasPosition=instanceMatrix*atlasPosition;atlasNormal=mat3(instanceMatrix)*atlasNormal;
      #endif
      illustrationWorld=(modelMatrix*atlasPosition).xyz;
      illustrationNormal=normalize(mat3(modelMatrix)*atlasNormal);
      ${usesFacadeUV?'illustrationUV=uv;':''}
      ${building?'illustrationId=architectureId;':''}`);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
    varying vec3 illustrationWorld; varying vec3 illustrationNormal;
    ${usesFacadeUV?'varying vec2 illustrationUV;':''}
    ${building?'varying float illustrationId; uniform float architectureSelected;':''}
    float atlasNoise(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`)
    .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      ${building&&!selection?'if(abs(illustrationId-architectureSelected)<.1)discard;':''}`)
    .replace('#include <color_fragment>',`#include <color_fragment>
      vec3 atlasN=normalize(illustrationNormal);
      vec3 paper=vec3(.88,.85,.76);
      ${building?`
       // Retain each source material's hue, including textures. Only simplify value/saturation.
       float value=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
       ${!glazed?`float blockValue=max(.045,floor(sqrt(max(value,0.0))*6.0+.5)/6.0);blockValue*=blockValue;
       diffuseColor.rgb*=mix(1.0,blockValue/max(value,.005),.65);`:''}
       diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))),diffuseColor.rgb,.83);
       vec3 pigment=diffuseColor.rgb;
       ${facadeKind&&!glazed?`
         vec2 cell=fract(illustrationUV*4.0),aa=max(fwidth(illustrationUV*4.0),vec2(.005));
         float gap=${facadeKind==='glass'?'.035':facadeKind==='old'?'.18':'.135'};
         float pane=smoothstep(gap-aa.x,gap+aa.x,cell.x)*(1.0-smoothstep(1.0-gap-aa.x,1.0-gap+aa.x,cell.x))*smoothstep(.15-aa.y,.15+aa.y,cell.y)*(1.0-smoothstep(.85-aa.y,.85+aa.y,cell.y));
         ${facadeKind==='porthole'?'pane=1.0-smoothstep(.245,.265,length(cell-vec2(.5)));':''}
         float block=mod(floor(illustrationUV.x*4.0)+floor(illustrationUV.y*4.0)*3.0+${variant}.0,5.0)/4.0;
         vec3 windowInk=mix(vec3(.14,.21,.235),vec3(.26,.34,.36),step(.48,block));
         diffuseColor.rgb=mix(pigment,windowInk,pane*.86);
        `:''}
       ${curtainGrid?`
         // Legacy atlas and BOC coordinates carry their own actual bay count.
         vec2 grid=${bocPaneGrid?'illustrationUV':'illustrationUV*vec2(4.0,4.0)'};
         vec2 cell=fract(grid),aa=max(fwidth(grid)*.72,vec2(.001));
         vec2 edge=min(cell,1.0-cell);
         float vertical=(1.0-smoothstep(.017-aa.x,.017+aa.x,edge.x))*(1.0-smoothstep(.38,.9,aa.x));
         float horizontal=(1.0-smoothstep(.017-aa.y,.017+aa.y,edge.y))*(1.0-smoothstep(.38,.9,aa.y));
         float band=(1.0-smoothstep(.095-aa.y,.095+aa.y,edge.y))*(1.0-smoothstep(.45,1.0,aa.y));
         float wall=1.0-smoothstep(.55,.8,abs(atlasN.y));
         float glassFrame=max(vertical,horizontal)*wall;
         diffuseColor.rgb*=1.0-band*wall*.24;
         // Recessed dark gaskets and narrow satin-metal caps read clearly when zoomed in.
         float gasket=(1.0-smoothstep(.037-aa.x,.037+aa.x,edge.x))*(1.0-smoothstep(.38,.9,aa.x))*wall;
         diffuseColor.rgb=mix(diffuseColor.rgb,pigment*.45,gasket*.55);
         vec3 silver=mix(vec3(.40,.46,.47),pigment,.22);
         diffuseColor.rgb=mix(diffuseColor.rgb,silver,glassFrame*.78);
        `:glazed?'float glassFrame=0.0;':''}
       ${role==='footprint'?`
         float axis=abs(atlasN.z)>abs(atlasN.x)?illustrationWorld.x:illustrationWorld.z;
         vec2 grid=vec2(axis/3.2,illustrationWorld.y/3.45),f=fract(grid),aa=min(vec2(.15),fwidth(grid)*.8);
         float pane=smoothstep(.16-aa.x,.16+aa.x,f.x)*(1.0-smoothstep(.82-aa.x,.82+aa.x,f.x))*smoothstep(.2-aa.y,.2+aa.y,f.y)*(1.0-smoothstep(.77-aa.y,.77+aa.y,f.y));
         float windowFade=1.0-smoothstep(.4,.95,max(fwidth(grid.x),fwidth(grid.y)));
         if(abs(atlasN.y)<.45)diffuseColor.rgb=mix(diffuseColor.rgb,mix(pigment*.52,vec3(.19,.25,.27),.2),pane*windowFade*.72);
         else diffuseColor.rgb=mix(pigment,paper,.12);`:''}`:''}
      ${role==='road'?`float grit=atlasNoise(floor(illustrationWorld.xz*7.0));float fleck=smoothstep(.91,.99,grit);diffuseColor.rgb*=.88+grit*.19;diffuseColor.rgb=mix(diffuseColor.rgb,paper,fleck*.1);`:''}
      ${role==='paving'?`vec2 tile=fract(illustrationWorld.xz/1.7);float joint=1.0-smoothstep(.012,.04,min(min(tile.x,tile.y),min(1.0-tile.x,1.0-tile.y)));diffuseColor.rgb*=1.0-joint*.14;`:''}
      ${role==='water'?`float wave=sin(illustrationWorld.z*1.6+sin(illustrationWorld.x*.7)*.4+sin(illustrationWorld.x*1.11)*.2);float line=smoothstep(.94,.99,wave);float breakLine=smoothstep(.34,.66,atlasNoise(floor(illustrationWorld.xz/vec2(5.0,4.0))));float fade=1.0-smoothstep(1.0,4.0,length(fwidth(illustrationWorld.xz)));diffuseColor.rgb=mix(diffuseColor.rgb,paper,line*breakLine*.105*fade);`:''}
      float light=max(0.0,dot(atlasN,normalize(vec3(-.6,1.0,.5))));
      float shade=.76+.24*floor(light*3.0+.5)/3.0;
      float tooth=atlasNoise(floor(illustrationWorld.xz*2.2+illustrationWorld.y*.8));
      diffuseColor.rgb*=${glazed?'1.0':'shade*(.986+tooth*.028)'};
     `);
   if(glazed){
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(.19,.48,glassFrame);');
    shader.fragmentShader=shader.fragmentShader.replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=mix(.48,.65,glassFrame);');
   }
  };
  mat.customProgramCacheKey=()=>`city-illustration-facades-v4/${role}/${facadeKind||'metric'}/${variant}/${curtainGrid}/${hkFacade}/${!!source.userData.hkFacadeFrameFill}/${bocPaneGrid}/${building}/${selection}`;
  cache.set(key,mat);return mat;
 }
 return{forMesh(mesh:T.Mesh,source:T.Material|T.Material[],building:boolean,selection=false):T.Material|T.Material[]{return Array.isArray(source)?source.map(m=>material(mesh,m,building,selection)):material(mesh,source,building,selection);},dispose(){cache.forEach(m=>m.dispose());cache.clear();}};
}
