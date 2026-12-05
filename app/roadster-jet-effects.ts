import * as T from 'three';

export type RoadsterJetPose={position:{x:number;y:number;z:number};yaw:number;pitch?:number;roll?:number};
export const ROADSTER_JET_PORTS=[[-.70,.15,-1.2],[.70,.15,-1.2],[-.70,.15,1.2],[.70,.15,1.2]] as const;
const PUFFS=12,PUFF_LIFE=.48,EMISSION_INTERVAL=.065;

/** Four downward chassis jets. Three tiny batches, no lights or shadow passes.
 * Pose is in the same city coordinates as the car. Steam stays where emitted;
 * short flames stop immediately when thrust ends, even while the car coasts. */
export function createRoadsterJetEffects(){
 const root=new T.Group();root.name='Roadster_chassis_jet_effects';root.visible=false;
 const cone=new T.CylinderGeometry(1,.08,1,8,1,true);cone.translate(0,-.5,0);
 const coreMaterial=new T.MeshBasicMaterial({name:'Roadster_jet_white_core',color:0xeaffff,transparent:true,opacity:.86,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,fog:false});
 const haloMaterial=new T.MeshBasicMaterial({name:'Roadster_jet_cyan_halo',color:0x6adfff,transparent:true,opacity:.23,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,toneMapped:false,fog:false});
 const core=new T.InstancedMesh(cone,coreMaterial,4),halo=new T.InstancedMesh(cone,haloMaterial,4);
 core.name='Roadster_four_short_jet_cores';halo.name='Roadster_four_cyan_jet_halos';
 const puffGeometry=new T.PlaneGeometry(1,1),puffOpacities=new T.InstancedBufferAttribute(new Float32Array(PUFFS),1);puffOpacities.setUsage(T.DynamicDrawUsage);puffGeometry.setAttribute('puffOpacity',puffOpacities);
 const puffMaterial=new T.ShaderMaterial({name:'Roadster_soft_jet_steam',transparent:true,depthWrite:false,depthTest:true,toneMapped:false,vertexShader:`
#include <common>
#include <logdepthbuf_pars_vertex>
attribute float puffOpacity;
varying vec2 vPuffUv;
varying float vPuffOpacity;
void main(){
 vPuffUv=uv;vPuffOpacity=puffOpacity;
 vec4 centre=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
 centre.xy+=position.xy*vec2(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz));
 gl_Position=projectionMatrix*centre;
 #include <logdepthbuf_vertex>
}`,fragmentShader:`
#include <logdepthbuf_pars_fragment>
varying vec2 vPuffUv;
varying float vPuffOpacity;
void main(){
 #include <logdepthbuf_fragment>
 float radius=length(vPuffUv-.5);
 float soft=1.-smoothstep(.05,.5,radius);
 gl_FragColor=vec4(.78,.94,1.,soft*soft*vPuffOpacity);
 #include <colorspace_fragment>
}`});
 const steam=new T.InstancedMesh(puffGeometry,puffMaterial,PUFFS);steam.name='Roadster_fading_steam';
 for(const mesh of [core,halo,steam]){mesh.count=0;mesh.castShadow=mesh.receiveShadow=false;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(mesh);}
 root.userData={category:'vehicle-effects',drawCallBudget:3,triangleBudget:4*(cone.index!.count/3)*2+PUFFS*2,realTimeLights:0,shadowPasses:0};
 const poseMatrix=new T.Matrix4(),localMatrix=new T.Matrix4(),matrix=new T.Matrix4(),rotation=new T.Euler(0,0,0,'YXZ'),quaternion=new T.Quaternion(),unit=new T.Vector3(1,1,1),point=new T.Vector3(),scale=new T.Vector3(),identity=new T.Quaternion();
 const puffs=Array.from({length:PUFFS},()=>({age:PUFF_LIFE,position:new T.Vector3(),velocity:new T.Vector3()}));
 let cursor=0,clock=0,emission=0,wasActive=false,disposed=false;
 function emit(){for(let i=0;i<4;i++){
  const puff=puffs[cursor++%PUFFS],port=ROADSTER_JET_PORTS[i];puff.age=0;
  puff.position.set(port[0],port[1]-.22,port[2]).applyMatrix4(poseMatrix);
  puff.velocity.set(Math.sign(port[0])*.10,-.8,Math.sign(port[2])*.08).applyQuaternion(quaternion);
 }}
 function hide(){root.visible=false;core.count=halo.count=steam.count=0;emission=0;wasActive=false;for(const puff of puffs)puff.age=PUFF_LIFE;}
 function update(dt:number,pose:RoadsterJetPose|null,active:boolean){
  if(disposed)return;
  if(!pose||![pose.position.x,pose.position.y,pose.position.z,pose.yaw,pose.pitch??0,pose.roll??0].every(Number.isFinite)){hide();return;}
  dt=Number.isFinite(dt)?Math.min(.1,Math.max(0,dt)):0;clock+=dt;
  rotation.set(pose.pitch??0,pose.yaw,pose.roll??0,'YXZ');quaternion.setFromEuler(rotation);
  point.set(pose.position.x,pose.position.y,pose.position.z);poseMatrix.compose(point,quaternion,unit);
  for(const puff of puffs)if(puff.age<PUFF_LIFE){puff.age+=dt;puff.position.addScaledVector(puff.velocity,dt);}
  if(active){
   if(!wasActive){emission=0;emit();}
   emission+=dt;while(emission>=EMISSION_INTERVAL){emission-=EMISSION_INTERVAL;emit();}
   for(let i=0;i<4;i++){
    const port=ROADSTER_JET_PORTS[i],pulse=.92+.08*Math.sin(clock*53+i*1.8);point.set(port[0],port[1],port[2]);
    scale.set(.07*pulse,.48*pulse,.07*pulse);localMatrix.compose(point,identity,scale);matrix.multiplyMatrices(poseMatrix,localMatrix);core.setMatrixAt(i,matrix);
    scale.set(.13*pulse,.64*pulse,.13*pulse);localMatrix.compose(point,identity,scale);matrix.multiplyMatrices(poseMatrix,localMatrix);halo.setMatrixAt(i,matrix);
   }
   core.instanceMatrix.needsUpdate=halo.instanceMatrix.needsUpdate=true;
  }else emission=0;
  core.count=halo.count=active?4:0;wasActive=active;
  let count=0;
  for(const puff of puffs){if(puff.age>=PUFF_LIFE)continue;const life=puff.age/PUFF_LIFE,size=.20+life*.55;
   scale.set(size,size*.85,size);matrix.compose(puff.position,identity,scale);steam.setMatrixAt(count,matrix);
   puffOpacities.setX(count,.15*(1-life)*(1-life));count++;
  }
  steam.count=count;if(count){steam.instanceMatrix.needsUpdate=true;puffOpacities.needsUpdate=true;}
  root.visible=active||count>0;
 }
 function dispose(){if(disposed)return;disposed=true;hide();cone.dispose();puffGeometry.dispose();coreMaterial.dispose();haloMaterial.dispose();puffMaterial.dispose();}
 return{root,update,dispose};
}
