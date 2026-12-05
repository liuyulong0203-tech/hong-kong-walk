/** Desktop aiming prefers pointer lock, with canvas-local mouse look for browsers
 * that deny or silently ignore it. Touch and other tools keep their controls. */
export function createPistolAim(canvas:HTMLCanvasElement,enabled:()=>boolean,look:(dx:number,dy:number)=>void,releaseTrigger:()=>void,ownLook?:(owned:boolean,resume:boolean)=>void){
 let desired=false,locked=false,pending=false,waiting=false,error=false,disposed=false,request=0,lastX:number|undefined,lastY:number|undefined;
 let watchdog:ReturnType<typeof setTimeout>|undefined;
 const exit=()=>{if(document.pointerLockElement===canvas)document.exitPointerLock?.();};
 function finishWaiting(){waiting=false;if(watchdog!==undefined){clearTimeout(watchdog);watchdog=undefined;}}
 function stop(resume=false){const hadLook=desired||locked,owned=hadLook||pending;desired=false;locked=false;lastX=lastY=undefined;request++;releaseTrigger();if(owned)exit();if(hadLook)ownLook?.(false,resume);}
 function changed(){
  if(document.pointerLockElement===canvas){
   if(!desired&&!locked&&!pending)return;
   pending=false;finishWaiting();
   if(disposed||!desired||!enabled()){locked=false;exit();if(disposed)cleanup();return;}
   locked=true;error=false;lastX=lastY=undefined;
  }else if(locked){locked=false;desired=false;lastX=lastY=undefined;request++;releaseTrigger();ownLook?.(false,false);if(enabled()&&typeof window.dispatchEvent==='function')queueMicrotask(()=>window.dispatchEvent(new Event('game-pointer-released')));}
 }
 function failed(){pending=false;finishWaiting();error=desired;locked=false;if(disposed)cleanup();}
 function toggle(x?:number,y?:number){
  if(disposed||!enabled())return;
  if(desired||locked){stop(true);return;}
  releaseTrigger();error=false;desired=true;ownLook?.(true,false);
  lastX=Number.isFinite(x)?x:undefined;lastY=Number.isFinite(y)?y:undefined;
  // A legacy request can complete late; never stack another request on it.
  if(pending)return;
  if(typeof canvas.requestPointerLock!=='function'){error=true;return;}
  pending=waiting=true;const token=++request;
  watchdog=setTimeout(()=>{watchdog=undefined;waiting=false;if(desired&&!locked)error=true;},500);
  try{
   const result=canvas.requestPointerLock();
   if(result&&typeof result.then==='function')void result.then(()=>{if(token!==request||disposed||!enabled()){pending=false;finishWaiting();exit();if(disposed)cleanup();return;}changed();}).catch(()=>{if(token===request)failed();else{pending=false;finishWaiting();if(disposed)cleanup();}});
  }catch{failed();}
 }
 const move=(event:MouseEvent)=>{
  if(!desired)return;
  if(!enabled()){stop();return;}
  if(locked&&document.pointerLockElement===canvas){look(event.movementX||0,event.movementY||0);return;}
  // Crossing UI resets the origin, preventing a jump on returning to the canvas.
  if(event.target!==canvas){lastX=lastY=undefined;return;}
  const x=event.clientX,y=event.clientY;
  if(lastX!==undefined&&lastY!==undefined)look(x-lastX,y-lastY);
  lastX=x;lastY=y;
 };
 function cleanup(){finishWaiting();document.removeEventListener('mousemove',move);document.removeEventListener('pointerlockchange',changed);document.removeEventListener('pointerlockerror',failed);}
 document.addEventListener('mousemove',move);document.addEventListener('pointerlockchange',changed);document.addEventListener('pointerlockerror',failed);
 return {toggle,stop,state:()=>({aiming:desired&&enabled(),aimFallback:desired&&!locked&&enabled(),aimPending:desired&&pending&&waiting,aimError:error}),dispose(){if(disposed)return;disposed=true;stop();document.removeEventListener('mousemove',move);if(!pending)cleanup();}};
}
