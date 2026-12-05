import type {GameSettings} from './game-settings';

type AudioChannel='effects'|'music';
type AudioBus={context:AudioContext;input:GainNode;channel:AudioChannel};
const audioBuses=new Set<AudioBus>();
let lookSettings:Readonly<{lookSensitivity:number;invertY:boolean}>={lookSensitivity:1,invertY:false};
let masterVolume=.8,effectsVolume=.9,musicVolume=0;
const percentage=(value:number,fallback:number)=>Number.isFinite(value)?Math.max(0,Math.min(100,value))/100:fallback;

/** Reading preferences never starts or resumes an AudioContext. */
export function applyRuntimeSettings(settings:GameSettings){
 lookSettings={lookSensitivity:Number.isFinite(settings.lookSensitivity)?Math.max(.25,Math.min(2.5,settings.lookSensitivity)):1,invertY:settings.invertY===true};
 masterVolume=percentage(settings.masterVolume,masterVolume);effectsVolume=percentage(settings.effectsVolume,effectsVolume);musicVolume=percentage(settings.musicVolume,musicVolume);
 for(const bus of audioBuses){
  if(bus.context.state==='closed')continue;
  const gain=getAudioGain(bus.channel),now=bus.context.currentTime;
  bus.input.gain.cancelScheduledValues(now);
  // Mute immediately; smooth other changes to avoid clicks in sustained engines.
  if(gain===0)bus.input.gain.setValueAtTime(0,now);else bus.input.gain.setTargetAtTime(gain,now,.015);
 }
}
export function getLookSettings(){return lookSettings;}
export function getAudioGain(channel:AudioChannel='effects'){return masterVolume*(channel==='effects'?effectsVolume:musicVolume);}

/** One shared-settings output per existing context, after its local envelopes. */
export function createSettingsAudioBus(context:AudioContext,channel:AudioChannel='effects'){
 const input=context.createGain(),bus={context,input,channel};input.gain.value=getAudioGain(channel);input.connect(context.destination);audioBuses.add(bus);
 return {input,dispose(){audioBuses.delete(bus);input.disconnect();}};
}
