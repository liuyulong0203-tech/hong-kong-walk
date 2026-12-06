import {createHorizontalEdgeTurn} from './horizontal-edge-turn';
import * as T from 'three';

/** Left drag looks around; right drag translates in the camera's image plane. */
export function createFreeFlightLook(canvas:HTMLCanvasElement,camera:T.PerspectiveCamera,active:()=>boolean,turn:(dx:number,dy:number)=>void){
 let pointer:number|null=null,button=0,x=0,y=0;
 const right=new T.Vector3(),up=new T.Vector3();
 const edge=createHorizontalEdgeTurn(canvas,()=>pointer!==null&&button===0&&active(),dx=>turn(dx,0));
 function stop(){edge.stop();const id=pointer;pointer=null;if(id!==null&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);}
 function start(e:PointerEvent){
  if(!active()||pointer!==null||(e.button!==0&&e.button!==2))return;
  pointer=e.pointerId;button=e.button;x=e.clientX;y=e.clientY;e.preventDefault();canvas.setPointerCapture(pointer);if(button===0&&e.pointerType==='mouse')edge.update(x);
 }
 function move(e:PointerEvent){
  if(pointer!==e.pointerId)return;
  if(!active()||!(e.buttons&(button===2?2:1))){stop();return;}
  const dx=e.clientX-x,dy=e.clientY-y;x=e.clientX;y=e.clientY;
  if(button===0){turn(dx,dy);if(e.pointerType==='mouse')edge.update(x);}
  else{
   // A bounded view distance keeps panning controllable both at street and skyline height.
   const distance=T.MathUtils.clamp(Math.abs(camera.position.y)*.65,12,400);
   const scale=2*distance*Math.tan(T.MathUtils.degToRad(camera.fov/2))/Math.max(1,canvas.clientHeight);
   right.set(1,0,0).applyQuaternion(camera.quaternion);up.set(0,1,0).applyQuaternion(camera.quaternion);
   camera.position.addScaledVector(right,-dx*scale).addScaledVector(up,dy*scale);
   camera.position.y=Math.max(.8,camera.position.y);
  }
  e.preventDefault();
 }
 function end(e:PointerEvent){if(e.pointerId===pointer)stop();}
 function context(e:MouseEvent){if(active())e.preventDefault();}
 canvas.addEventListener('pointerdown',start);canvas.addEventListener('pointermove',move);
 canvas.addEventListener('pointerup',end);canvas.addEventListener('pointercancel',end);canvas.addEventListener('lostpointercapture',end);
 canvas.addEventListener('contextmenu',context);window.addEventListener('blur',stop);
 return {stop,dispose(){stop();canvas.removeEventListener('pointerdown',start);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',end);canvas.removeEventListener('pointercancel',end);canvas.removeEventListener('lostpointercapture',end);canvas.removeEventListener('contextmenu',context);window.removeEventListener('blur',stop);}};
}
