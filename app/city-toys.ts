import * as T from 'three';
import {PHOTO_ASPECTS,photoFrame,photoResolution,type PhotoAspect} from './photo-frame';
import {bindDragLook} from './drag-look';
import {createToyModel} from './toy-models';
import type {createThirdPerson} from './third-person';

type Player=ReturnType<typeof createThirdPerson>;
export type ToyMode='rc'|'camera'|null;
export function createCityToys(scene:T.Scene,camera:T.PerspectiveCamera,renderer:T.WebGLRenderer,player:Player,keys:Set<string>,ground:(x:number,z:number,reference?:number)=>number,clear:(x:number,z:number,y:number)=>boolean,enabled:()=>boolean){
 const car=createToyModel('rc');scene.add(car.root);car.root.visible=false;
 const position=new T.Vector3(),anchor=new T.Vector3(),direction=new T.Vector3(),target=new T.Vector3(),desired=new T.Vector3(),probe=new T.Vector3();
 let aspect:PhotoAspect='16:9';
 let mode:ToyMode=null,yaw=0,pitch=.02,speed=0,selfie=false,chase=false,message='',flash=0,savedFov=60,savedNear=.08,photoBusy=false;
 const radius=.35,range=85;
 function allowed(x:number,z:number,y:number){return [[0,0],[radius,0],[-radius,0],[0,radius],[0,-radius]].every(([dx,dz])=>clear(x+dx,z+dz,y+.2)&&Math.abs(ground(x+dx,z+dz,y)-y)<.22);}
 function place(){
  const angle=player.info().heading;
  for(const distance of [1.5,2,2.5])for(const offset of [0,.7,-.7,Math.PI/2,-Math.PI/2,Math.PI]){const a=angle+offset,x=player.position.x+Math.sin(a)*distance,z=player.position.z+Math.cos(a)*distance,y=ground(x,z,player.position.y);if(Math.abs(y-player.position.y)<.7&&allowed(x,z,y)){position.set(x,y,z);yaw=angle;speed=0;return true;}}
  message='附近空间太小，请到开阔处放下小车';return false;
 }
 function enter(next:Exclude<ToyMode,null>){if(!enabled()||!player.active||!player.info().grounded)return false;exit();anchor.copy(player.position);message='';if(next==='rc'&&!place())return false;mode=next;savedFov=camera.fov;savedNear=camera.near;keys.clear();player.setInputEnabled(false);player.setWaterAim(false);yaw=player.info().heading;pitch=.02;selfie=false;aspect='16:9';chase=false;camera.fov=next==='rc'?74:55;camera.near=.035;camera.updateProjectionMatrix();car.root.visible=next==='rc';update(0);return true;}
 function exit(){if(!mode)return false;mode=null;speed=0;keys.clear();car.root.visible=false;player.root.visible=true;player.setInputEnabled(enabled());camera.fov=savedFov;camera.near=savedNear;camera.updateProjectionMatrix();player.update(0);return true;}
 function photoView(){
  const viewport=renderer.domElement,frame=photoFrame(viewport.clientWidth,viewport.clientHeight,aspect),fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(selfie?50:52)/2)*viewport.clientHeight/frame.height));if(Math.abs(camera.fov-fov)>.001){camera.fov=fov;camera.updateProjectionMatrix();}
  player.root.visible=selfie;direction.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
  if(selfie){target.copy(player.position).add(new T.Vector3(0,1.14,0));desired.copy(target).addScaledVector(direction,1.85);desired.y+=.27;for(let i=1;i<=15;i++){probe.copy(target).lerp(desired,i/15);if(!clear(probe.x,probe.z,probe.y)||probe.y<ground(probe.x,probe.z,player.position.y)+.25){desired.lerp(target,1-Math.max(.25,(i-1)/15));break;}}camera.position.copy(desired);camera.lookAt(target);}
  else{camera.position.copy(player.position);camera.position.y+=1.59;camera.lookAt(target.copy(camera.position).add(direction));}
 }
 function carView(){
  car.root.position.copy(position);car.root.rotation.y=yaw;car.root.updateMatrixWorld(true);
  direction.set(Math.sin(yaw),0,Math.cos(yaw));target.copy(position).addScaledVector(direction,4);target.y+=.36;
  desired.copy(position).addScaledVector(direction,chase?-1.7:.14);desired.y+=chase?.95:.43;
  if(chase){for(let i=1;i<=16;i++){probe.copy(position).add(new T.Vector3(0,.35,0)).lerp(desired,i/16);if(!clear(probe.x,probe.z,probe.y)||probe.y<ground(probe.x,probe.z,position.y)+.08){desired.copy(position).add(new T.Vector3(0,.43,0));break;}}}
  camera.position.copy(desired);camera.lookAt(target);
 }
 function update(dt:number){if(!mode)return;dt=T.MathUtils.clamp(dt,0,.05);if(!enabled()){speed=0;return;}
  if(mode==='camera'){player.updateForPhoto(dt,yaw+(selfie?Math.PI:0),yaw);photoView();return;}
  player.idle(dt);
  const forward=Number(keys.has('w')||keys.has('arrowup'))-Number(keys.has('s')||keys.has('arrowdown')),turn=Number(keys.has('a')||keys.has('arrowleft'))-Number(keys.has('d')||keys.has('arrowright'));
  speed=T.MathUtils.damp(speed,keys.has(' ')?0:forward*(forward<0?2:5.5),keys.has(' ')?18:forward?3.5:5,dt);
  if(Math.abs(speed)>.025)yaw+=turn*dt*1.85*Math.sign(speed)*Math.min(1,Math.abs(speed));
  const steps=Math.max(1,Math.ceil(Math.abs(speed)*dt/.07));message='';
  for(let i=0;i<steps;i++){const dx=Math.sin(yaw)*speed*dt/steps,dz=Math.cos(yaw)*speed*dt/steps,x=position.x+dx,z=position.z+dz,y=ground(x,z,position.y);
   if(Math.hypot(x-anchor.x,z-anchor.z)>range){speed=0;message='到达遥控范围，请倒车返回';break;}
   if(Math.abs(y-position.y)>.2||!allowed(x,z,y)){speed=0;message='前方有障碍，可以倒车绕行';break;}position.set(x,y,z);
  }
  car.wheels.forEach(w=>w.rotation.x+=speed*dt/.115);carView();
 }
 const disposeLook=bindDragLook(renderer.domElement,()=>mode==='camera'&&enabled(),(dx,dy)=>{yaw-=dx*.003;pitch=T.MathUtils.clamp(pitch-dy*.003,-.65,.65);photoView();},undefined,true);
 function toggleView(){if(!mode||!enabled())return;if(mode==='rc')chase=!chase;else{selfie=!selfie;aspect=selfie?'9:16':'16:9';yaw=player.info().heading;pitch=.02;}update(0);}
 async function capture(clock:string){if(mode!=='camera'||!enabled()||photoBusy)throw Error('请先打开拍立得');photoBusy=true;const capturedAspect=aspect,capturedSelfie=selfie;try{
  photoView();renderer.render(scene,camera);
  // Copy immediately while the WebGL drawing buffer is valid; the HUD is separate DOM.
  const source=renderer.domElement,frame=photoFrame(source.width,source.height,aspect),size=photoResolution(aspect),raw=document.createElement('canvas');raw.width=size.width;raw.height=size.height;const rawCtx=raw.getContext('2d');if(!rawCtx)throw Error('暂时无法生成照片');
  rawCtx.drawImage(source,frame.left,frame.top,frame.width,frame.height,0,0,raw.width,raw.height);
  // Keep the original at the chosen aspect ratio, plus a separate instant-print card.
  const out=document.createElement('canvas'),margin=54,footer=190;out.width=raw.width+margin*2;out.height=raw.height+margin*2+footer;const ctx=out.getContext('2d')!;
  ctx.fillStyle='#faf6ea';ctx.fillRect(0,0,out.width,out.height);ctx.drawImage(raw,margin,margin);
  ctx.fillStyle='#294f50';ctx.font='italic 39px Georgia, serif';ctx.fillText('A little moment in Central',margin,raw.height+margin+80);ctx.font='20px sans-serif';ctx.fillStyle='#6a7269';ctx.fillText('HONG KONG  /  '+clock+'  /  '+aspect+(selfie?'  /  SELF PORTRAIT':''),margin,raw.height+margin+140);
  flash=performance.now();const encode=(canvas:HTMLCanvasElement)=>new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('照片生成失败，请重试')),'image/jpeg',.92));const [blob,printBlob]=await Promise.all([encode(raw),encode(out)]);return{blob,printBlob,aspect:capturedAspect,selfie:capturedSelfie,created:Date.now()};
 }finally{photoBusy=false;}}
 return{enter,exit,update,capture,toggleView,setAspect(value:PhotoAspect){if(mode!=='camera'||!enabled()||!(value in PHOTO_ASPECTS))return;aspect=value;photoView();},recover(){if(mode==='rc'&&enabled()&&place())update(0);},state:()=>({mode,selfie,aspect,frame:photoFrame(renderer.domElement.clientWidth,renderer.domElement.clientHeight,aspect),chase,speed:Math.round(Math.abs(speed)*3.6),distance:Math.round(position.distanceTo(anchor)),range,message,flash,photoBusy}),get active(){return mode!==null;},get mode(){return mode;},position,get heading(){return yaw;},dispose(){exit();disposeLook();car.dispose();}};
}
