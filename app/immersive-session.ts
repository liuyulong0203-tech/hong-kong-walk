export type ImmersiveState={locked:boolean;fullscreen:boolean;pending:boolean;fullscreenError:boolean;pointerExpected:boolean};
export const INITIAL_IMMERSIVE_STATE:ImmersiveState={locked:false,fullscreen:false,pending:false,fullscreenError:false,pointerExpected:false};

/** Coordinates browser presentation only. The existing walking/driving/aim
 * controllers remain the sole owners of pointer lock and camera movement. */
export function createImmersiveSession(options:{canvas:()=>HTMLCanvasElement|null;captureLook:()=>void|Promise<void>;onChange:(state:ImmersiveState)=>void;onFullscreenExit:()=>void;desktop?:()=>boolean}){
 let playing=false,disposed=false,pending=false,fullscreenError=false,pointerExpected=false,wasFullscreen=!!document.fullscreenElement,request=0;
 let timer:ReturnType<typeof setTimeout>|undefined;
 const desktop=options.desktop??(()=>typeof matchMedia==='function'&&matchMedia('(any-pointer: fine)').matches);
 const state=():ImmersiveState=>({locked:!!options.canvas()&&document.pointerLockElement===options.canvas(),fullscreen:!!document.fullscreenElement,pending,fullscreenError,pointerExpected});
 const emit=()=>{if(!disposed)options.onChange(state());};
 function clearTimer(){if(timer!==undefined){clearTimeout(timer);timer=undefined;}}
 function pointerChanged(){if(state().locked){pending=false;clearTimer();}emit();}
 function pointerFailed(){pending=false;clearTimer();emit();}
 function fullscreenChanged(){const now=!!document.fullscreenElement,exited=wasFullscreen&&!now;wasFullscreen=now;if(now)fullscreenError=false;emit();if(exited&&playing&&!disposed)options.onFullscreenExit();}
 function setPlaying(value:boolean){playing=value;if(!value){request++;pending=false;clearTimer();}emit();}
 function enter(requirePointer=true){
  if(disposed)return;
  playing=true;pointerExpected=requirePointer&&desktop();fullscreenError=false;pending=pointerExpected&&!state().locked;
  const token=++request;clearTimer();emit();
  // Request lock before fullscreen: fullscreen may consume transient activation.
  // Both calls stay in the original click; neither waits for character loading.
  if(pending){try{
    const capture=options.captureLook();
    if(capture)void capture.catch(()=>{if(token===request&&!disposed)pointerFailed();});
   }catch{pending=false;}}
  if(!document.fullscreenElement){
   if(typeof document.documentElement.requestFullscreen!=='function'){fullscreenError=true;}
   else try{const result=document.documentElement.requestFullscreen();void Promise.resolve(result).then(()=>{if(token===request&&!disposed)fullscreenChanged();}).catch(()=>{if(token===request&&!disposed){fullscreenError=true;emit();}});}catch{fullscreenError=true;}
  }
  if(pending&&!state().locked)timer=setTimeout(()=>{timer=undefined;pending=false;emit();},650);
  else pending=false;
  emit();
 }
 document.addEventListener('pointerlockchange',pointerChanged);document.addEventListener('pointerlockerror',pointerFailed);document.addEventListener('fullscreenchange',fullscreenChanged);
 return {enter,setPlaying,state,dispose(){disposed=true;playing=false;request++;clearTimer();document.removeEventListener('pointerlockchange',pointerChanged);document.removeEventListener('pointerlockerror',pointerFailed);document.removeEventListener('fullscreenchange',fullscreenChanged);}};
}
