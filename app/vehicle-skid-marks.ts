import * as T from 'three';

export type SkidVehicle={
 id:number;kind?:string;position:{x:number;y:number;z:number};yaw:number;speed:number;
 width:number;length:number;wheelbase?:number;drifting?:boolean;slipIntensity?:number;
 jetActive?:boolean;rollTime?:number;grounded?:boolean;
};
export type SkidRoadSample=(x:number,z:number,referenceY:number)=>number|null|undefined;
type Edge={x:number;y:number;z:number};
type Contact={left:Edge;right:Edge};

/** One fixed-size draw for both rear tyres. Old quads expire in chronological
 * order; GPU alpha handles age and distance without per-mark materials/objects. */
export function createVehicleSkidMarks(sampleRoad:SkidRoadSample,options:{capacity?:number;lifetime?:number;distance?:number}={}){
 const capacity=Math.max(8,Math.min(4096,Math.floor(options.capacity??1024))),lifetime=Math.max(1,options.lifetime??30),distance=Math.max(10,options.distance??50);
 const positions=new Float32Array(capacity*18),meta=new Float32Array(capacity*12),uv=new Float32Array(capacity*12),born=new Float64Array(capacity),centres=new Float32Array(capacity*3);
 born.fill(-Infinity);meta.fill(-1e6);
 for(let slot=0;slot<capacity;slot++)uv.set([0,0,1,0,1,1,0,0,1,1,0,1],slot*12);
 const geometry=new T.BufferGeometry(),positionAttribute=new T.BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage),metaAttribute=new T.BufferAttribute(meta,2).setUsage(T.DynamicDrawUsage);
 geometry.setAttribute('position',positionAttribute);geometry.setAttribute('skidMeta',metaAttribute);geometry.setAttribute('skidUV',new T.BufferAttribute(uv,2));geometry.setDrawRange(0,0);
 const material=new T.MeshBasicMaterial({name:'rear-tyre-skid-marks',color:0x11131a,transparent:true,opacity:1,depthWrite:false,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,toneMapped:false});
 const uniforms={skidTime:{value:0},skidLifetime:{value:lifetime},skidDistance:{value:distance},skidView:{value:new T.Vector3()}};
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='attribute vec2 skidMeta;attribute vec2 skidUV;varying vec2 vSkidMeta;varying vec2 vSkidUV;varying vec3 vSkidWorld;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSkidMeta=skidMeta;vSkidUV=skidUV;vSkidWorld=(modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader='uniform float skidTime;uniform float skidLifetime;uniform float skidDistance;uniform vec3 skidView;varying vec2 vSkidMeta;varying vec2 vSkidUV;varying vec3 vSkidWorld;\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
   float age=max(0.0,skidTime-vSkidMeta.x);
   float fade=pow(max(0.0,1.0-age/skidLifetime),1.15);
   float nearby=1.0-smoothstep(skidDistance*.76,skidDistance,distance(vSkidWorld,skidView));
   float edge=smoothstep(0.0,.10,vSkidUV.x)*(1.0-smoothstep(.90,1.0,vSkidUV.x));
   float tread=.88+.12*cos(vSkidUV.x*62.831853);
   diffuseColor.a*=.52*vSkidMeta.y*fade*nearby*edge*tread;
   if(diffuseColor.a<.006)discard;`);
 };
 material.customProgramCacheKey=()=> 'rear-tyre-skid-fade-v1';material.userData.nightLighting=false;
 const root=new T.Mesh(geometry,material);root.name='Rear_tyre_drift_marks';root.frustumCulled=false;root.visible=false;root.renderOrder=1;root.userData.nightLighting=false;
 let time=0,next=0,live=0,slots=0,written=0,previousId:number|undefined,previousPosition:Edge|undefined,previousContacts:[Contact,Contact]|undefined,disposed=false,visibleSegments=0,nextCull=0;
 const cullPosition=new T.Vector3(Infinity,0,0);
 function breakTrail(){previousId=undefined;previousPosition=undefined;previousContacts=undefined;}
 function point(x:number,z:number,y:number):Edge|undefined{
  const h=sampleRoad(x,z,y);if(h===null||h===undefined||!Number.isFinite(h)||Math.abs(h-y)>1.15)return;
  return {x,y:h+.016,z};
 }
 function contacts(v:SkidVehicle):[Contact,Contact]|undefined{
  const rightX=Math.cos(v.yaw),rightZ=-Math.sin(v.yaw),forwardX=Math.sin(v.yaw),forwardZ=Math.cos(v.yaw);
  const track=v.kind==='teslaroadster'?1.8236:v.width*.78,rearZ=v.kind==='teslaroadster'?-1.6168:-(v.wheelbase??v.length*.58)*.5,halfWidth=T.MathUtils.clamp(v.width*.057,.085,.15);
  const result:Contact[]=[];
  for(const side of [-1,1]){
   const x=v.position.x+rightX*track*.5*side+forwardX*rearZ,z=v.position.z+rightZ*track*.5*side+forwardZ*rearZ;
   const left=point(x-rightX*halfWidth,z-rightZ*halfWidth,v.position.y),right=point(x+rightX*halfWidth,z+rightZ*halfWidth,v.position.y);
   if(!left||!right||Math.abs(left.y-right.y)>.2)return;
   result.push({left,right});
  }
  return result as [Contact,Contact];
 }
 function add(a:Contact,b:Contact,strength:number){
  const slot=next;next=(next+1)%capacity;live=Math.min(capacity,live+1);slots=Math.min(capacity,slots+1);written++;
  const vertices=[a.left,a.right,b.right,a.left,b.right,b.left];
  for(let i=0;i<6;i++){const p=vertices[i];positions.set([p.x,p.y,p.z],slot*18+i*3);meta[slot*12+i*2]=time;meta[slot*12+i*2+1]=strength;}
  born[slot]=time;centres[slot*3]=(a.left.x+b.right.x)*.5;centres[slot*3+1]=(a.left.y+b.right.y)*.5;centres[slot*3+2]=(a.left.z+b.right.z)*.5;
  positionAttribute.addUpdateRange(slot*18,18);metaAttribute.addUpdateRange(slot*12,12);
 }
 function update(dt:number,v:SkidVehicle|null|undefined,view:{x:number;y:number;z:number}){
  if(disposed)return;
  const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;time+=elapsed;uniforms.skidTime.value=time;uniforms.skidView.value.set(view.x,view.y,view.z);
  while(live&&time-born[(next-live+capacity)%capacity]>=lifetime)live--;
  let added=false;
  const strength=Number.isFinite(v?.slipIntensity)?T.MathUtils.clamp(v!.slipIntensity!,0,1):0;
  const valid=v&&v.drifting&&strength>.06&&Math.abs(v.speed)>2.5&&!v.jetActive&&!v.rollTime&&v.grounded!==false&&[v.position.x,v.position.y,v.position.z,v.yaw,v.width,v.length].every(Number.isFinite)&&v.width>0&&v.length>0;
  if(!valid)breakTrail();
  else if(elapsed>0){
   const moved=previousPosition?Math.hypot(v.position.x-previousPosition.x,v.position.z-previousPosition.z):0;
   if(previousId!==v.id||elapsed>.25||moved>4||previousPosition&&Math.abs(v.position.y-previousPosition.y)>1.2)breakTrail();
   if(!previousContacts||moved>=.12){
    const current=contacts(v);
    if(!current)breakTrail();
    else{
     if(previousContacts){
      const continuous=current.every((p,i)=>Math.abs(p.left.y-previousContacts![i].left.y)<.18+moved*.4&&Math.abs(p.right.y-previousContacts![i].right.y)<.18+moved*.4);
      if(continuous){positionAttribute.clearUpdateRanges();metaAttribute.clearUpdateRanges();for(let i=0;i<2;i++)add(previousContacts[i],current[i],strength);added=true;}
     }
     previousId=v.id;previousPosition={x:v.position.x,y:v.position.y,z:v.position.z};previousContacts=current;
    }
   }
  }
  if(added){geometry.setDrawRange(0,slots*6);positionAttribute.needsUpdate=true;metaAttribute.needsUpdate=true;nextCull=0;}
  if(!live){root.visible=false;visibleSegments=0;return;}
  // The fixed ring has at most 1024 entries. Distance visibility is rechecked at
  // 8Hz, or immediately after a new mark/camera relocation, never over city actors.
  if(time>=nextCull||cullPosition.distanceToSquared(uniforms.skidView.value)>64){
   nextCull=time+.125;cullPosition.copy(uniforms.skidView.value);visibleSegments=0;
   for(let i=0;i<live;i++){const slot=(next-1-i+capacity)%capacity,dx=centres[slot*3]-view.x,dy=centres[slot*3+1]-view.y,dz=centres[slot*3+2]-view.z;if(dx*dx+dy*dy+dz*dz<(distance+4)**2)visibleSegments++;}
   root.visible=visibleSegments>0;
  }
 }
 function clear(){if(disposed)return;breakTrail();next=live=slots=written=visibleSegments=0;born.fill(-Infinity);geometry.setDrawRange(0,0);root.visible=false;nextCull=0;}
 return {root,update,clear,stats:()=>({capacity,live,visibleSegments,written,lifetime,distance,drawCalls:root.visible?1:0,triangles:slots*2,connected:!!previousContacts,time}),
  dispose(){if(disposed)return;clear();disposed=true;root.removeFromParent();geometry.dispose();material.dispose();}
 };
}
