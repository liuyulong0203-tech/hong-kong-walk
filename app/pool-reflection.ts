import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import * as T from 'three';
import {configurePoolWater} from './pool-water-material';

export type PoolReflectionQuality='auto'|'low'|'medium'|'balanced'|'high'|'ultra';
/** Retain the existing pool geometry and animated surface, with no planar
 * capture, offscreen scene, render target or duplicate building meshes. The
 * exported name remains compatible with the world's existing pool setup. */
export function createPoolReflection(_scene:T.Scene,city:T.Group,name='Ornamental_pool_water',coplanarNames:string[]=[]){
 const original=city.getObjectByName(name) as T.Mesh|undefined;
 const setQuality=(_quality:PoolReflectionQuality)=>{};
 if(!original?.parent)return {setQuality,stats:()=>({captures:0,cacheHits:0,resolution:0,waterUpdates:0}),dispose(){}};
 original.updateWorldMatrix(true,false);
 const retiredMaterials=new Set<T.Material>();
 const retire=(mesh:T.Mesh)=>{for(const material of Array.isArray(mesh.material)?mesh.material:[mesh.material])retiredMaterials.add(material);};
 retire(original);
 // Keep the previous single draw for disconnected basins while retaining their
 // exact world-space outlines. These are water meshes, never city clones.
 if(coplanarNames.length){
  const parts=[original.geometry.index?original.geometry.toNonIndexed():original.geometry.clone()],inverse=original.matrixWorld.clone().invert(),extras:T.Mesh[]=[];
  for(const extraName of new Set(coplanarNames)){const extra=city.getObjectByName(extraName) as T.Mesh|undefined;if(!extra||extra===original)continue;extra.updateWorldMatrix(true,false);const geometry=(extra.geometry.index?extra.geometry.toNonIndexed():extra.geometry.clone()).applyMatrix4(inverse.clone().multiply(extra.matrixWorld));parts.push(geometry);extras.push(extra);}
  // The water shader derives its normal from ripples in world coordinates.
  // Keeping only position also allows basins with different UV/normal layouts
  // to share this draw, without changing the original pool boundaries.
  parts.forEach(p=>{for(const attribute of Object.keys(p.attributes))if(attribute!=='position')p.deleteAttribute(attribute);});const merged=mergeGeometries(parts,false);parts.forEach(p=>p.dispose());
  if(merged){original.geometry.dispose();original.geometry=merged;for(const extra of extras){retire(extra);extra.removeFromParent();extra.geometry.dispose();}}
 }
 const material=new T.ShaderMaterial({side:T.DoubleSide}),disposeWater=configurePoolWater(material);original.material=material;original.renderOrder=-10;retiredMaterials.forEach(m=>m.dispose());
 let waterUpdates=0,disposed=false;
 original.onBeforeRender=(_renderer,mainScene,camera)=>{
  if(disposed||original.material!==material)return;
  waterUpdates++;material.uniforms.waterTime.value=performance.now()/1000;
  const light=mainScene.children.find(o=>o instanceof T.DirectionalLight) as T.DirectionalLight|undefined,ambient=mainScene.children.find(o=>o instanceof T.HemisphereLight) as T.HemisphereLight|undefined;
  if(light){material.uniforms.waterSunDirection.value.copy(light.position).sub(light.target.position).normalize();material.uniforms.waterSunColor.value.copy(light.color);}
  material.uniforms.waterSunIntensity.value=light?.intensity??0;material.uniforms.waterAmbient.value=ambient?.intensity??0;
  material.uniforms.waterOrtho.value=(camera as T.OrthographicCamera).isOrthographicCamera?1:0;camera.getWorldDirection(material.uniforms.waterViewDirection.value).negate();
 };
 return {setQuality,stats:()=>({captures:0,cacheHits:0,resolution:0,waterUpdates}),dispose(){if(disposed)return;disposed=true;disposeWater();original.geometry.dispose();material.dispose();original.removeFromParent();}};
}
