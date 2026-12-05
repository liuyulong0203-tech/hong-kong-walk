import * as T from 'three';

export type WaterHit={distance:number;person?:number};
type Player={position:T.Vector3;setWaterAim:(value:boolean)=>void;aimEquipment:(target:T.Vector3)=>void;waterNozzle:(out:T.Vector3)=>T.Vector3};
/** Fixed pools: one stream draw and one splash draw, without per-frame mesh creation. */
export function createWaterPlay(canvas:HTMLCanvasElement,camera:T.PerspectiveCamera,player:Player,enabled:()=>boolean,trace:(origin:T.Vector3,direction:T.Vector3,length:number)=>WaterHit|undefined,wet:(id:number)=>void){
 const root=new T.Group();root.name='Toy_water_stream';root.visible=false;
 const count=96,splashCount=384,drops=new Float32Array(splashCount*3);
 const geometry=new T.CylinderGeometry(.012,.016,1,6);
 const material=new T.MeshStandardMaterial({color:0xa9efff,emissive:0x4da4b7,emissiveIntensity:.35,roughness:.22,transparent:true,opacity:.8,depthWrite:false});
 const stream=new T.InstancedMesh(geometry,material,count);stream.instanceMatrix.setUsage(T.DynamicDrawUsage);stream.count=0;stream.frustumCulled=false;root.add(stream);
 const splashGeometry=new T.BufferGeometry();splashGeometry.setAttribute('position',new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage));splashGeometry.setDrawRange(0,0);
 const texels=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4;texels[i]=texels[i+1]=texels[i+2]=255;texels[i+3]=Math.round(T.MathUtils.clamp((.48-Math.hypot(x/31-.5,y/31-.5))/.14,0,1)*255);}const dotTexture=new T.DataTexture(texels,32,32);dotTexture.needsUpdate=true;
 const splashMaterial=new T.PointsMaterial({map:dotTexture,alphaTest:.02,color:0xddfaff,size:.033,transparent:true,opacity:.8,depthWrite:false,toneMapped:false});
 const splashPoints=new T.Points(splashGeometry,splashMaterial);splashPoints.frustumCulled=false;root.add(splashPoints);
 const jets=Array.from({length:count},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0,travel:0})),splashes=Array.from({length:splashCount},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}));
 const view=new T.Vector3(),origin=new T.Vector3(),target=new T.Vector3(),nozzle=new T.Vector3(),direction=new T.Vector3(),next=new T.Vector3(),delta=new T.Vector3(),tail=new T.Vector3(),midpoint=new T.Vector3(),size=new T.Vector3(1,1,1),upAxis=new T.Vector3(0,1,0),rotation=new T.Quaternion(),matrix=new T.Matrix4();
 let held=false,touchHeld=false,jetIndex=0,splashIndex=0,accum=0,hitTime=0,clock=0,emitted=0,contacts=0,lastPerson:number|undefined;
 function stop(){held=false;touchHeld=false;accum=0;}
 function setSpraying(value:boolean){touchHeld=value&&enabled();}
 const down=(e:PointerEvent)=>{if(e.button===0&&e.pointerType==='mouse'&&enabled()){held=true;e.preventDefault();}};
 const up=()=>{held=false;};
 const keyDown=(e:KeyboardEvent)=>{if(e.code==='KeyJ'&&!e.repeat&&enabled()&&!(e.target as HTMLElement)?.closest('input,select,textarea,button,[role=slider]')){held=true;e.preventDefault();}};
 const keyUp=(e:KeyboardEvent)=>{if(e.code==='KeyJ')held=false;};
 const context=(e:MouseEvent)=>{if(enabled())e.preventDefault();};
 const hidden=()=>{if(document.hidden)stop();};
 canvas.addEventListener('pointerdown',down);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',stop);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('contextmenu',context);window.addEventListener('blur',stop);window.addEventListener('keydown',keyDown);window.addEventListener('keyup',keyUp);document.addEventListener('visibilitychange',hidden);
 function splash(p:T.Vector3,person?:number){for(let i=0;i<12;i++){const a=splashes[splashIndex++%splashCount];a.p.copy(p);a.v.set((Math.random()-.5)*2,Math.random()*2+.6,(Math.random()-.5)*2);a.life=.32+Math.random()*.22;}if(person!==undefined){wet(person);hitTime=.45;contacts++;lastPerson=person;}}
 function update(dt:number){dt=Math.max(0,Math.min(dt,.05));clock+=dt;hitTime=Math.max(0,hitTime-dt);const active=enabled();root.visible=active;
  if(!active){stop();for(const p of jets)p.life=0;for(const p of splashes)p.life=0;stream.count=0;splashGeometry.setDrawRange(0,0);return;}
  camera.getWorldDirection(view);origin.copy(camera.position).addScaledVector(view,Math.max(.1,player.position.distanceTo(camera.position)-.6));
  const aimHit=trace(origin,view,16);target.copy(origin).addScaledVector(view,aimHit?.distance??16);player.aimEquipment(target);player.waterNozzle(nozzle);
  // Stop at a close wall even when the decorative barrel reaches through it.
  origin.copy(player.position);origin.y+=1.3;direction.subVectors(nozzle,origin);const barrelLength=direction.length();direction.normalize();const barrelHit=trace(origin,direction,barrelLength);if(barrelHit)nozzle.copy(origin).addScaledVector(direction,barrelHit.distance);
  if(held||touchHeld){accum+=dt;while(accum>=1/55){accum-=1/55;const a=jets[jetIndex++%count];a.p.copy(nozzle);direction.subVectors(target,nozzle);const distance=direction.length(),flight=Math.min(16,distance)/24;direction.normalize();a.v.copy(direction).multiplyScalar(24);a.v.y+=2*flight;a.v.x+=Math.sin(clock*31)*.07;a.v.z+=Math.cos(clock*29)*.07;a.life=.78;a.travel=0;emitted++;}}
  let vertices=0;
  for(const a of jets){if(a.life<=0)continue;a.life-=dt;a.v.y-=4*dt;next.copy(a.p).addScaledVector(a.v,dt);delta.subVectors(next,a.p);const length=delta.length();direction.copy(delta).normalize();const hit=length?trace(a.p,direction,length):undefined;
   if(hit){next.copy(a.p).addScaledVector(direction,hit.distance);splash(next,hit.person);a.life=0;}a.travel+=length;if(a.travel>16)a.life=0;
   tail.copy(a.p).addScaledVector(direction,-.18);midpoint.copy(tail).lerp(next,.5);size.y=tail.distanceTo(next);rotation.setFromUnitVectors(upAxis,direction);matrix.compose(midpoint,rotation,size);stream.setMatrixAt(vertices++,matrix);a.p.copy(next);
  }
  let n=0;for(const a of splashes){if(a.life<=0)continue;a.life-=dt;a.v.y-=5*dt;a.p.addScaledVector(a.v,dt);a.p.toArray(drops,n++*3);}
  stream.count=vertices;stream.instanceMatrix.needsUpdate=true;splashGeometry.setDrawRange(0,n);splashGeometry.attributes.position.needsUpdate=true;
 }
 return {root,update,stop,setSpraying,state:()=>({canSpray:enabled(),spraying:enabled()&&(held||touchHeld),waterHit:hitTime>0}),debug:()=>({emitted,contacts,lastPerson,liveJets:jets.filter(p=>p.life>0).length,liveSplashes:splashes.filter(p=>p.life>0).length}),dispose(){stop();canvas.removeEventListener('pointerdown',down);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',stop);canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('contextmenu',context);window.removeEventListener('blur',stop);window.removeEventListener('keydown',keyDown);window.removeEventListener('keyup',keyUp);document.removeEventListener('visibilitychange',hidden);geometry.dispose();material.dispose();splashGeometry.dispose();splashMaterial.dispose();dotTexture.dispose();stream.dispose();root.removeFromParent();}};
}
