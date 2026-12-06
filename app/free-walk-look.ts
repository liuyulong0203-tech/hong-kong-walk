import {createHorizontalEdgeTurn} from './horizontal-edge-turn';

const inputSelector='input,select,textarea,[contenteditable=true],[role=slider]';

/** Desktop walking follows mouse motion immediately. Touch keeps one-finger
 * drag, and tools can temporarily own mouse look without a second rotation. */
export function bindFreeWalkLook(canvas:HTMLCanvasElement,active:()=>boolean,look:(dx:number,dy:number)=>void){
 let x:number|undefined,y:number|undefined,touch:number|null=null,focused=true,released=false,locked=document.pointerLockElement===canvas,resumeOnUnlock=false,pending=false,intentional=false,disposed=false,captureRequest=0;
 const editable=(target:EventTarget|null)=>!!(target as HTMLElement|null)?.closest?.(inputSelector);
 const edge=createHorizontalEdgeTurn(canvas,()=>!disposed&&allowed(),dx=>look(dx,0));
 const reset=()=>{x=y=undefined;edge.stop();};
 function endTouch(){const id=touch;touch=null;reset();if(id!==null&&canvas.hasPointerCapture?.(id))canvas.releasePointerCapture?.(id);}
 function exit(){if(document.pointerLockElement===canvas){intentional=true;document.exitPointerLock?.();}}
 function suspend(){released=true;resumeOnUnlock=false;endTouch();exit();}
 // Only a tool's deliberate return to walking may survive its delayed unlock
 // event. Escape, UI and focus interruptions revoke that one-shot intent.
 function resume(afterUnlock=false){released=false;resumeOnUnlock=afterUnlock&&(locked||document.pointerLockElement===canvas);endTouch();}
 const allowed=()=>active()&&focused&&!released&&!document.hidden&&!editable(document.activeElement);
 function capture(){
  if(disposed||pending||!allowed()||document.pointerLockElement===canvas||typeof canvas.requestPointerLock!=='function')return;
  // Focus the rendering canvas while the start/resume click is still active.
  // In an embedded page keyboard focus may otherwise stay on the host or menu.
  if(canvas.tabIndex<0)canvas.tabIndex=-1;
  canvas.focus?.({preventScroll:true});
  pending=true;intentional=false;const token=++captureRequest;
  try{const request=canvas.requestPointerLock();if(request&&typeof request.then==='function')void request.then(()=>{if(token===captureRequest)pending=false;if(disposed||!allowed())exit();}).catch(()=>{if(token===captureRequest)pending=false;});else pending=false;}catch{pending=false;}
 }
 // Some embedded browsers dispatch the error event without settling the
 // request Promise. Permit the next deliberate click to retry in that case.
 const failed=()=>{captureRequest++;pending=false;};
 const mouse=(e:MouseEvent)=>{
  if(!allowed()){reset();return;}
  if(touch!==null||(e as MouseEvent&{sourceCapabilities?:{firesTouchEvents:boolean}}).sourceCapabilities?.firesTouchEvents)return;
  if(document.pointerLockElement===canvas){look(e.movementX||0,e.movementY||0);return;}
  if(e.target!==canvas){reset();return;}
  if(x!==undefined&&y!==undefined)look(e.clientX-x,e.clientY-y);
  x=e.clientX;y=e.clientY;edge.update(x);
 };
 const down=(e:PointerEvent)=>{
  if(!active()||!focused||document.hidden)return;
  // A deliberate return to the viewport can also resume after Escape. No click
  // is needed during ordinary walking or after the menu enables input again.
  if(e.pointerType==='mouse'){
   if(released)resume();
   if(e.button!==0||document.pointerLockElement===canvas)return;
   capture();
   // Pointer capture keeps a drag alive across HUD elements and canvas edges
   // when the embedding browser rejects native pointer lock.
   if(document.pointerLockElement!==canvas&&typeof e.pointerId==='number'){
    touch=e.pointerId;x=e.clientX;y=e.clientY;canvas.setPointerCapture?.(touch);edge.update(x);
   }
   return;
  }
  if(e.button!==0||touch!==null)return;
  resume();
  touch=e.pointerId;x=e.clientX;y=e.clientY;canvas.setPointerCapture?.(touch);
 };
 const moveTouch=(e:PointerEvent)=>{if(e.pointerId!==touch)return;if(!allowed()){endTouch();return;}if(x!==undefined&&y!==undefined)look(e.clientX-x,e.clientY-y);x=e.clientX;y=e.clientY;if(e.pointerType==='mouse')edge.update(x);};
 const up=(e:PointerEvent)=>{if(e.pointerId===touch)endTouch();};
 const leave=()=>{if(touch===null)reset();};
 const changed=()=>{const next=document.pointerLockElement===canvas;if(next){pending=false;endTouch();}if(locked&&!next){const userReleased=!intentional&&!resumeOnUnlock&&active()&&focused&&!document.hidden;released=!resumeOnUnlock;if(userReleased&&typeof window.dispatchEvent==='function')queueMicrotask(()=>window.dispatchEvent(new Event('game-pointer-released')));}intentional=false;resumeOnUnlock=false;locked=next;reset();};
 const key=(e:KeyboardEvent)=>{if(e.code==='Escape'||e.key==='Escape')suspend();};
 const blur=()=>{focused=false;resumeOnUnlock=false;endTouch();exit();};
 const focus=()=>{focused=true;resume();};
 const hidden=()=>{if(document.hidden){resumeOnUnlock=false;endTouch();exit();}else reset();};
 const inputFocus=(e:FocusEvent)=>{reset();if(editable(e.target)){resumeOnUnlock=false;endTouch();exit();}};
 document.addEventListener('mousemove',mouse);document.addEventListener('pointerlockchange',changed);document.addEventListener('pointerlockerror',failed);document.addEventListener('visibilitychange',hidden);document.addEventListener('focusin',inputFocus);document.addEventListener('focusout',reset);
 canvas.addEventListener('pointerdown',down,true);canvas.addEventListener('pointermove',moveTouch);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('lostpointercapture',up);canvas.addEventListener('pointerleave',leave);
 window.addEventListener('keydown',key);window.addEventListener('blur',blur);window.addEventListener('focus',focus);
 return {reset,resume,suspend,capture,dispose(){disposed=true;suspend();document.removeEventListener('mousemove',mouse);document.removeEventListener('pointerlockchange',changed);document.removeEventListener('pointerlockerror',failed);document.removeEventListener('visibilitychange',hidden);document.removeEventListener('focusin',inputFocus);document.removeEventListener('focusout',reset);canvas.removeEventListener('pointerdown',down,true);canvas.removeEventListener('pointermove',moveTouch);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('pointerleave',leave);window.removeEventListener('keydown',key);window.removeEventListener('blur',blur);window.removeEventListener('focus',focus);}};
}
