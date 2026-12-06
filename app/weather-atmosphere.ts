const clamp=(n:number)=>Math.max(0,Math.min(1,n));
const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t);};
const blend=(a:number,b:number,t:number)=>a+(b-a)*t;
function envelope(hour:number,start:number,peak:number,end:number){return hour<=peak?smooth((hour-start)/(peak-start)):1-smooth((hour-peak)/(end-peak));}

/** Clock-driven, continuous dawn/dusk atmosphere. Rain still controls the
 * baseline visibility; no extra lights, reflections or post-processing pass. */
export function atmosphereAt(hour:number,rain=0){
 const h=((hour%24)+24)%24,r=clamp(rain),morningMist=0,duskTint=envelope(h,16.75,17.75,19.5);
 const daytimeFar=16000-r*10500,eveningFar=8500-r*4200;
 return {morningMist,duskTint,
  fogNear:blend(4800-r*3300,350,duskTint),
  fogFar:blend(daytimeFar,eveningFar,duskTint)};
}
