import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

// CC BY 4.0 Car Concept / DGG, Eric Chadwick; ShenChengJi geometry derivative.
// Full provenance and the changes for this city are in /licenses/harbour-gt.txt.
const centres:Record<string,number[]>={lf:[-.856392,.440632,-1.431155],rf:[.857430,.440632,-1.429190],lr:[-.862556,.440631,1.781486],rr:[.861845,.440631,1.781486]};
export async function loadHarbourGT(){
 const {scene:source}=await new GLTFLoader().loadAsync('/vehicles/harbour-gt.glb');
 const root=new T.Group();root.name='Harbour_GT';root.userData.preserveUV=true;
 const rotation=new T.Matrix4().makeRotationY(Math.PI),materials=new Map<T.Material,T.MeshPhysicalMaterial>(),wheels=new Map<string,T.Group>();
 const grainData=new Uint8Array(64*64*4);let seed=9284;
 for(let i=0;i<grainData.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;grainData.set([127+(seed&3),127+((seed>>>4)&3),255,255],i);}
 const grain=new T.DataTexture(grainData,64,64);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(32,32);grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true;
 function finish(old:T.Material){
  let m=materials.get(old);if(m)return m;
  m=new T.MeshPhysicalMaterial();T.MeshStandardMaterial.prototype.copy.call(m,old);m.name='harbour-gt-'+old.name;m.envMapIntensity=1.05;
  switch(old.name){
   case 'carpaint':m.color.set(0x356f7d);m.metalness=.36;m.roughness=.26;m.clearcoat=1;m.clearcoatRoughness=.10;m.normalMap=grain;m.normalScale.set(.045,.045);break;
   case 'car_glass':m.color.set(0x25383f);m.metalness=.05;m.roughness=.085;m.clearcoat=1;m.clearcoatRoughness=.065;m.transparent=true;m.opacity=.80;m.depthWrite=false;break;
   case 'wheel_alloy':m.color.set(0xb3a489);m.metalness=.94;m.roughness=.24;break;
   case 'car_chrome':m.color.set(0xbac6cd);m.metalness=1;m.roughness=.21;break;
   case 'car_caliper':m.color.set(0xc48238);m.metalness=.45;m.roughness=.33;break;
   case 'car_leather':m.color.set(0xa49983);m.metalness=0;m.roughness=.77;break;
   case 'car_trim':m.color.set(0x202a30);m.metalness=.18;m.roughness=.42;break;
   case 'led':m.color.set(0x15232b);m.emissive.set(0);m.emissiveIntensity=0;m.metalness=.25;m.roughness=.18;break;
   case 'redled':m.color.set(0x8b1019);m.emissive.set(0xff2434);m.emissiveIntensity=1.1;break;
   case 'wheel_rubber':m.color.set(0x222529);m.roughness=.85;break;
  }
  materials.set(old,m);return m;
 }
 source.updateMatrixWorld(true);
 source.traverse(o=>{if(!(o instanceof T.Mesh))return;
  const geo=o.geometry.clone().applyMatrix4(o.matrixWorld).applyMatrix4(rotation),m=finish(o.material as T.Material),mesh=new T.Mesh(geo,m);mesh.name=o.name;
  const wheel=o.name.match(/^wheel_([lr][fr])_/);
  if(wheel){const key=wheel[1];let pivot=wheels.get(key);if(!pivot){pivot=new T.Group();pivot.name='wheel-'+key;pivot.position.fromArray(centres[key]).applyMatrix4(rotation);pivot.userData.radius=.440402;wheels.set(key,pivot);root.add(pivot);}geo.translate(-pivot.position.x,-pivot.position.y,-pivot.position.z);pivot.add(mesh);}else root.add(mesh);
 });
 const trim=new T.MeshPhysicalMaterial({color:0x1b242b,metalness:.25,roughness:.35,clearcoat:.6});trim.name='harbour-gt-custom-trim';
 const metal=new T.MeshPhysicalMaterial({color:0xb3a489,metalness:.95,roughness:.25});metal.name='harbour-gt-custom-metal';
 const lamp=new T.MeshPhysicalMaterial({color:0xd4edff,emissive:0xbee7ff,emissiveIntensity:3.0,roughness:.2});lamp.name='harbour-gt-twin-blade-lamps';
 function tube(name:string,points:number[][],radius:number,mat:T.Material){const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p as [number,number,number])));const mesh=new T.Mesh(new T.TubeGeometry(curve,16,radius,6,false),mat);mesh.name=name;root.add(mesh);return mesh;}
 // Twin light blades replace the donor's hooked lamps. Their positions follow its lens recess.
 for(const side of [-1,1])for(const dy of [0,.028])tube('GT_twin_blade',[ [side*.436,.743+dy,2.31],[side*.548,.755+dy,2.253],[side*.68,.775+dy,2.17]],.0075,lamp);
 for(const side of [-1,1]){
  tube('GT_front_splitter',[[0,.167,2.481],[side*.45,.165,2.427],[side*.78,.16,2.33]],.014,trim);
  const sill:number[][]=[];root.updateMatrixWorld(true);
  for(let z=-1.2;z<=.85;z+=.2){const hit=new T.Raycaster(new T.Vector3(side*3,.29,z),new T.Vector3(-side,0,0)).intersectObjects([root.getObjectByName('car_paint')!,root.getObjectByName('car_trim')!])[0];if(hit)sill.push([hit.point.x+side*.008,.29,z]);}
  if(sill.length>1)tube('GT_sill_inlay',sill,.006,metal);
 }
 // Fit a small independent geometric badge directly above the nose surface.
 const paint=root.getObjectByName('car_paint') as T.Mesh;paint.updateMatrixWorld(true);
 const ray=new T.Raycaster(new T.Vector3(0,.57,4),new T.Vector3(0,0,-1));const hit=ray.intersectObject(paint)[0];
 if(hit){const z=hit.point.z+.012;tube('GT_nose_badge',[[-.065,.592,z],[0,.557,z+.004],[.065,.592,z]],.007,metal);}
 // Low, swept rear lip differentiates the silhouette without interrupting body curvature.
 tube('GT_rear_lip',[[-.78,.975,-1.98],[-.43,1.009,-2.04],[0,1.02,-2.055],[.43,1.009,-2.04],[.78,.975,-1.98]],.022,trim);
 root.userData={...root.userData,kind:'harbourgt',forward:'+Z',nominalBodyLength:5,nominalBodyWidth:2.1,source:'Car Concept / DGG & Eric Chadwick / CC BY 4.0; ShenChengJi derivative'};
 // Geometry was copied above; the source's texture objects remain in use by the tyre finish.
 source.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
 for(const m of materials.keys())m.dispose();
 return root;
}
