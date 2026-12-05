export const PHOTO_ASPECTS={'16:9':16/9,'4:3':4/3,'9:16':9/16,'3:4':3/4} as const;
export type PhotoAspect=keyof typeof PHOTO_ASPECTS;
export function photoFrame(width:number,height:number,aspect:PhotoAspect){
 const ratio=PHOTO_ASPECTS[aspect],w=Math.min(width*.78,height*.68*ratio),h=w/ratio;
 return{width:w,height:h,left:(width-w)/2,top:(height-h)/2};
}
export function photoResolution(aspect:PhotoAspect){
 const ratio=PHOTO_ASPECTS[aspect];return ratio>=1?{width:1600,height:Math.round(1600/ratio)}:{width:Math.round(1600*ratio),height:1600};
}
