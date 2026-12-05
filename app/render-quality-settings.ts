import type {GameSettings} from './game-settings';

type Quality=GameSettings['quality'];
/** Presets stay within the previous high-quality GPU budget. */
export function renderQualitySettings(quality:Quality,nativePixelRatio:number,adaptiveRatio=1){
 const native=Number.isFinite(nativePixelRatio)&&nativePixelRatio>0?nativePixelRatio:1;
 const presets={
  auto:{maxRatio:adaptiveRatio,shadowSize:1024,shadowExtent:75,detailed:false},
  low:{maxRatio:.75,shadowSize:0,shadowExtent:55,detailed:false},
  medium:{maxRatio:1,shadowSize:1024,shadowExtent:75,detailed:false},
  high:{maxRatio:1.4,shadowSize:1536,shadowExtent:95,detailed:true},
  ultra:{maxRatio:1.6,shadowSize:2048,shadowExtent:115,detailed:true},
 };
 const preset=presets[quality];
 return {...preset,pixelRatio:Math.min(native,Math.max(.5,preset.maxRatio))};
}

/** The intentional wait for a 30 FPS cap is not GPU overload. */
export function adaptiveFrameSample(elapsedMs:number,frameRate:30|60){
 return elapsedMs*frameRate/60;
}
