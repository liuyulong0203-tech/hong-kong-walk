import * as T from 'three';
import {suiteLighting} from './harbour-film/waterfront.js';

type Mask='floor-bands'|'lippo-rows'|'bronze-office'|'recessed-office'|'hk-facade'|'hk-frame-fill'|'pane-grid'|'footprint'|'glass'|'henderson'|'boc'|'facade-glass'|'facade-stone'|'facade-old'|'facade-porthole';
type LitMaterial=T.MeshStandardMaterial;
type Usage={mesh:T.Mesh;slot:number;mask:Mask|null};
const excludedGlass=/balustrade|guard|railing|handrail|shelter|canopy|vortex|vessel|water|photovoltaic|structural_glass_fins|curved_roof/i;
// These historic material names include "glass", but their actual consumers
// are black head trim, turnstile leaves and gallery/stair guards, respectively.
const nonWindowGlass=new Set(['Henderson_glass_head_recessed_black_metal','Henderson_Podium_clear_Glass','Architectural_Glass_Henderson_lobby']);

function isBuilding(mesh:T.Mesh){
 if(mesh instanceof T.SkinnedMesh||mesh.userData.nightLighting===false)return false;
 let building=!!mesh.userData.buildingRanges?.length||mesh.userData.sourceBuildingId!==undefined;
 for(let p:T.Object3D|null=mesh;p;p=p.parent){if(p.userData.nightLighting===false)return false;if(p.userData.cityBuilding)building=true;}
 return building;
}
function windowMask(mesh:T.Mesh,material:T.Material):Mask|null{
 if(!(material instanceof T.MeshStandardMaterial)||!isBuilding(mesh))return null;
 const name=material.name;
 if(excludedGlass.test(name)||nonWindowGlass.has(name.replace(/_Local_PBR$/,''))||material.userData.nightLighting===false)return null;
 if(material.userData.officeWindowFinish==='floor-bands')return 'floor-bands';
 if(material.userData.officeWindowFinish==='lippo')return 'lippo-rows';
 if(material.userData.officeWindowFinish==='bronze')return 'bronze-office';
 if(material.userData.officeWindowFinish==='neutral')return 'recessed-office';
 if(material.userData.hkFacadeAtlas)return material.userData.hkFacadeFrameFill?'hk-frame-fill':'hk-facade';
 if(mesh.name==='Simplified_official_footprints')return 'footprint';
 if(material.userData.architecturalPaneGrid)return mesh.geometry.getAttribute('uv')?'pane-grid':'glass';
 const uv=!!mesh.geometry.getAttribute('uv'),facade=/^Central_facade_(glass|stone|old|porthole)_/.exec(name);
 if(facade)return uv?('facade-'+facade[1]) as Mask:'glass';
 if(material.userData.bocPaneGrid)return uv?'boc':'glass';
 if(/^Architectural_Glass_Henderson(?:_Local_PBR)?$/.test(name))return uv?'henderson':'glass';
 if(/glass/i.test(name)||name==='Court_recessed_dark_timber_windows')return 'glass';
 // The legacy ICC builder predates named facade materials. Identify its exact
 // pane material on that building only, never infer glazing from colour alone.
 if(!name&&material.color.getHex()===0xabc9d5&&material.metalness===.65){
  for(let p:T.Object3D|null=mesh;p;p=p.parent)if(p.userData.sourceBuildingId===201351||p.name==='International Commerce Centre')return 'glass';
 }
 return null;
}

function injectWindows(shader:T.WebGLProgramParametersWithUniforms,mask:Mask,factor:{value:number},rows?:{base:number;pitch:number;seed:number}){
 shader.uniforms.cityNightFactor=factor;
 const coords=mask==='footprint'?'vec2((position.x+position.z)/3.2,position.y/3.4)':
  mask==='hk-facade'||mask==='hk-frame-fill'?'uv*vec2(2.,4.)':(mask==='floor-bands'||mask==='pane-grid'||mask==='lippo-rows'||mask==='bronze-office'||mask==='recessed-office')?'uv':mask==='henderson'?'uv*vec2(78.,76.)':mask==='boc'?'uv':mask.startsWith('facade-')?'uv*4.':
  'vec2((abs(cityNightNormal.x)>abs(cityNightNormal.z)?cityNightWorld.z:cityNightWorld.x)/9.,cityNightWorld.y/6.5)';
 const varyings='\nvarying vec2 cityNightCell;varying vec3 cityNightWorld;varying vec3 cityNightNormal;';
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>'+varyings);
 shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  cityNightWorld=(modelMatrix*vec4(position,1.)).xyz;
  cityNightNormal=normalize(mat3(modelMatrix)*normal);
  cityNightCell=${coords};`);
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>${varyings}
  uniform float cityNightFactor;
  float cityNightHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
  float cityNightRectangle(vec2 cell,vec2 aa,float left,float right,float low,float high){
   return smoothstep(left,left+aa.x,cell.x)*(1.-smoothstep(right-aa.x,right,cell.x))*smoothstep(low,low+aa.y,cell.y)*(1.-smoothstep(high-aa.y,high,cell.y));
  }
  ${suiteLighting.replaceAll('roomHash','cityNightHash')}
  ${mask==='glass'?`float cityNightRegionOccupied(vec2 index){
   float room=cityNightHash(index+vec2(19.7,7.3));
   float office=step(.88,cityNightHash(vec2(floor(index.x/7.),index.y)+vec2(83.1,41.7)));
   return max(office,step(.68181818,room));
  }`:''}`);
 if(mask==='floor-bands'){
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(cityNightFactor>.0001){
    float level=cityNightCell.y;
    float occupied=step(.45,cityNightHash(vec2(floor(level),37.)));
    float y=fract(level),aa=clamp(.5*fwidth(level),.001,.18);
    float band=smoothstep(.29-aa,.29+aa,y)*(1.-smoothstep(.72-aa,.72+aa,y));
    float strip=mix(occupied*band,.24,smoothstep(.5,1.5,fwidth(level)));
    totalEmissiveRadiance+=cityNightFactor*strip*vec3(.45,.385,.30);
   }`);
  return;
 }
 if(mask==='lippo-rows'&&rows){
  shader.uniforms.cityOfficeRows={value:new T.Vector3(rows.base,rows.pitch,rows.seed)};
  shader.fragmentShader='uniform vec3 cityOfficeRows;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(cityNightFactor>.0001){
    float level=(cityNightWorld.y-cityOfficeRows.x)/cityOfficeRows.y+cityOfficeRows.z;
    float storey=floor(level),y=fract(level);
    float aa=clamp(.5*fwidth(level),.001,.2);
    float floorKey=cityNightHash(vec2(storey,13.9));
    float occupied=step(.54,floorKey);
    float strip=smoothstep(.28-aa,.34+aa,y)*(1.-smoothstep(.64-aa,.72+aa,y));
    // Long suites wrap the folded glass. Partitions and mullions modulate
    // brightness inside a run; individual panes never switch that run off.
    float along=dot(cityNightWorld.xz,vec2(.087,.051))+floorKey*27.;
    float run=smoothstep(-.85,-.39,cos(along));
    float frame=smoothstep(.012,.075+min(.12,fwidth(cityNightCell.x)),abs(fract(cityNightCell.x+.5)-.5));
    float strength=occupied*run*strip*(.78+.22*frame);
    strength=mix(strength,.085,smoothstep(.45,1.4,fwidth(level)));
    vec3 light=mix(vec3(.75,.72,.62),vec3(.79,.84,.87),cityNightHash(vec2(storey,7.1)));
    totalEmissiveRadiance+=cityNightFactor*strength*light*.78;
   }`);
  return;
 }
 if(mask==='bronze-office'||mask==='recessed-office'){
  // Reflected light remains visible between offices. The visible interior
  // stops at the slab, even where the same tenancy spans several adjacent bays.
  shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(cityNightFactor>.0001){
    vec2 index=floor(cityNightCell),pane=fract(cityNightCell),footprint=fwidth(cityNightCell);
    vec2 aa=clamp(footprint*.5,vec2(.002),vec2(.14));
    float floorKey=cityNightHash(vec2(index.y,12.7));
    float shift=floor(4.*floorKey);
    float suite=cityNightHash(vec2(floor((index.x+shift)/4.),index.y));
    float occupied=step(${mask==='bronze-office'?'.69':'.76'},suite+.28*(floorKey-.5));
    float blind=cityNightHash(index+vec2(24.1,7.3));
    float opening=cityNightRectangle(pane,aa,.025,.975,.18,.95-.19*blind);
    float ceiling=cityNightRectangle(pane,aa,.12,.86,.65,.73);
    float sillShade=smoothstep(.18,.50,pane.y);
    float dividerShade=1.-.32*(1.-smoothstep(.025,.065+aa.x,abs(pane.x-.77)))*step(.72,blind);
    float light=occupied*(opening*(.30+.42*sillShade)*(.61+.39*blind)*dividerShade+ceiling*.27);
    float distant=smoothstep(.55,1.6,max(footprint.x,footprint.y));
    light=mix(light,${mask==='bronze-office'?'.14':'.10'},distant);
    vec3 tint=mix(${mask==='bronze-office'?'vec3(.88,.63,.37)':'vec3(.66,.63,.56)'},vec3(.83,.83,.74),smoothstep(.74,.94,suite));
    float wall=1.-smoothstep(.35,.65,abs(normalize(cityNightNormal).y));
    totalEmissiveRadiance+=cityNightFactor*wall*light*tint*.68;
   }`);
  return;
 }
 let aperture:string,area=.58;
 if(mask==='hk-facade'){
  aperture='float nightTile=mod(floor(hkFacadeIndex+.1),16.);float nightPane=nightTile==12.?cityNightRectangle(nightCell,nightAA,.0234375,.9765625,.0390625,.9609375):cityNightRectangle(nightCell,nightAA,.1875,.8125,.25,.875);nightPane*=smoothstep(.010,.022,abs(nightCell.x-.5));if(nightTile!=12.)nightPane*=smoothstep(.006,.016,abs(nightCell.y-.5125));if(hkFacadeIndex>31.5)nightPane=cityNightRectangle(nightCell,nightAA,.046875,.953125,.171875,.9296875);nightPane*=1.-step(15.5,mod(hkFacadeIndex,32.));';area=.36;
 }
 else if(mask==='hk-frame-fill'){aperture='float nightPane=cityNightRectangle(nightCell,nightAA,.046875,.953125,.171875,.9296875)*(1.-step(15.5,mod(hkFacadeIndex,32.)));';area=.68;}
 else if(mask==='facade-porthole'){aperture='float nightPane=1.-smoothstep(.235,.25+max(nightAA.x,nightAA.y),length(nightCell-vec2(.5,.48)));';area=.18;}
 // Unparameterised glazing is already cut into real windows or covered by
 // real frames. Broad, smooth room regions cannot invent a second frame grid.
 else if(mask==='glass'){aperture='float nightPane=1.;';area=1;}
 else{
  const [gap,low,high]=mask==='footprint'?[.19,.19,.77]:mask==='pane-grid'?[.035,.035,.965]:mask==='boc'?[.04,.045,.955]:mask==='henderson'?[.045,.075,.925]:
   mask==='facade-glass'?[.035,.11,.85]:mask==='facade-old'?[.19,.11,.85]:mask==='facade-stone'?[.145,.11,.85]:[.10,.15,.85];
  const right=mask==='footprint'?.78:1-gap;
  aperture=`float nightPane=cityNightRectangle(nightCell,nightAA,${gap},${right},${low},${high});`;
  area=(right-gap)*(high-low);
  if(mask.startsWith('facade-')){aperture+='nightPane*=smoothstep(.012,.025,abs(nightCell.x-.5));';area*=.95;}
 }
 // One stable shader handles both day and night. No material recreation or
 // additional light/shadow/render pass is needed when the clock advances.
 shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
  if(cityNightFactor>.0001){
   vec2 nightCell=fract(cityNightCell),nightFootprint=fwidth(cityNightCell),nightAA=clamp(nightFootprint,vec2(.001),vec2(.15));
   ${aperture}
   // Average subpixel windows instead of shimmering individual bright pixels.
   nightPane=mix(nightPane,${area.toFixed(5)},smoothstep(.5,1.6,max(nightFootprint.x,nightFootprint.y)));
   ${mask==='hk-facade'||mask==='hk-frame-fill'?'nightPane*=1.-step(15.5,mod(hkFacadeIndex,32.));':''}
   float nightWall=1.-smoothstep(.35,.65,abs(normalize(cityNightNormal).y));
   vec2 nightIndex=floor(cityNightCell);
   float nightRoom=cityNightHash(nightIndex+vec2(19.7,7.3));
   ${mask==='glass'?`vec2 nightBlend=nightCell*nightCell*(3.-2.*nightCell);
   nightRoom=mix(mix(nightRoom,cityNightHash(nightIndex+vec2(20.7,7.3)),nightBlend.x),mix(cityNightHash(nightIndex+vec2(19.7,8.3)),cityNightHash(nightIndex+vec2(20.7,8.3)),nightBlend.x),nightBlend.y);`:''}
   vec3 nightTint=mix(vec3(1.,.67,.34),vec3(.58,.78,1.),smoothstep(.73,.9,nightRoom));
   // Stable seven-window office groups occupy 12% of the facade. Of the rest,
   // 31.82% of individual rooms are lit: .12 + .88 * .3182 = .40 overall.
   // Unoccupied panes receive no artificial glow; do not illuminate the wall.
   float nightOffice=step(.88,cityNightHash(vec2(floor(nightIndex.x/7.),nightIndex.y)+vec2(83.1,41.7)));
   float nightOccupied=max(nightOffice,step(.68181818,nightRoom));
   ${mask==='glass'?`nightOccupied=mix(mix(cityNightRegionOccupied(nightIndex),cityNightRegionOccupied(nightIndex+vec2(1.,0.)),nightBlend.x),mix(cityNightRegionOccupied(nightIndex+vec2(0.,1.)),cityNightRegionOccupied(nightIndex+vec2(1.,1.)),nightBlend.x),nightBlend.y);`:''}
   nightOccupied=mix(nightOccupied,.40,smoothstep(.5,1.6,max(nightFootprint.x,nightFootprint.y)));
   vec3 windowLight=nightPane*nightOccupied*(.65+nightRoom*.9)*nightTint;
   vec2 shoreAxis=cityNightWorld.xz-vec2(178.,-1346.);
   float bearing=dot(shoreAxis,vec2(.995,-.0995))/max(1.,dot(shoreAxis,vec2(.0995,.995)));
   if(bearing>.19&&bearing<.59&&cityNightWorld.z>100.&&cityNightWorld.z<850.){
    windowLight=max(windowLight*.55,occupiedOffices(cityNightWorld,cityNightNormal,0.,false));
   }
   totalEmissiveRadiance+=cityNightFactor*nightWall*windowLight;
  }`);
}

/** Initialise after facade/PBR construction and before compileAsync. update()
 * changes one shared uniform; refresh() is only for explicitly rebuilt models. */
export function createNightLighting(city:T.Object3D){
 const factor={value:0},hooks=new Map<LitMaterial,{compile:LitMaterial['onBeforeCompile'];key:LitMaterial['customProgramCacheKey'];installed:LitMaterial['onBeforeCompile'];mask:Mask}>(),owned=new Set<LitMaterial>();
 const replacements=new Map<T.Mesh,{original:T.Material|T.Material[];replacement:T.Material|T.Material[]}>();let disposed=false,meshes=0;
 function install(material:LitMaterial,mask:Mask){
  const compile=material.onBeforeCompile,key=material.customProgramCacheKey,baseKey=key.call(material);
  const installed:LitMaterial['onBeforeCompile']=function(this:LitMaterial,shader,renderer){compile.call(this,shader,renderer);injectWindows(shader,mask,factor,this.userData.officeRows);};
  hooks.set(material,{compile,key,installed,mask});material.onBeforeCompile=installed;material.customProgramCacheKey=()=>baseKey+'/city-night-windows-v3/'+mask;material.needsUpdate=true;
 }
 function refresh(root:T.Object3D=city){
  if(disposed)return;
  const uses=new Map<T.Material,Usage[]>();
  root.traverse(o=>{if(!(o instanceof T.Mesh))return;const materials=Array.isArray(o.material)?o.material:[o.material];materials.forEach((material,slot)=>{
   if(hooks.has(material as LitMaterial))return;
   const list=uses.get(material)||[];list.push({mesh:o,slot,mask:windowMask(o,material)});uses.set(material,list);
  });});
  const changed=new Map<T.Mesh,T.Material[]>();
  for(const [original,usage] of uses){
   const masks=new Set(usage.map(u=>u.mask).filter((m):m is Mask=>m!==null));if(!masks.size)continue;
   const sharedOutside=usage.some(u=>u.mask===null);
   for(const mask of masks){
    // Keep existing PBR/probe material identity whenever every consumer is a
    // matching building. Isolate only materials also used by scenery/actors.
    const isolated=sharedOutside||masks.size>1,material=(isolated?original.clone():original) as LitMaterial;
    if(isolated){material.onBeforeCompile=original.onBeforeCompile;material.customProgramCacheKey=original.customProgramCacheKey;owned.add(material);}
    install(material,mask);
    for(const u of usage)if(u.mask===mask){meshes++;if(!isolated)continue;let next=changed.get(u.mesh);if(!next){next=(Array.isArray(u.mesh.material)?u.mesh.material:[u.mesh.material]).slice();changed.set(u.mesh,next);}next[u.slot]=material;}
   }
  }
  for(const [mesh,materials] of changed){const original=mesh.material,replacement=Array.isArray(original)?materials:materials[0];replacements.set(mesh,{original,replacement});mesh.material=replacement;}
 }
 refresh();
 return {update(value:number){if(!disposed)factor.value=Number.isFinite(value)?T.MathUtils.clamp(value,0,1):0;},reset(){factor.value=0;},refresh,
  stats(){return {factor:factor.value,targetWindowOccupancy:.40,materials:hooks.size,meshes,isolatedMaterials:owned.size,masks:[...new Set([...hooks.values()].map(h=>h.mask))],extraLights:0,extraPasses:0};},
  dispose(){if(disposed)return;disposed=true;factor.value=0;for(const [mesh,{original,replacement}]of replacements)if(mesh.material===replacement)mesh.material=original;
   for(const [material,hook]of hooks)if(material.onBeforeCompile===hook.installed){material.onBeforeCompile=hook.compile;material.customProgramCacheKey=hook.key;material.needsUpdate=true;}
   owned.forEach(m=>m.dispose());owned.clear();hooks.clear();replacements.clear();}
 };
}
