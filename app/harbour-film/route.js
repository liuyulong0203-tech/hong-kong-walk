// Each entry is one bearing and one subject. Travel between entries is continuous.
// Camera endpoints are [distance to focus, scene width, elevation, vertical shift, upward tilt].
const beats=[
 {name:'維港 · 港島全景',start:0,end:5.7,focus:[330,176],bearing:[-.10,-1],sea:1,open:true,
  deep:[1530,1970,4.5,.33,0],flat:[1110,2140,4.5,.39,0]},
 {name:'中環摩天輪',start:9.7,end:14.2,focus:[247.211,11.076],bearing:[.544639035,-.838670568],sea:0,open:true,levelExit:4.2,
  flat:[155,138,31,.045,0],deep:[205,157,23,.22,0]},
 {name:'中銀 · 花園道斜撐',start:18.6,end:24.3,focus:[234,676],bearing:[-49,-73],sea:0,open:false,
  flat:[134,738,7.4,.73,0],deep:[88,294,7.4,.12,0]},
 {name:'中銀 · 東側街角',start:26.1,end:29.95,focus:[235,675],bearing:[74,-24],sea:0,open:true,
  deep:[78,150,9.1,.10,0],flat:[91,714,8.2,.74,0]},
 {name:'The Henderson · 東北街角',start:33.05,end:37.5,focus:[288,579],bearing:[42,-17],deepBearing:[37,-52],sea:0,open:false,
  flat:[45.3,468,7.6,.72,0],deep:[64,245,7.6,.17,0]},
 {name:'The Henderson · 美利道',start:39.2,end:45.2,focus:[286,579],bearing:[-15,-65],sea:0,open:true,
  deep:[67,128,7.1,.08,0],flat:[88,446,7.1,.69,0]},
 {name:'維港 · 山上夜眺',start:49.8,end:53,focus:[-1120-2200*Math.cos(2.662),860-2200*Math.sin(2.662)],bearing:[Math.cos(2.662),Math.sin(2.662)],sea:1,open:false,perspectiveOnly:true,
  flat:[2275,2110,490,0,-10.1],deep:[2200,2200*960/1040,470,0,-.17*180/Math.PI]}
];
const rad=Math.PI/180,lerp=(a,b,s)=>a+(b-a)*s;
const sat=x=>Math.max(0,Math.min(1,x)),ease=x=>{const u=sat(x);return u*u*u*(10+u*(-15+6*u))};
function at(b,u){
 const from=b.open?b.deep:b.flat,to=b.open?b.flat:b.deep;
 const g=ease((u-.16)/.67),travel=ease(u),range=lerp(from[0],to[0],travel);
 const bearing=Math.atan2(b.bearing[1],b.bearing[0]);
 const deepBearing=b.deepBearing?Math.atan2(b.deepBearing[1],b.deepBearing[0]):bearing;
 const yaw=lerp(bearing,deepBearing,b.open?1-travel:travel);
 const [tx,tz]=b.focus;
 const height=lerp(from[2],to[2],travel);
 const width=Math.exp(lerp(Math.log(from[1]),Math.log(to[1]),g));
 // Lower the wheel camera as the lens flattens. The matching shift keeps the hub framed.
 const lower=b.levelExit===undefined?0:(height-b.levelExit)*g*g;
 return {x:tx+Math.cos(yaw)*range,z:tz+Math.sin(yaw)*range,tx,tz,range,yaw,
  w:width,y:height-lower,
  p:b.perspectiveOnly?1:b.open?1-g:g,shift:lerp(from[3],to[3],g)+2*lower/(width*.5625),tilt:lerp(from[4],to[4],g)*rad,sea:b.sea};
}
// On the two longer transfers follow the shoreline and the open park corridor.
// These are guide points along the move, without an extra lens beat or dwelling angle.
const corridors=new Map([
 [0,[[245,-710],[400,-305]]],
 [1,[[451,-92],[466,332]]],
 [2,[[222,590],[281,623]]],
 // Track alongside both facades through the gap west of Fairmont House.
 [3,[[324,620],[327,590]]],
 [4,[[310,515],[287,512]]],
 [5,[[245,450],[-750,625]]]
]);
function travel(a,b,u,index){
 const s=ease(u),result={};
 for(const key of ['x','z','tx','tz','y','p','shift','tilt','sea'])result[key]=lerp(a[key],b[key],s);
 const guide=corridors.get(index);
 if(guide){const v=1-s;
  for(const [j,k] of ['x','z'].entries())result[k]=v*v*v*a[k]+3*v*v*s*guide[0][j]+3*v*s*s*guide[1][j]+s*s*s*b[k];
 }
 // Aim follows the shortest signed turn, avoiding a spin when the camera passes the line of sight.
 const angle=Math.atan2(Math.sin(b.yaw-a.yaw),Math.cos(b.yaw-a.yaw));
 result.yaw=a.yaw+angle*s;
 result.range=Math.exp(lerp(Math.log(a.range),Math.log(b.range),s));
 result.w=Math.exp(lerp(Math.log(a.w),Math.log(b.w),s));
 // Keep the wheel in sight as the camera approaches from the harbour.
 if(index===0){
  result.yaw=Math.atan2(result.z-result.tz,result.x-result.tx);
  result.range=Math.hypot(result.x-result.tx,result.z-result.tz);
 }
 if(index===2||index===3||index===4){
  result.yaw=Math.atan2(result.z-result.tz,result.x-result.tx);
  result.range=Math.hypot(result.x-result.tx,result.z-result.tz);
  if(index!==3)result.w*=1+.25*Math.sin(Math.PI*s)**2;
 }
 if(index===1){
  // Leave the wheel along the open waterfront and turn inland towards Garden Road.
  result.tx=result.x-Math.cos(result.yaw)*result.range;
  result.tz=result.z-Math.sin(result.yaw)*result.range;
  result.w*=1+.42*Math.sin(Math.PI*s)**2;
 }
 if(index===5){
  // Rise out of the street before crossing the rooftops, then settle onto the ridge.
  result.y=lerp(a.y,b.y,ease(Math.min(1,u*1.9)));
  const arc=Math.sin(Math.PI*s)**2;
  result.p=ease(Math.min(1,u/.28));
  result.w*=1+.18*arc;
  result.yaw=Math.atan2(result.z-result.tz,result.x-result.tx);
  result.range=Math.hypot(result.x-result.tx,result.z-result.tz);
  const targetHeight=lerp(a.y,b.y+b.range*Math.tan(b.tilt),s);
  result.tilt=lerp(a.tilt,Math.atan2(targetHeight-result.y,Math.max(result.range,result.y*1.25)),ease(u/.5));
 }
 return result;
}
export function shot(t){
 const i=Math.max(0,beats.findLastIndex(b=>t>=b.start)),b=beats[i];
 // Follow the same north-side sight line towards an occupied floor, then open back to the district.
 if(i===5 && t<=b.end){
  const base=at(b,0), wide={...at(b,1),y:39.6}, aim=[286,558.6], yaw=base.yaw, range=22;
  const close={...base,tx:aim[0],tz:aim[1],x:aim[0]+range*Math.cos(yaw),z:aim[1]+range*Math.sin(yaw),
   y:39.6,range,w:16.5,shift:0,tilt:1.55*rad};
  const leaving=t>42.6, k=leaving?ease((t-42.6)/2.4):ease((t-39.2)/1.55);
  const a=leaving?close:base,c=leaving?wide:close,p={...a};
  for(const key of ['x','z','tx','tz','y','shift','tilt','p'])p[key]=lerp(a[key],c[key],k);
  p.range=Math.hypot(p.x-p.tx,p.z-p.tz);p.w=Math.exp(lerp(Math.log(a.w),Math.log(c.w),k));
  // Start the upward glance only along the last stretch to the occupied window.
  const toWindow=Math.hypot(p.x-aim[0],p.z-aim[1]);
  p.tilt=close.tilt*ease((32-toWindow)/(32-range));
  return p;
 }
 if(t<=b.end||i===beats.length-1)return at(b,sat((t-b.start)/(b.end-b.start)));
 const next=beats[i+1];const departure=at(b,1);
 if(i===5)departure.y=39.6;
 return travel(departure,at(next,0),(t-b.end)/(next.start-b.end),i);
}
export const flatTimes=beats.filter(b=>!b.perspectiveOnly).map((b,i)=>i===5?b.end-.10:lerp(b.start,b.end,b.open?.94:.06));
export const cameraBeats=beats;

// During the harbour-to-street move the near plane widens to hundreds of metres.
// Its lower edge must stay above the street even at the exact orthographic endpoint.
function clearanceShift(p,t,near){
 const street=ease((t-14.2)/1.5)*(1-ease((t-45.2)/.7));
 if(street===0)return p.shift;
 const verticalSpan=p.w*.5625*(1-p.p+p.p*near/p.range)*Math.cos(p.tilt);
 const aboveStreet=t>=39.2?Math.max(0,p.y-7.1):0;
 const allowedDrop=1.05+aboveStreet+near*Math.sin(p.tilt);
 const minimumShift=1-2*allowedDrop/verticalSpan;
 // A smooth maximum keeps the vertical framing speed continuous as the constraint releases.
 const delta=minimumShift-p.shift,softness=.024;
 const lift=delta<=-softness?0:delta>=softness?delta:(delta+softness)**2/(4*softness);
 return p.shift+street*lift;
}

// A widening near plane needs clearance over the street. Spread that framing adjustment
// over a short time window while keeping every sample above its required clearance.
const framingHz=60, framingRadius=55;
const required=Array.from({length:53*framingHz+1},(_,i)=>{
 const t=i/framingHz;return clearanceShift(shot(t),t,.3);
});
const upper=required.map((_,i)=>Math.max(...required.slice(Math.max(0,i-framingRadius),i+framingRadius+1)));
const weights=Array.from({length:2*framingRadius+1},(_,i)=>
 .5+.5*Math.cos(Math.PI*(i-framingRadius)/framingRadius));
const totalWeight=weights.reduce((a,b)=>a+b,0);
const framing=required.map((_,i)=>weights.reduce((sum,weight,j)=>
 sum+weight*upper[Math.max(0,Math.min(i+j-framingRadius,upper.length-1))],0)/totalWeight);
export function streetFraming(p,t,near){
 const blend=ease((t-13.7)/.5)*(1-ease((t-45.2)/1.0));
 if(!blend)return clearanceShift(p,t,near);
 const frame=t*framingHz,i=Math.floor(frame);
 const filtered=lerp(framing[i],framing[i+1],frame-i);
 const floor=clearanceShift(p,t,near);
 return lerp(floor,Math.max(floor,filtered),blend);
}
