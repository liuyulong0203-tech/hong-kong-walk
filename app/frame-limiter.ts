/** Pace simulation and rendering together, without accumulating catch-up frames. */
export function createFrameLimiter(frameRate:30|60=60){
 let interval=1000/frameRate,last:number|null=null,next=0,windowMs=0,windowFrames=0,fps=0;
 const reset=()=>{last=null;next=windowMs=windowFrames=fps=0;};
 return {
  setFrameRate(value:30|60){if(frameRate!==value){frameRate=value;interval=1000/value;reset();}},
  reset,
  advance(now:number):{elapsedMs:number}|null {
   if(!Number.isFinite(now))return null;
   if(last===null||now<last){last=now;next=now+interval;return {elapsedMs:0};}
   // A small tolerance avoids a 59.94 Hz display accidentally running at 30 FPS.
   if(now+.2<next)return null;
   const elapsedMs=now-last;last=now;
   // Keep the cadence on high-refresh displays; after a stall, start a new cadence.
   next=elapsedMs>interval*2.5?now+interval:next+(Math.floor(Math.max(0,now-next)/interval)+1)*interval;
   windowMs+=elapsedMs;windowFrames++;
   if(windowMs>=500){fps=windowFrames*1000/windowMs;windowMs=windowFrames=0;}
   return {elapsedMs};
  },
  get frameRate(){return frameRate;},
  get fps(){return fps;},
 };
}
