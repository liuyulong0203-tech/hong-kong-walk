/** Shared by walking, driving and the opening: react to sustained load, not one slow frame. */
export function createDrivingQuality(native:number){
 const full=Math.min(native,1.6);let ratio=full,elapsed=0,total=0,count=0,slow=0,stable=0,driving=false;
 return {update(frameMs:number,active:boolean){
  if(active!==driving){driving=active;elapsed=total=count=slow=stable=0;ratio=active?Math.min(full,1):full;return ratio;}
  if(!active||frameMs<=0)return ratio;
  frameMs=Math.min(frameMs,200);
  elapsed+=frameMs;total+=frameMs;count++;if(frameMs>25)slow++;
  // Frame spikes matter while steering, even when the average looks acceptable.
  // Lower quickly under sustained missed frames; recover gently with ample headroom.
  if(elapsed>=1600&&count>=12){const mean=total/count;if(mean>22||slow/count>.15){stable=0;ratio=Math.max(Math.min(full,.65),Math.round((ratio-.1)*100)/100);}else if(mean<17.5&&slow/count<.025){if(++stable>=5){ratio=Math.min(full,1,Math.round((ratio+.05)*100)/100);stable=0;}}else stable=0;elapsed=total=count=slow=0;}
  return ratio;
 },get ratio(){return ratio;}};
}
