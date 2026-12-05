'use client';
import {useEffect,useState} from 'react';
import './pedestrian-dialogue.css';

type Bubble={id:number;text:string;x:number;y:number};
type DialogueWorld={dialogueState:()=>Bubble[]};

/** Screen-space captions are bounded and never consume a gameplay pointer. */
export function PedestrianDialogueOverlay({world}:{world:DialogueWorld}){
 const [bubbles,setBubbles]=useState<Bubble[]>([]);
 useEffect(()=>{
  let frame=0,last=-Infinity,disposed=false;
  const tick=(time:number)=>{
   if(disposed||document.hidden){frame=0;return;}
   if(time-last>=100){last=time;const next=world.dialogueState().filter(b=>Number.isFinite(b.x)&&Number.isFinite(b.y)&&b.x>=0&&b.x<=1&&b.y>=0&&b.y<=1).slice(0,2);
    setBubbles(previous=>previous.length===next.length&&previous.every((b,i)=>b.id===next[i].id&&b.text===next[i].text&&Math.abs(b.x-next[i].x)<.0005&&Math.abs(b.y-next[i].y)<.0005)?previous:next);
   }
   frame=requestAnimationFrame(tick);
  };
  const visibility=()=>{if(document.hidden){if(frame)cancelAnimationFrame(frame);frame=0;setBubbles([]);}else if(!frame){last=-Infinity;frame=requestAnimationFrame(tick);}};
  document.addEventListener('visibilitychange',visibility);visibility();
  return()=>{disposed=true;if(frame)cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',visibility);};
 },[world]);
 return <div className="pedestrian-dialogue-layer" aria-label="附近路人交谈">{bubbles.map(b=><div key={b.id+':'+b.text} className="pedestrian-dialogue-bubble" style={{left:`${b.x*100}%`,top:`${b.y*100}%`}}>{b.text}</div>)}</div>;
}
