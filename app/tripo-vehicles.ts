import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
import {rebuildMcLarenWheels} from './mclaren-wheels';

let p1Headlamp:T.MeshStandardMaterial|undefined,p1Taillamp:T.MeshStandardMaterial|undefined;
function addMcLarenLamps(root:T.Group){
 // The imported lamp housings are part of the paint texture. These thin lenses
 // follow their actual outline, in metres, on all four audited source LODs.
 if(!p1Headlamp){p1Headlamp=new T.MeshStandardMaterial({color:0xbcd5e3,emissive:0xe9f7ff,emissiveIntensity:.04,roughness:.22});p1Headlamp.name='vehicle-headlamp';}
 if(!p1Taillamp){p1Taillamp=new T.MeshStandardMaterial({color:0x5b0b10,emissive:0xff2237,emissiveIntensity:.04,roughness:.3});p1Taillamp.name='vehicle-taillamp';}
 const front=[[.64,.61,2.045],[.75,.675,1.902],[.88,.717,1.778],[.97,.716,1.702],[1.01,.682,1.680],[1.012,.626,1.711],[.968,.526,1.815]];
 const rear=[[.62,.77,-2.166],[.75,.77,-2.112],[.86,.776,-2.050],[.96,.786,-1.970]];
 for(const side of [-1,1])for(const [outline,material,segments] of [[front,p1Headlamp,18],[rear,p1Taillamp,10]] as const){
  const curve=new T.CatmullRomCurve3(outline.map(([x,y,z])=>new T.Vector3(x*side,y,z)));
  const lens=new T.Mesh(new T.TubeGeometry(curve,segments,.012,5,false),material);
  lens.name=`P1_${outline===front?'headlamp':'taillamp'}_${side<0?'left':'right'}`;root.add(lens);
 }
}

// User-supplied Tripo models, reduced offline with their original UV/PBR maps.
// Geometry is already in metres, resting at y=0 and pointing along +Z.
async function loadModel(file:string){
 const loader=new GLTFLoader();
 let scene:T.Group;
 if(file==='mclaren-p1-full'){
  // Lossless gzip/chunking changes transport size only; all source triangles,
  // positions, normals, UVs and original embedded textures are retained.
  const fetchOk=async(url:string)=>{const r=await fetch(url);if(!r.ok)throw Error('完整车模加载失败：'+r.status);return r;};
  const manifest=await (await fetchOk('/vehicles/mclaren-p1-full.json')).json() as {parts:string[];bytes:number};
  const parts=await Promise.all((manifest.parts as string[]).map(async name=>(await fetchOk('/vehicles/'+name)).arrayBuffer()));
  const stream=new Blob(parts).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer=await new Response(stream).arrayBuffer();
  if(buffer.byteLength!==manifest.bytes)throw Error('完整车模文件不完整');
  scene=(await loader.parseAsync(buffer,'/vehicles/')).scene;
 }else scene=(await loader.loadAsync('/vehicles/'+file+'.glb'+(file.startsWith('mclaren-p1')?'?v=lod-20260928':'' ))).scene;
 const root=scene.children[0] as T.Group;scene.remove(root);root.userData.preserveUV=true;
 const materials=new Map<T.Material,T.MeshPhysicalMaterial>();
 root.traverse(o=>{if(!(o instanceof T.Mesh))return;
  const original=o.material as T.MeshStandardMaterial;let m=materials.get(original);
  if(!m){m=new T.MeshPhysicalMaterial();T.MeshStandardMaterial.prototype.copy.call(m,original);m.name='tripo-'+file+'-finish';m.userData.preserveOptics=true;
   // Use the supplied roughness/metallic maps, not a uniformly chrome finish.
   m.clearcoat=.3;m.clearcoatRoughness=.16;m.envMapIntensity=.85;
   if(file.startsWith('mclaren-p1')){
    // Broad paint highlights remain reflective without amplifying scan/decimation noise.
    m.clearcoat=.24;m.clearcoatRoughness=.24;
    m.onBeforeCompile=shader=>{shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=max(roughnessFactor,.26);');};
    m.customProgramCacheKey=()=> 'p1-paint-smooth-lod-v1';
   }
   const normalStrength=file.startsWith('mclaren-p1')?.05:.12;m.normalScale.set(normalStrength,normalStrength);for(const map of [m.map,m.normalMap,m.roughnessMap,m.metalnessMap])if(map)map.anisotropy=4;
   materials.set(original,m);
  }o.material=m;o.castShadow=o.receiveShadow=true;
 });
 for(const old of materials.keys())old.dispose();return root;
}

export async function loadMcLaren(file='mclaren-p1'){
 const root=await loadModel(file);root.userData.kind='mclaren';root.userData.nominalBodyLength=4.6;root.userData.nominalBodyWidth=2.51;
 rebuildMcLarenWheels(root,file.endsWith('-far')?'far':file.endsWith('-drive')?'drive':'near');
 const glass=new T.MeshPhysicalMaterial({color:0x10252e,metalness:0,roughness:.075,ior:1.52,specularIntensity:1,clearcoat:1,clearcoatRoughness:.065,transparent:true,opacity:.88,depthWrite:false,envMapIntensity:1.05});
 glass.name='tripo-mclaren-p1-glass';glass.userData.preserveOptics=true;
 // Thin tinted glazing: refract the cached city environment through its surface
 // normal. This avoids rendering this entire 5 km city a second time every frame.
 glass.onBeforeCompile=shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
   #if defined( USE_ENVMAP ) && defined( ENVMAP_TYPE_CUBE_UV )
    vec3 glassRay = refract(-geometryViewDir, geometryNormal, 1.0 / 1.52);
    vec3 glassWorldRay = inverseTransformDirection(glassRay, viewMatrix);
    vec3 glassThrough = textureCubeUV(envMap, glassWorldRay, 0.065).rgb * envMapIntensity;
    float glassFresnel = 0.0425 + 0.9575 * pow(1.0 - saturate(dot(geometryNormal,geometryViewDir)),5.0);
    outgoingLight += glassThrough * vec3(0.28,0.39,0.43) * (1.0-glassFresnel) * 0.12;
   #endif
   #include <opaque_fragment>`);
 };
 glass.customProgramCacheKey=()=> 'tripo-tinted-glass-city-refraction-v1';
 root.getObjectByName('glass')?.traverse(o=>{if(o instanceof T.Mesh){o.material=glass;o.castShadow=false;
  // Photogrammetric normals carry reflected-image creases. Weld UV seams for
  // smooth physical window normals; glazing no longer uses the baked image.
  const old=o.geometry,geometry=old.clone();geometry.deleteAttribute('normal');geometry.deleteAttribute('uv');
  o.geometry=mergeVertices(geometry,.003);o.geometry.computeVertexNormals();geometry.dispose();old.dispose();
 }});
 // A compact dark cabin gives the new glazing real depth without showing through to the road.
 const cabin=new T.MeshStandardMaterial({color:0x131b20,roughness:.75});cabin.name='tripo-mclaren-p1-cabin';
 const add=(x:number,y:number,z:number,w:number,h:number,d:number)=>{const m=new T.Mesh(new T.BoxGeometry(w,h,d),cabin);m.position.set(x,y,z);root.add(m);return m;};
 add(0,.48,-.2,1.6,.08,1.9);add(0,.78,.72,1.35,.16,.22);
 for(const x of [-.41,.41]){add(x,.58,-.2,.54,.16,.58);const seat=add(x,.84,-.48,.52,.6,.12);seat.rotation.x=-.12;}
 addMcLarenLamps(root);
 return root;
}

export async function loadPoliceHelicopter(){
 const root=await loadModel('police-helicopter'),rotor=root.getObjectByName('main-rotor')!,tailRotor=root.getObjectByName('tail-rotor')!,body=root.getObjectByName('body')!;
 if(!rotor||!tailRotor||!body)throw Error('直升机模型缺少旋翼部件');
 // The source has opaque windows and no interior; its first-person camera sits ahead of the nose.
 return {root,rotor,tailRotor,setCockpit(_value:boolean){}};
}

export type McLarenLODs={near:T.Group;drive:T.Group;far:T.Group};
/** All three share the same finishes and textures; only the geometry changes. */
export async function loadMcLarenLODs():Promise<McLarenLODs>{
 if(new URLSearchParams(window.location.search).get('p1')!=='lite'){
  const full=await loadMcLaren('mclaren-p1-full'),far=await loadMcLaren('mclaren-p1-far');
  return {near:full,drive:full,far};
 }
 const [near,drive,far]=await Promise.all(['mclaren-p1','mclaren-p1-drive','mclaren-p1-far'].map(loadMcLaren));
 const shared=new Map<string,T.Material>();
 near.traverse(o=>{if(o instanceof T.Mesh)shared.set((o.material as T.Material).name,o.material as T.Material);});
 for(const root of [drive,far]){const obsolete=new Set<T.Material>(),textures=new Set<T.Texture>();
  root.traverse(o=>{if(!(o instanceof T.Mesh))return;const old=o.material as T.MeshStandardMaterial;
   const name=old.name.replace(/mclaren-p1-(drive|far)-finish/,'mclaren-p1-finish'),replacement=shared.get(name);
   if(replacement&&replacement!==old){obsolete.add(old);for(const value of Object.values(old))if(value instanceof T.Texture)textures.add(value);o.material=replacement;}
  });obsolete.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
 }
 return {near,drive,far};
}
