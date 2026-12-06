export type GameSettings = {
 version:1;
 quality:'auto'|'low'|'medium'|'high'|'ultra';
 frameRate:30|60;
 showFps:boolean;
 masterVolume:number;
 musicVolume:number;
 musicSource:'original'|'radio';
 originalTrack:'promenade'|'night';
 radioStation:'nightride'|'chillsynth';
 effectsVolume:number;
 hudScale:number;
 lookSensitivity:number;
 invertY:boolean;
 tutorialHints:boolean;
};
export const GAME_SETTINGS_KEY='hk-game-settings';
export const DEFAULT_GAME_SETTINGS:GameSettings={version:1,quality:'auto',frameRate:60,showFps:false,masterVolume:80,musicVolume:35,musicSource:'original',originalTrack:'promenade',radioStation:'nightride',effectsVolume:90,hudScale:100,lookSensitivity:1,invertY:false,tutorialHints:true};
export function normalizeGameSettings(value:unknown):GameSettings{
 const input=value&&typeof value==='object'?value as Record<string,unknown>:{};
 const number=(key:keyof GameSettings,min:number,max:number)=>typeof input[key]==='number'&&Number.isFinite(input[key])?Math.min(max,Math.max(min,input[key] as number)):DEFAULT_GAME_SETTINGS[key] as number;
 const bool=(key:'showFps'|'invertY'|'tutorialHints')=>typeof input[key]==='boolean'?input[key] as boolean:DEFAULT_GAME_SETTINGS[key];
 return {version:1,quality:['auto','low','medium','high','ultra'].includes(input.quality as string)?input.quality as GameSettings['quality']:'auto',frameRate:input.frameRate===30?30:60,showFps:bool('showFps'),masterVolume:number('masterVolume',0,100),musicVolume:number('musicVolume',0,100),musicSource:input.musicSource==='radio'?'radio':'original',originalTrack:input.originalTrack==='night'?'night':'promenade',radioStation:input.radioStation==='chillsynth'?'chillsynth':'nightride',effectsVolume:number('effectsVolume',0,100),hudScale:number('hudScale',75,125),lookSensitivity:number('lookSensitivity',.25,2.5),invertY:bool('invertY'),tutorialHints:bool('tutorialHints')};
}
export function readGameSettings(legacyQuality?:'auto'|'high'|'balanced'):GameSettings{
 try {const raw=localStorage.getItem(GAME_SETTINGS_KEY);if(raw){const parsed=JSON.parse(raw);if(parsed?.version===1)return normalizeGameSettings(parsed);}}
 catch{/* Browser storage may be unavailable; settings still work for this session. */}
 return {...DEFAULT_GAME_SETTINGS,quality:legacyQuality==='balanced'?'medium':legacyQuality??'auto'};
}
export function saveGameSettings(value:GameSettings){try{localStorage.setItem(GAME_SETTINGS_KEY,JSON.stringify(normalizeGameSettings(value)));}catch{/* Session settings remain usable without storage. */}}
