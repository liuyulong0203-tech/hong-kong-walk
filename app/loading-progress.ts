export type CityLoadProgress={percent:number;detail:string};
export const INITIAL_CITY_LOAD:CityLoadProgress={percent:0,detail:'正在准备中环城市数据'};

/** Completed work, weighted by stage; never advances merely because time passes. */
export function createLoadReporter(notify?:(progress:CityLoadProgress)=>void){
 let percent=0;
 return(value:number,detail:string)=>{percent=Math.max(percent,Math.min(100,Math.floor(value)));notify?.({percent,detail});};
}

// A full revolution takes 60 seconds, independent of frame rate.
export function loadingOrbit(seconds:number){
 const angle=seconds*Math.PI/30,c=Math.cos(angle),s=Math.sin(angle);
 return {x:50+1150*c-1120*s,y:780,z:570-1150*s-1120*c};
}
