import * as T from 'three';

export type VehicleLampLayout={front:T.Vector3[];rear:T.Vector3[]};
const headNames=new Set(['vehicle-headlamp','luxury-led','harbour-gt-twin-blade-lamps','scooter-headlamp']);
const tailNames=new Set(['vehicle-taillamp','luxury-taillamp','harbour-gt-redled','scooter-taillamp']);
function lampKind(material:T.Material){return headNames.has(material.name)?'front':tailNames.has(material.name)?'rear':null;}

/** Existing lamp lenses plus two shared instanced texture draws. No real-time
 * lights, shadow maps or scene traversal in the render loop. */
export function createVehicleNightLights(capacity=128){
 const root=new T.Group();root.name='Night_vehicle_lamp_textures';root.userData.nightLighting=false;
 const materials=new Map<T.MeshStandardMaterial,{intensity:number;toneMapped:boolean}>();
 const white=new T.Color(0xd7edff),red=new T.Color(0xff2738);
 const position=new T.Vector3(),size=new T.Vector3(),rotation=new T.Quaternion(),matrix=new T.Matrix4(),local=new T.Matrix4();
 const frontRotation=new T.Quaternion(),backRotation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),Math.PI),euler=new T.Euler(0,0,0,'YXZ');
 let factor=0,count=0,lampCount=0,disposed=false;
 function texture(beam:boolean){
  const n=64,data=new Uint8Array(n*n*4);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
   const u=(x+.5)/n,v=(y+.5)/n,r=Math.hypot((u-.5)*2,(v-.5)*2);
   const intensity=beam?Math.exp(-Math.pow((u-.5)/(.12+.34*v),2)*2.8)*Math.sin(Math.PI*v)**.65*(1-v*.75):Math.max(0,1-r)**2.3;
   const i=(y*n+x)*4;data[i]=data[i+1]=data[i+2]=255;data[i+3]=Math.round(intensity*255);
  }
  const t=new T.DataTexture(data,n,n);t.magFilter=T.LinearFilter;t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
 }
 const haloTexture=texture(false),beamTexture=texture(true);
 const haloMaterial=new T.MeshBasicMaterial({map:haloTexture,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
 const beamMaterial=new T.MeshBasicMaterial({map:beamTexture,color:0xcde2ff,transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const beamGeometry=new T.BufferGeometry();
 beamGeometry.setAttribute('position',new T.Float32BufferAttribute([-.5,0,0,.5,0,0,.5,0,1,-.5,0,1],3));
 beamGeometry.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,1,1,0,1],2));
 beamGeometry.setIndex([0,2,1,0,3,2]);beamGeometry.computeVertexNormals();
 const halos=new T.InstancedMesh(new T.PlaneGeometry(1,1),haloMaterial,capacity*4);
 const beams=new T.InstancedMesh(beamGeometry,beamMaterial,capacity);
 halos.name='Vehicle_head_and_tail_glows';beams.name='Vehicle_headlight_road_pools';
 for(const mesh of [halos,beams]){mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;root.add(mesh);}
 // Allocate instance colours once, before shader warmup.
 for(let i=0;i<capacity*4;i++)halos.setColorAt(i,white);
 function register(model:T.Object3D):VehicleLampLayout{
  const found:{front:T.Vector3[];rear:T.Vector3[]}={front:[],rear:[]};model.updateMatrixWorld(true);
  const inverse=new T.Matrix4().copy(model.matrixWorld).invert(),box=new T.Box3(),point=new T.Vector3();
  model.traverse(o=>{
   if(!(o instanceof T.Mesh))return;
   for(const m of Array.isArray(o.material)?o.material:[o.material]){
    const kind=lampKind(m);if(!kind||!(m instanceof T.MeshStandardMaterial))continue;
    if(!materials.has(m))materials.set(m,{intensity:m.emissiveIntensity,toneMapped:m.toneMapped});
    o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox!);box.getCenter(point).applyMatrix4(o.matrixWorld).applyMatrix4(inverse);found[kind].push(point.clone());
   }
  });
  // Head/tail clusters use the existing lens positions, excluding taxi roof
  // lettering and secondary fog lamps. Every model needs at most four halos.
  const cluster=(points:T.Vector3[],front:boolean)=>(points.some(p=>Math.abs(p.x)>.05&&p.y<1.5)?[-1,1]:[0]).flatMap(sign=>{
   const side=points.filter(p=>Math.sign(p.x)===sign&&p.y<1.5);if(!side.length)return [];
   const top=Math.max(...side.map(p=>p.y)),main=side.filter(p=>p.y>=top-.17);
   const z=(front?Math.max:Math.min)(...main.map(p=>p.z)),near=main.filter(p=>Math.abs(p.z-z)<.12);
   const p=new T.Vector3();near.forEach(v=>p.add(v));p.divideScalar(near.length);p.z+=front?.035:-.035;return [p];
  });
  return {front:cluster(found.front,true),rear:cluster(found.rear,false)};
 }
 function update(value:number){
  if(disposed)return;factor=Number.isFinite(value)?T.MathUtils.clamp(value,0,1):0;
  for(const [m] of materials){m.emissiveIntensity=T.MathUtils.lerp(.04,lampKind(m)==='front'?2.7:1.7,factor);m.toneMapped=false;}
  haloMaterial.opacity=factor*.75;beamMaterial.opacity=factor*.24;
  if(factor<.001){root.visible=false;halos.visible=beams.visible=false;}else root.visible=true;
 }
 function begin(enabled=true){count=lampCount=0;root.visible=enabled&&factor>.001;}
 function add(body:T.Matrix4,layout:VehicleLampLayout,length:number,width:number,distance:number,roadPosition:T.Vector3,yaw:number,pitch:number){
  if(!root.visible||count>=capacity||distance>180)return;
  const fade=1-T.MathUtils.smoothstep(distance,90,180);
  for(const [points,rear] of [[layout.front,false],[layout.rear,true]] as const)for(const p of points){
   position.copy(p);size.setScalar((rear?.56:.72)*fade);
   local.compose(position,rear?backRotation:frontRotation,size);halos.setMatrixAt(lampCount, matrix.copy(body).multiply(local));halos.setColorAt(lampCount++,rear?red:white);
  }
  if(!layout.front.length)return;
  // A ground-aligned footprint follows road pitch and vehicle heading. Rolled
  // cars are excluded by the caller so their beams cannot cross the roadway.
  rotation.setFromEuler(euler.set(pitch,yaw,0,'YXZ'));
  position.set(0,.035,length*.5-.12).applyQuaternion(rotation).add(roadPosition);
  size.set(Math.max(3.7,width*2.1),1,9*fade);
  beams.setMatrixAt(count++,matrix.compose(position,rotation,size));
 }
 function end(){
  halos.count=lampCount;beams.count=count;halos.visible=root.visible&&lampCount>0;beams.visible=root.visible&&count>0;
  for(const m of [halos,beams])if(m.count){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true;}
  if(lampCount)halos.instanceColor!.needsUpdate=true;
 }
 return {root,register,update,begin,add,end,stats:()=>({factor,vehicles:count,halos:lampCount,capacity,drawCalls:root.visible?Number(halos.visible)+Number(beams.visible):0,extraLights:0,extraPasses:0}),
  dispose(){if(disposed)return;disposed=true;for(const [m,old]of materials){m.emissiveIntensity=old.intensity;m.toneMapped=old.toneMapped;}materials.clear();root.removeFromParent();halos.geometry.dispose();beamGeometry.dispose();haloMaterial.dispose();beamMaterial.dispose();haloTexture.dispose();beamTexture.dispose();halos.dispose();beams.dispose();}
 };
}
