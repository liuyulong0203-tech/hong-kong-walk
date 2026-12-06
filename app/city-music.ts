import type {GameSettings} from './game-settings';
import {createSettingsAudioBus} from './settings-runtime';
import {PROMENADE} from './promenade-score';
import {ORIGINAL_CITY_MUSIC,renderOriginalCityMusic} from './original-city-music';

export type MusicState={status:'stopped'|'loading'|'playing'|'error';message:string;source:'original'|'radio';title:string};
export const CITY_RADIO_STATIONS={
 nightride:{title:'霓虹夜行 · Synthwave',url:'https://stream.nightride.fm/nightride.mp3',oggUrl:'https://stream.nightride.fm/nightride.ogg',website:'https://nightride.fm/?station=nightride'},
 chillsynth:{title:'舒缓电子 · Chillsynth',url:'https://stream.nightride.fm/chillsynth.mp3',oggUrl:'https://stream.nightride.fm/chillsynth.ogg',website:'https://nightride.fm/?station=chillsynth'},
} as const;
const LOAD_TIMEOUT_MS=15000;

/** Playback belongs to this page session. Merely reading settings never requests audio. */
export function createCityMusic(initialSettings:GameSettings){
 let pausedByPlayer=false;
 let settings={...initialSettings},disposed=false,generation=0;
 let context:AudioContext|null=null,bus:ReturnType<typeof createSettingsAudioBus>|null=null;
 let original:AudioBufferSourceNode|null=null,radio:HTMLAudioElement|null=null;
 let timeout:ReturnType<typeof setTimeout>|null=null,detachRadio:(()=>void)|null=null;
 let finishPending:(()=>void)|null=null,pending:Promise<void>|null=null;
 const listeners=new Set<(state:MusicState)=>void>();
 const selected=()=>settings.musicSource==='radio'?CITY_RADIO_STATIONS[settings.radioStation]:{title:settings.originalTrack==='night'?ORIGINAL_CITY_MUSIC.title:PROMENADE.title,url:''};
 let state:MusicState={status:'stopped',message:'点击播放开启音乐。',source:settings.musicSource,title:selected().title};
 const gain=()=>Math.max(0,Math.min(100,settings.masterVolume))/100*Math.max(0,Math.min(100,settings.musicVolume))/100;
 function publish(status:MusicState['status'],message:string){
  state={status,message,source:settings.musicSource,title:selected().title};
  if(!disposed)for(const listener of listeners)listener({...state});
 }
 function clearTimer(){if(timeout!==null){clearTimeout(timeout);timeout=null;}}
 function finish(){clearTimer();const resolve=finishPending;finishPending=null;pending=null;resolve?.();}
 function closeRadio(){detachRadio?.();detachRadio=null;if(radio){radio.pause();radio.removeAttribute('src');radio.load();radio=null;}}
 function cleanup(){
  generation++;clearTimer();closeRadio();
  if(original){original.onended=null;try{original.stop();}catch{/* An unstarted or already stopped source needs no stop. */}original.disconnect();original=null;}
  if(context?.state==='running')void context.suspend().catch(()=>{});
  finish();
 }
 function pauseWith(message:string){cleanup();publish('stopped',message);}
 function fail(message:string){cleanup();publish('error',message);}
 function updateVolume(){
  const volume=gain();
  if(radio){radio.volume=volume;radio.muted=volume===0;}
  if(context&&bus&&context.state!=='closed'){
   bus.input.gain.cancelScheduledValues(context.currentTime);
   if(volume===0)bus.input.gain.setValueAtTime(0,context.currentTime);
   else bus.input.gain.setTargetAtTime(volume,context.currentTime,.015);
  }
 }
 function armTimeout(id:number){
  clearTimer();timeout=setTimeout(()=>{if(!disposed&&id===generation)fail(settings.musicSource==='radio'?'电台连接超时，请重试或切换频道。':'音乐准备超时，请重试。');},LOAD_TIMEOUT_MS);
 }
 function setSettings(next:GameSettings){
  if(disposed)return;
  const changed=next.musicSource!==settings.musicSource||next.radioStation!==settings.radioStation||next.originalTrack!==settings.originalTrack;
  settings={...next};
  if(changed)pauseWith('已切换音源，点击播放开始收听。');
  updateVolume();
 }
 function play():Promise<void>{
  if(disposed||state.status==='playing')return Promise.resolve();
  if(document.hidden){pauseWith('请返回网页后点击播放。');return Promise.resolve();}
  if(pending)return pending;
  pausedByPlayer=false;cleanup();const id=generation;
  publish('loading',settings.musicSource==='radio'?'正在连接电台…':'正在准备原创音乐…');
  const completion=new Promise<void>(resolve=>{finishPending=resolve;});pending=completion;armTimeout(id);
  const current=()=>!disposed&&id===generation;
  const playing=()=>{if(current()){publish('playing',settings.musicSource==='radio'?'正在播放网络电台。':'正在播放原创音乐。');finish();}};
  const failed=(error:unknown,mediaError=false)=>{
   if(!current())return;
   const detail=error&&typeof error==='object'?error as {name?:unknown;code?:unknown;message?:unknown}:{};
   const name=typeof detail.name==='string'?detail.name:'',code=mediaError&&typeof detail.code==='number'?detail.code:null;
   console.warn('[city-music] Playback failed',{source:settings.musicSource,station:settings.musicSource==='radio'?settings.radioStation:undefined,name,code,message:typeof detail.message==='string'?detail.message:'',readyState:radio?.readyState,networkState:radio?.networkState});
   const mediaMessages:Record<number,string>={1:'电台播放已中断，请点击重试。',2:'电台网络连接失败，请重试或切换频道。',3:'电台音频解码失败，请换台或在外部浏览器中重试。',4:'当前浏览器无法播放此电台直播，请换台或在外部浏览器中重试。'};
   fail(name==='NotAllowedError'?'浏览器已阻止播放，请再次点击播放。':settings.musicSource==='radio'?code!==null&&mediaMessages[code]?mediaMessages[code]:name==='NotSupportedError'?mediaMessages[4]:'电台暂时无法连接，请重试或切换频道。':'音乐暂时无法播放，请重试。');
  };
  try{
   if(settings.musicSource==='radio'){
    const firstAudio=new Audio(),station=CITY_RADIO_STATIONS[settings.radioStation];
    const score=(value:CanPlayTypeResult)=>value==='probably'?2:value==='maybe'?1:0;
    const mp3=score(firstAudio.canPlayType('audio/mpeg')),ogg=score(firstAudio.canPlayType('audio/ogg; codecs="opus"'));
    const preferred=ogg>mp3?'ogg':'mp3';let retried=false;
    function startRadio(format:'mp3'|'ogg',audio=new Audio()){
     if(!current())return;
     closeRadio();radio=audio;audio.preload='none';audio.volume=gain();audio.muted=gain()===0;
     if(timeout===null)armTimeout(id);
     const active=()=>current()&&radio===audio;
     const onPlaying=()=>{if(active())playing();};
     const buffering=()=>{if(active()){publish('loading','电台正在缓冲…');if(timeout===null)armTimeout(id);}};
     const ended=()=>{if(active())fail('电台连接已结束，请点击重试。');};
     const onError=(error:unknown,mediaError=false)=>{
      if(!active())return;
      const detail=error&&typeof error==='object'?error as {name?:unknown;code?:unknown}:{};
      if(!retried&&(mediaError&&detail.code===4||detail.name==='NotSupportedError')){
       retried=true;const alternate=format==='mp3'?'ogg':'mp3';
       console.warn('[city-music] Trying alternative stream format',{station:settings.radioStation,from:format,to:alternate,code:mediaError?detail.code:null,name:detail.name});
       publish('loading','正在尝试兼容的直播格式…');startRadio(alternate);return;
      }
      failed(error,mediaError);
     };
     const error=()=>onError(audio.error,true);
     audio.addEventListener('playing',onPlaying);audio.addEventListener('waiting',buffering);audio.addEventListener('stalled',buffering);audio.addEventListener('error',error);audio.addEventListener('ended',ended);
     detachRadio=()=>{audio.removeEventListener('playing',onPlaying);audio.removeEventListener('waiting',buffering);audio.removeEventListener('stalled',buffering);audio.removeEventListener('error',error);audio.removeEventListener('ended',ended);};
     audio.src=format==='mp3'?station.url:station.oggUrl;
     // Native media playback needs no permission to read cross-origin stream samples.
     void audio.play().then(onPlaying,onError);
    }
    if(mp3||ogg)startRadio(preferred,firstAudio);
    else{const unsupported=new Error('Neither MP3 nor Ogg Opus is supported');unsupported.name='NotSupportedError';failed(unsupported);}
   }else{
    if(!context||context.state==='closed'){context=new AudioContext({latencyHint:'playback'});bus=createSettingsAudioBus(context,'music');}
    const activeContext=context;updateVolume();
    // Resume in the click handler, before waiting for the cached offline composition.
    const resumed=activeContext.resume();
    void Promise.all([resumed,renderOriginalCityMusic(settings.originalTrack,activeContext)]).then(([,buffer])=>{
     if(!current())return;
     const source=activeContext.createBufferSource();original=source;source.buffer=buffer;source.loop=true;source.connect(bus!.input);source.start();playing();
    }).catch(failed);
   }
  }catch(error){failed(error);}
  return completion;
 }
 const hidden=()=>{if(document.hidden&&(state.status==='playing'||state.status==='loading'))pauseWith('网页进入后台，音乐已暂停。');};
 const pageHide=()=>{if(state.status==='playing'||state.status==='loading')pauseWith('页面已离开，音乐已暂停。');};
 document.addEventListener('visibilitychange',hidden);window.addEventListener('pagehide',pageHide);
 return {
  setSettings,play,startGameplay(){if(!pausedByPlayer&&settings.musicSource==='original')void play();},pause(){if(!disposed){pausedByPlayer=true;pauseWith('音乐已暂停。');}},getState:():MusicState=>({...state}),
  subscribe(listener:(state:MusicState)=>void){if(!disposed)listeners.add(listener);return()=>{listeners.delete(listener);};},
  dispose(){if(disposed)return;disposed=true;cleanup();state={...state,status:'stopped',message:'音乐已停止。'};document.removeEventListener('visibilitychange',hidden);window.removeEventListener('pagehide',pageHide);listeners.clear();bus?.dispose();bus=null;if(context&&context.state!=='closed')void context.close().catch(()=>{});context=null;},
 };
}
