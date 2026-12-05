export const CLIMATE_STAGES=['黎明','晴天','阴天','雨天','乌云大风','黄昏'] as const;
export const makeClimateDurations=(random= Math.random)=>CLIMATE_STAGES.map(()=>300+random()*300);
/** One visit has stable random durations; manual day/dusk starts that phase anew. */
export function climateAt(seconds:number,durations:number[]=[420,480,360,540,390,450]){
 const total=durations.reduce((a,b)=>a+b,0);let elapsed=((seconds%total)+total)%total,index=0;
 while(index<5&&elapsed>=durations[index])elapsed-=durations[index++];
 const values=[{hour:6.25,cloud:.23,wind:.12,rain:0},{hour:10.5,cloud:.2,wind:.18,rain:0},{hour:13,cloud:.82,wind:.36,rain:0},{hour:14.5,cloud:.96,wind:.6,rain:1},{hour:16,cloud:1,wind:1.5,rain:.85},{hour:17.55,cloud:.32,wind:.22,rain:0}];
 const current=values[index],previous=values[(index+5)%6],t=Math.min(1,elapsed/12),blend=t*t*(3-2*t);
 // Start the visit at dawn; later cycles and manual changes blend through their boundary.
 const mix=(key:'cloud'|'wind'|'rain')=>seconds<12&&index===0?current[key]:previous[key]+(current[key]-previous[key])*blend;
 return {index,name:CLIMATE_STAGES[index],hour:current.hour,cloud:mix('cloud'),wind:mix('wind'),rain:mix('rain'),snow:0,remaining:durations[index]-elapsed,duration:durations[index]};
}
