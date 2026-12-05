import * as T from 'three';
import type {WaterHit} from './water-play';
import {createPistolAim} from './pistol-aim';
import {createSettingsAudioBus} from './settings-runtime';
type Player={position:T.Vector3;aimEquipment:(target:T.Vector3)=>void;waterNozzle:(out:T.Vector3)=>T.Vector3;lookAround?:(dx:number,dy:number)=>void;setExternalLook?:(owned:boolean,resume:boolean)=>void};
type Options={canvas:HTMLCanvasElement;camera:T.PerspectiveCamera;player:Player;enabled:()=>boolean;consumeRound:()=>boolean;trace:(origin:T.Vector3,direction:T.Vector3,length:number)=>WaterHit|undefined;hit:(id:number,direction:T.Vector3)=>boolean;alarm?:(position:T.Vector3)=>boolean;empty:()=>void};
export const PISTOL_RANGE=70,PISTOL_INTERVAL=.28;
/** Bounded hitscan effects. Camera selects the target; muzzle and chest rays prevent corner shots. */
export function createPistolPlay(o:Options){
 const root=new T.Group();root.name='Pistol_shot_effects';root.visible=false;
 const lineGeometry=new T.BufferGeometry(),positions=new Float32Array(6);lineGeometry.setAttribute('position',new T.BufferAttribute(positions,3));
 const lineMaterial=new T.LineBasicMaterial({color:0xffe7a0,transparent:true,opacity:.85,depthWrite:false,toneMapped:false});
 const tracer=new T.Line(lineGeometry,lineMaterial);tracer.frustumCulled=false;root.add(tracer);
 const flashMaterial=new T.MeshBasicMaterial({color:0xffd367,transparent:true,depthWrite:false,toneMapped:false});
 const flash=new T.Mesh(new T.OctahedronGeometry(.075),flashMaterial);flash.scale.set(1,1,2);root.add(flash);
 const impactMaterial=new T.MeshBasicMaterial({color:0xe7d8bd,transparent:true,opacity:.65,depthWrite:false});
 const impact=new T.Mesh(new T.IcosahedronGeometry(.06,0),impactMaterial);root.add(impact);
 const view=new T.Vector3(),origin=new T.Vector3(),target=new T.Vector3(),nozzle=new T.Vector3(),direction=new T.Vector3(),chest=new T.Vector3(),impactPosition=new T.Vector3();
 let mouse=false,key=false,touch=false,queuedShot=false,cooldown=0,effectTime=0,hitTime=0,shotCount=0,hitCount=0,lastHit:number|undefined,audio:AudioContext|undefined,disposed=false;
 let audioOutput:ReturnType<typeof createSettingsAudioBus>|undefined;
 function unlockAudio(){try{if(!audio){audio=new AudioContext();audioOutput=createSettingsAudioBus(audio);}if(audio.state==='suspended')void audio.resume().catch(()=>{});}catch{}}
 function sound(){if(!audio||audio.state!=='running'||!audioOutput)return;const t=audio.currentTime,osc=audio.createOscillator(),gain=audio.createGain(),filter=audio.createBiquadFilter();osc.type='sawtooth';osc.frequency.setValueAtTime(160,t);osc.frequency.exponentialRampToValueAtTime(38,t+.11);filter.type='lowpass';filter.frequency.setValueAtTime(2400,t);filter.frequency.exponentialRampToValueAtTime(180,t+.12);gain.gain.setValueAtTime(.11,t);gain.gain.exponentialRampToValueAtTime(.001,t+.13);osc.connect(filter);filter.connect(gain);gain.connect(audioOutput.input);osc.start(t);osc.stop(t+.14);osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();};}
 // Short stylised vowel cry. The crowd decides when it is allowed, so a burst
 // of gunfire never allocates one sound per pedestrian or per bullet.
 function scream(){
  if(!audio||audio.state!=='running'||!audioOutput)return;
  const t=audio.currentTime+.12,voice=audio.createOscillator(),vibrato=audio.createOscillator(),depth=audio.createGain(),envelope=audio.createGain();
  voice.type='sawtooth';voice.frequency.setValueAtTime(470,t);voice.frequency.exponentialRampToValueAtTime(790,t+.14);voice.frequency.exponentialRampToValueAtTime(410,t+.7);
  vibrato.frequency.value=7.5;depth.gain.value=23;vibrato.connect(depth);depth.connect(voice.frequency);
  envelope.gain.setValueAtTime(.0001,t);envelope.gain.exponentialRampToValueAtTime(.055,t+.07);envelope.gain.setValueAtTime(.045,t+.4);envelope.gain.exponentialRampToValueAtTime(.0001,t+.75);envelope.connect(audioOutput.input);
  const filters=[950,1650,2850].map((frequency,i)=>{const f=audio!.createBiquadFilter();f.type='bandpass';f.frequency.value=frequency;f.Q.value=3+i;voice.connect(f);f.connect(envelope);return f;});
  voice.start(t);vibrato.start(t);voice.stop(t+.78);vibrato.stop(t+.78);voice.onended=()=>{voice.disconnect();vibrato.disconnect();depth.disconnect();envelope.disconnect();filters.forEach(f=>f.disconnect());};
 }
 function releaseTrigger(){mouse=key=touch=queuedShot=false;}
 const aimInput=createPistolAim(o.canvas,o.enabled,(dx,dy)=>o.player.lookAround?.(dx,dy),releaseTrigger,(owned,resume)=>o.player.setExternalLook?.(owned,resume));
 function stop(resumeLook=true){releaseTrigger();aimInput.stop(resumeLook);}
 function setFiring(value:boolean){const next=value&&o.enabled();if(next&&!touch)queuedShot=true;touch=next;if(touch)unlockAudio();}
 const down=(e:PointerEvent)=>{if(e.pointerType!=='mouse'||!o.enabled()||(e.button!==0&&e.button!==2))return;e.preventDefault();e.stopImmediatePropagation?.();if(e.button===2){aimInput.toggle(e.clientX,e.clientY);return;}if(!mouse)queuedShot=true;mouse=true;unlockAudio();};
 const up=()=>{mouse=false;};
 const kd=(e:KeyboardEvent)=>{if(e.code==='Escape'){stop(false);return;}if(e.code!=='KeyJ'||e.repeat||!o.enabled()||(e.target as HTMLElement)?.closest('input,select,textarea,button,[contenteditable=true],[role=slider]'))return;if(!key)queuedShot=true;key=true;unlockAudio();e.preventDefault();};
 const ku=(e:KeyboardEvent)=>{if(e.code==='KeyJ')key=false;};
 const context=(e:MouseEvent)=>{if(o.enabled())e.preventDefault();};
 const cancel=()=>stop(false),hidden=()=>{if(document.hidden)cancel();};
 o.canvas.addEventListener('pointerdown',down,true);window.addEventListener('pointerup',up);window.addEventListener('pointercancel',cancel);o.canvas.addEventListener('lostpointercapture',up);o.canvas.addEventListener('contextmenu',context);window.addEventListener('keydown',kd);window.addEventListener('keyup',ku);window.addEventListener('blur',cancel);document.addEventListener('visibilitychange',hidden);
 function update(dt:number){
  dt=Math.max(0,Math.min(dt,.05));cooldown=Math.max(0,cooldown-dt);effectTime=Math.max(0,effectTime-dt);hitTime=Math.max(0,hitTime-dt);
  if(!o.enabled()){stop();root.visible=false;effectTime=0;return;}
  o.camera.getWorldDirection(view);
  // Start the view ray at the player's depth, past the chase camera and own avatar.
  const depth=Math.max(.1,chest.copy(o.player.position).add(new T.Vector3(0,1.3,0)).sub(o.camera.position).dot(view));
  origin.copy(o.camera.position).addScaledVector(view,depth);target.copy(origin).addScaledVector(view,PISTOL_RANGE);
  o.player.aimEquipment(target);o.player.waterNozzle(nozzle);
  // Retain one down edge across frames, even when its matching up arrives first.
  // A click during cooldown waits for the next legal shot; clicks never stack.
  if((queuedShot||mouse||key||touch)&&cooldown===0){
   queuedShot=false;
   cooldown=PISTOL_INTERVAL;
   if(!o.consumeRound()){o.empty();stop();}
   else{
    if(o.alarm?.(o.player.position))scream();
    const aim=o.trace(origin,view,PISTOL_RANGE);target.copy(origin).addScaledVector(view,aim?.distance??PISTOL_RANGE);o.player.aimEquipment(target);o.player.waterNozzle(nozzle);
    chest.copy(o.player.position);chest.y+=1.3;direction.subVectors(nozzle,chest);const barrelDistance=direction.length();direction.normalize();
    const barrel=o.trace(chest,direction,barrelDistance);let hit:WaterHit|undefined;
    if(barrel){nozzle.copy(chest).addScaledVector(direction,barrel.distance);impactPosition.copy(nozzle);hit=barrel;}
    else{direction.subVectors(target,nozzle);const distance=Math.min(PISTOL_RANGE,direction.length()+.12);direction.normalize();hit=o.trace(nozzle,direction,distance);impactPosition.copy(nozzle).addScaledVector(direction,hit?.distance??distance);}
    shotCount++;if(hit?.person!==undefined&&o.hit(hit.person,direction)){hitTime=.35;hitCount++;lastHit=hit.person;}
    nozzle.toArray(positions,0);impactPosition.toArray(positions,3);lineGeometry.attributes.position.needsUpdate=true;
    flash.position.copy(nozzle);flash.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),direction);impact.position.copy(impactPosition);impact.visible=!!hit;effectTime=.12;sound();
   }
  }
  root.visible=effectTime>0;tracer.visible=effectTime>.065;flash.visible=effectTime>.075;impact.scale.setScalar(1+(1-effectTime/.12)*2);impactMaterial.opacity=effectTime/.12*.65;
 }
 return {root,update,stop,setFiring,state:()=>({...aimInput.state(),canFire:o.enabled(),shooting:o.enabled()&&(mouse||key||touch),shotHit:hitTime>0}),debug:()=>({shots:shotCount,hits:hitCount,lastHit}),dispose(){if(disposed)return;disposed=true;stop();aimInput.dispose();o.canvas.removeEventListener('pointerdown',down,true);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',cancel);o.canvas.removeEventListener('lostpointercapture',up);o.canvas.removeEventListener('contextmenu',context);window.removeEventListener('keydown',kd);window.removeEventListener('keyup',ku);window.removeEventListener('blur',cancel);document.removeEventListener('visibilitychange',hidden);audioOutput?.dispose();audioOutput=undefined;void audio?.close().catch(()=>{});lineGeometry.dispose();lineMaterial.dispose();flash.geometry.dispose();flashMaterial.dispose();impact.geometry.dispose();impactMaterial.dispose();root.removeFromParent();}};
}
