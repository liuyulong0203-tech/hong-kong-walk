import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// The reference placement is on the entrance court, between the green glass
// return and the front colonnade. Coordinates use the existing building frame.
export const HENDERSON_WATER_SCULPTURE={x:8.7,z:8.1,radius:2.05,height:3.34};
export function hendersonWaterSculptureBlocked(x:number,z:number,y:number){
 const C=HENDERSON_WATER_SCULPTURE;
 return y>-.5&&y<1.6&&Math.hypot(x-C.x,z-C.z)<C.radius+.22||y>=1.6&&y<C.height+.85&&Math.hypot(x-C.x,z-C.z)<1.12;
}

/** Clear cylindrical vortex vessel over a moss-filled, rounded granite basin. */
export function createHendersonWaterSculpture(frame:{x:number;z:number;base:number;yaw:number},environment?:T.Texture){
 const C=HENDERSON_WATER_SCULPTURE,root=new T.Group();root.name='Henderson_clear_vortex_water_sculpture';
 const c=Math.cos(frame.yaw),s=Math.sin(frame.yaw);root.position.set(frame.x+C.x*c+C.z*s,frame.base,frame.z-C.x*s+C.z*c);
 const granitePixels=new Uint8Array(128*128*4);let seed=24891;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<128*128;i++){const n=122+Math.floor(random()*65);granitePixels.set([n,n+2,n+1,255],i*4);}
 const grain=new T.DataTexture(granitePixels,128,128);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(12,2);grain.colorSpace=T.SRGBColorSpace;grain.needsUpdate=true;
 const granite=new T.MeshStandardMaterial({name:'Henderson_vortex_granite',color:0x939590,map:grain,roughness:.84});
 const steel=new T.MeshPhysicalMaterial({name:'Henderson_vortex_brushed_steel',color:0xa7b0ab,metalness:.94,roughness:.23,envMap:environment??null});
 const glass=new T.MeshPhysicalMaterial({name:'Henderson_vortex_clear_vessel',color:0xe4efe7,transparent:true,opacity:.30,depthWrite:false,thickness:.7,ior:1.46,attenuationColor:0xc9e6d4,attenuationDistance:8,roughness:.045,metalness:.12,clearcoat:1,envMap:environment??null,envMapIntensity:1.8,side:T.DoubleSide});glass.userData.preserveOptics=true;
 const water=new T.MeshPhysicalMaterial({name:'Henderson_vortex_clear_water',color:0xb7d1c2,transparent:true,opacity:.64,depthWrite:false,roughness:.065,metalness:.62,envMap:environment??null,envMapIntensity:1.8,side:T.DoubleSide});water.userData.preserveOptics=true;
 const add=(g:T.BufferGeometry,m:T.Material,name:string)=>{const mesh=new T.Mesh(g,m);mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=!(m as T.MeshStandardMaterial).transparent;root.add(mesh);return mesh;};
 const lathe=(points:number[][],m:T.Material,name:string,segments=96)=>add(new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),segments),m,name);
 const ring=(radius:number,tube:number,y:number,m:T.Material,name:string)=>{const mesh=add(new T.TorusGeometry(radius,tube,10,128),m,name);mesh.rotation.x=Math.PI/2;mesh.position.y=y;return mesh;};
 // Building transforms operate on static geometry. Bake the decorative batches
 // so their tiny shapes move with the basin when Henderson is repositioned.
 const bake=(instances:T.InstancedMesh)=>{const geometries:T.BufferGeometry[]=[],matrix=new T.Matrix4(),color=new T.Color();for(let i=0;i<instances.count;i++){instances.getMatrixAt(i,matrix);const geo=instances.geometry.clone().applyMatrix4(matrix);if(instances.instanceColor){instances.getColorAt(i,color);geo.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:geo.attributes.position.count},()=>color.toArray()).flat(),3));}geometries.push(geo);}const merged=mergeGeometries(geometries)!,mat=instances.material as T.MeshStandardMaterial;if(instances.instanceColor)mat.vertexColors=true;const mesh=add(merged,mat,instances.name);mesh.userData.decorativeCount=instances.count;for(const g of geometries)g.dispose();instances.geometry.dispose();return mesh;};
 lathe([[1.77,.07],[1.97,.07],[2.04,.13],[2.05,.24],[2.01,.36],[1.94,.42],[1.82,.43],[1.77,.39],[1.77,.07]],granite,'Henderson_vortex_rounded_granite_basin');
 ring(1.79,.048,.385,steel,'Henderson_vortex_inner_metal_rim');
 const seam=new T.MeshStandardMaterial({color:0x545d57,roughness:.95});
 for(let i=0;i<12;i++){const a=i*Math.PI/6,points=[[1.78,.39],[1.84,.433],[1.95,.42],[2.02,.35],[2.053,.23],[2.04,.13]].map(([r,y])=>new T.Vector3(r*Math.cos(a),y,r*Math.sin(a)));add(new T.TubeGeometry(new T.CatmullRomCurve3(points),16,.008,4,false),seam,'Henderson_vortex_stone_segment_joint');}
 const soil=add(new T.CylinderGeometry(1.77,1.77,.13,80),new T.MeshStandardMaterial({color:0x3b4930,roughness:1}),'Henderson_vortex_moss_bed');soil.position.y=.24;
 const mossMat=new T.MeshStandardMaterial({name:'Henderson_vortex_living_moss',color:0xffffff,roughness:1}),moss=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),mossMat,440),dummy=new T.Object3D(),color=new T.Color();moss.name='Henderson_vortex_moss_cushions';moss.receiveShadow=true;
 for(let i=0;i<440;i++){const a=random()*Math.PI*2,r=1.72*Math.sqrt(random()),scale=.09+random()*.13;dummy.position.set(r*Math.cos(a),.30+random()*.055,r*Math.sin(a));dummy.scale.set(scale,.055+random()*.075,scale*(.7+random()*.5));dummy.rotation.set(random()*.3,random()*Math.PI,0);dummy.updateMatrix();moss.setMatrixAt(i,dummy.matrix);moss.setColorAt(i,color.setHSL(.18+random()*.09,.68+random()*.2,.07+random()*.10));}bake(moss);
 // The base is rounded, the upper walls are vertical, and the mouth stays open.
 lathe([[0,.48],[.28,.50],[.55,.58],[.77,.73],[.91,.97],[.97,1.25],[.98,1.55],[.98,3.26],[.965,3.30],[.943,3.29],[.94,1.55],[.93,1.27],[.875,1.02],[.74,.79],[.52,.64],[.27,.56],[0,.54]],glass,'Henderson_vortex_thick_clear_cylindrical_vessel',128);
 ring(.961,.018,3.294,glass,'Henderson_vortex_polished_glass_lip');
 const foot=add(new T.CylinderGeometry(.28,.35,.11,48),steel,'Henderson_vortex_recessed_support');foot.position.y=.45;
 // One continuous free surface falls from the flat annulus to the deep funnel.
 const funnel:number[][]=[];for(let i=0;i<=80;i++){const r=.045+i/80*.894,y=3.205-2.52*Math.exp(-Math.pow(r/.17,1.48));funnel.push([r,y]);}
 const surface=lathe(funnel,water,'Henderson_vortex_water_funnel_surface',128);surface.renderOrder=2;
 const swirlTime={value:0},swirlMaterial=new T.ShaderMaterial({name:'Henderson_vortex_flowing_highlights',transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:swirlTime},vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv; varying float vHeight;
void main(){vUv=uv;vHeight=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
#include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <logdepthbuf_pars_fragment>
uniform float time; varying vec2 vUv; varying float vHeight;
void main(){
#include <logdepthbuf_fragment>
float spiral=sin(vUv.x*75.398-vHeight*28.0+time*4.2);float fine=sin(vUv.x*138.23+vHeight*47.0-time*6.0);float crest=pow(max(0.,spiral),22.0)*.58+pow(max(0.,fine),38.0)*.14;float rim=smoothstep(3.1,3.2,vHeight);gl_FragColor=vec4(mix(vec3(.57,.78,.73),vec3(.96,.97,.85),crest),crest*(.70-rim*.35));
}`});
 const glowSurface=surface.geometry.clone();add(glowSurface,swirlMaterial,'Henderson_vortex_spinning_water_ribbons').renderOrder=3;
 const pebbleMat=new T.MeshStandardMaterial({color:0xc7c7ad,roughness:.9}),pebbles=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),pebbleMat,32);pebbles.name='Henderson_vortex_scattered_stones';
 for(let i=0;i<32;i++){const a=random()*Math.PI*2,r=.8+random()*.85;dummy.position.set(r*Math.cos(a),.36,r*Math.sin(a));dummy.scale.set(.035+random()*.045,.025+random()*.025,.03+random()*.05);dummy.rotation.set(random(),random(),random());dummy.updateMatrix();pebbles.setMatrixAt(i,dummy.matrix);}bake(pebbles);
 const lamp=new T.MeshStandardMaterial({color:0xffecc4,emissive:0xffd280,emissiveIntensity:.9});
 for(let i=0;i<12;i++){const a=i*Math.PI/6,x=1.70*Math.cos(a),z=1.70*Math.sin(a),body=add(new T.CylinderGeometry(.055,.064,.12,12),steel,'Henderson_vortex_recessed_uplight');body.position.set(x,.40,z);const lens=add(new T.CircleGeometry(.046,16),lamp,'Henderson_vortex_warm_uplight_lens');lens.rotation.x=-Math.PI/2;lens.position.set(x,.462,z);}
 root.userData={reference:'User supplied cylindrical vortex fountain and marked court position',localPosition:[C.x,C.z],radius:C.radius,height:C.height,uplights:12};
 return {root,update:(seconds:number)=>{swirlTime.value=seconds;}};
}
