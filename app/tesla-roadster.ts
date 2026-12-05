import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export type TeslaRoadsterLODs={near:T.Group;far:T.Group};
export const TESLA_ROADSTER_DIMENSIONS={length:4.7,width:2.134,height:1.154,wheelbase:2.8294} as const;

function roadsterWheels(root:T.Group,far:boolean,materials:{rubber:T.Material;dark:T.Material;alloy:T.Material}){
 const radius=.3572,width=.265,rim=radius*.77,segments=far?24:48;
 const profile=[[-width/2,rim],[-width/2,radius*.9],[-width*.38,radius*.985],[-width*.27,radius],[width*.27,radius],[width*.38,radius*.985],[width/2,radius*.9],[width/2,rim],[-width/2,rim]].map(([x,r])=>new T.Vector2(r,x));
 const tyre=new T.LatheGeometry(profile,segments);tyre.rotateZ(Math.PI/2);
 const disc=new T.CylinderGeometry(rim,rim,width*.89,segments);disc.rotateZ(Math.PI/2);
 const ring=new T.TorusGeometry(rim,.009,5,segments);ring.rotateY(Math.PI/2);
 const hub=new T.CylinderGeometry(.05,.05,width+.015,far?12:24);hub.rotateZ(Math.PI/2);
 const spokes:number[]=[];
 for(const side of [-1,1])for(let n=0;n<5;n++){
  const a=n*Math.PI*2/5,points=[[.043,a-.12],[rim*.97,a-.16],[rim*.98,a+.20],[.135,a+.51],[.058,a+.85]].map(([r,t])=>[side*(width*.5+.004),Math.sin(t)*r,Math.cos(t)*r]);
  for(let i=1;i<points.length-1;i++)spokes.push(...points[0],...points[i],...points[i+1]);
 }
 const blade=new T.BufferGeometry();blade.setAttribute('position',new T.Float32BufferAttribute(spokes,3));blade.computeVertexNormals();
 for(const key of ['lf','rf','lr','rr']){
  const pivot=root.getObjectByName('wheel-'+key)!;
  const add=(geometry:T.BufferGeometry,material:T.Material,x=0)=>{const m=new T.Mesh(geometry,material);m.position.x=x;pivot.add(m);};
  add(tyre,materials.rubber);add(disc,materials.dark);add(hub,materials.alloy);add(blade,materials.alloy);
  add(ring,materials.alloy,width*.5);add(ring,materials.alloy,-width*.5);
 }
}

/** User-supplied Tripo geometry, reduced offline with its original UVs and image.
 * Fused scan wheels are replaced by round, independent five-spoke running gear.
 * Near/far meshes share one 2048px texture and all finishes; no dynamic lights. */
export async function loadTeslaRoadsterLODs():Promise<TeslaRoadsterLODs>{
 const loader=new GLTFLoader();
 const [nearAsset,farAsset]=await Promise.all([
  loader.loadAsync('/vehicles/tesla-roadster.glb'),
  loader.loadAsync('/vehicles/tesla-roadster-far.glb'),
 ]);
 const near=nearAsset.scene,far=farAsset.scene;
 const oldMaterials=new Set<T.Material>(),oldTextures=new Set<T.Texture>();
 let source:T.MeshStandardMaterial|undefined;
 near.traverse(o=>{if(o instanceof T.Mesh&&!source)source=o.material as T.MeshStandardMaterial;});
 if(!source)throw Error('Roadster 车模没有可显示的网格');
 const finish=new T.MeshPhysicalMaterial();T.MeshStandardMaterial.prototype.copy.call(finish,source);
 finish.name='tesla-roadster-original-finish';finish.metalness=.34;finish.roughness=.39;
 finish.clearcoat=.22;finish.clearcoatRoughness=.22;finish.envMapIntensity=.65;
 finish.userData.preserveOptics=true;finish.userData.nightLighting=false;
 if(finish.map)finish.map.anisotropy=4;
 const headlamp=new T.MeshStandardMaterial({name:'vehicle-headlamp',color:0xc8dce5,emissive:0xe3f4ff,emissiveIntensity:.04,roughness:.24});
 const taillamp=new T.MeshStandardMaterial({name:'vehicle-taillamp',color:0x65121a,emissive:0xff2238,emissiveIntensity:.04,roughness:.27});
 const wheelMaterials={
  rubber:new T.MeshStandardMaterial({name:'roadster-rubber',color:0x15171a,roughness:.88}),
  dark:new T.MeshStandardMaterial({name:'roadster-dark-rim',color:0x252b31,metalness:.66,roughness:.35}),
  alloy:new T.MeshStandardMaterial({name:'roadster-alloy',color:0x9ba4ad,metalness:.82,roughness:.3,side:T.DoubleSide}),
 };
 for(const root of [near,far]){
  root.name='Tesla_Roadster';root.userData={...root.userData,kind:'teslaroadster',forward:'+Z',preserveUV:true,nominalBodyLength:4.7,nominalBodyWidth:2.134,nominalRoofHeight:1.154,wheelbase:2.8294,source:'User-supplied 未来汽车3d模型.glb; original UV and texture retained'};
  // GLTF groups are flattened only at the outer container, retaining wheel pivots.
  if(root.children.length===1&&root.children[0].name==='Tesla_Roadster'){
   const container=root.children[0];for(const child of [...container.children])root.add(child);root.remove(container);
  }
  root.traverse(o=>{if(!(o instanceof T.Mesh))return;
   const material=o.material as T.MeshStandardMaterial;oldMaterials.add(material);
   for(const value of Object.values(material))if(value instanceof T.Texture)oldTextures.add(value);
   o.material=finish;o.castShadow=false;o.receiveShadow=true;
  });
  root.updateMatrixWorld(true);
  const body=root.getObjectByName('body');
  if(!body||!['lf','rf','lr','rr'].every(key=>root.getObjectByName('wheel-'+key)))throw Error('Roadster 车模缺少车身或四轮节点');
  roadsterWheels(root,root===far,wheelMaterials);
  // Thin fitted lens strips make the textured headlights respond to city time.
  // The same existing instanced halo/road-pool system handles their night glow.
  for(const rear of [false,true])for(const side of [-1,1]){
   const points:T.Vector3[]=[],height=rear?.69:.43;
   for(let i=0;i<=6;i++){
    const x=side*(rear?.055+i*.125:.28+i*.085),start=new T.Vector3(x,height,rear?-3:3);
    const ray=new T.Raycaster(start,new T.Vector3(0,0,rear?1:-1)),hit=ray.intersectObject(body,true)[0];
    if(hit)points.push(hit.point.clone().add(new T.Vector3(0,0,rear?-.012:.012)));
   }
   if(points.length<2)throw Error('Roadster 车灯贴合失败');
   const curve=new T.CatmullRomCurve3(points),lens=new T.Mesh(new T.TubeGeometry(curve,12,rear?.009:.007,5,false),rear?taillamp:headlamp);
   lens.name=`roadster-${rear?'tail':'head'}lamp-${side<0?'left':'right'}`;root.add(lens);
  }
 }
 // Only the near source image remains in use; both LODs use that same texture.
 oldMaterials.forEach(m=>m.dispose());oldTextures.forEach(t=>{if(t!==finish.map)t.dispose();});
 return {near,far};
}
