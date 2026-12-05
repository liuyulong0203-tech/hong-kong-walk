import type {Vector3} from 'three';
export type PedestrianDialogueActor={id:number;position:Vector3;scale:number;dead?:unknown;hit?:unknown;panic?:{until:number};retaliation?:unknown;wetUntil?:number};
export type PedestrianDialogueBubble={id:number;text:string;position:[number,number,number];remaining:number};
const exchanges=[
 ['飲杯奶茶先？','好呀，前面嗰間啦。'],['今日條街幾熱鬧。','係呀，慢慢行啦。'],['想買個菠蘿包。','新鮮出爐嗰啲最好食。'],['電車就到喇。','唔急，等下一班都得。'],
 ['前面有間便利店。','順便買支水先。'],['夜晚啲招牌幾靚。','行多陣先返去啦。'],['今晚食乜好？','不如食碗雲吞麵。'],['嗰邊海風好舒服。','去碼頭行吓啦。'],
 ['今日要去街市買餸。','記得買啲生果呀。'],['你睇吓呢條小巷。','轉個彎就到大街。'],
] as const;
/** At most two short captions, fed only the existing local pedestrian query. */
export function createPedestrianDialogue(){
 let now=0,nextAt=2,cycle=0,lastSpeaker=-1,checked=0;
 let slots:{actor:PedestrianDialogueActor;text:string;start:number;end:number}[]=[];
 const live=(actor:PedestrianDialogueActor)=>!actor.dead&&!actor.hit;
 const distance=(a:PedestrianDialogueActor,b:{x:number;y:number;z:number})=>(a.position.x-b.x)**2+(a.position.z-b.z)**2;
 return {
  update(time:number,anchor:{x:number;y:number;z:number}|null,candidates:readonly PedestrianDialogueActor[],enabled=true){
   now=time;if(!enabled||!anchor){slots=[];return;}
   slots=slots.filter(s=>s.end>now&&live(s.actor)&&distance(s.actor,anchor)<12*12&&Math.abs(s.actor.position.y-anchor.y)<1.6);
   if(now<nextAt||slots.length)return;
   checked=0;let first:PedestrianDialogueActor|undefined,best=8*8;
   for(const a of candidates){if(checked++>=128)break;if(!live(a)||a.id===lastSpeaker||Math.abs(a.position.y-anchor.y)>1.6)continue;const d=distance(a,anchor);if(d<best){first=a;best=d;}}
   if(!first){nextAt=now+1;return;}
   const pair=exchanges[(cycle++)%exchanges.length],panic=!!first.panic&&first.panic.until>now;
   const text=panic?'小心！快啲走！':first.retaliation?'你做乜呀！':first.wetUntil&&first.wetUntil>now?'嘩！成身都濕晒！':pair[0];
   slots=[{actor:first,text,start:now,end:now+3.4}];lastSpeaker=first.id;nextAt=now+8+(first.id%5);
   if(!panic&&!first.retaliation){
    let second:PedestrianDialogueActor|undefined,nearest=4*4;
    for(const a of candidates.slice(0,128)){if(a===first||!live(a)||a.panic||a.retaliation||Math.abs(a.position.y-first.position.y)>1.2||distance(a,anchor)>10*10)continue;const d=distance(a,first.position);if(d<nearest){second=a;nearest=d;}}
    if(second)slots.push({actor:second,text:pair[1],start:now+1.3,end:now+4.8});
   }
  },
  bubbles():PedestrianDialogueBubble[]{return slots.filter(s=>s.start<=now&&s.end>now&&live(s.actor)).map(s=>({id:s.actor.id,text:s.text,position:[s.actor.position.x,s.actor.position.y+1.98*s.actor.scale,s.actor.position.z],remaining:s.end-now}));},
  stats(){return {active:slots.filter(s=>s.start<=now&&s.end>now&&live(s.actor)).length,capacity:2,lastCandidates:Math.min(checked,128),nextAt};},
 };
}
