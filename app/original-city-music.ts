import {PROMENADE,schedulePromenade} from './promenade-score';
/** An original, hand-composed instrumental. No external recordings or samples. */
export const ORIGINAL_CITY_MUSIC={title:'维港夜行',bpm:90,bars:16,duration:128/3} as const;
const SAMPLE_RATE=22050;
export type OriginalTrack='promenade'|'night';
const renders=new Map<OriginalTrack,Promise<AudioBuffer>>();

export function renderOriginalCityMusic(track:OriginalTrack='night',playbackContext?:AudioContext):Promise<AudioBuffer>{
 const cached=renders.get(track);
 if(cached)return cached;
 // The new score is bundled pre-rendered so the city and its instruments do
 // not compete for CPU during the first interactive frames.
 const prepare=async()=>{
  if(track==='promenade'&&playbackContext){
   const response=await fetch(new URL('music/central-promenade.flac',document.baseURI));
   if(!response.ok)throw new Error('原创音乐文件加载失败');
   return playbackContext.decodeAudioData(await response.arrayBuffer());
  }
  return render(track);
 };
 const result=Promise.resolve().then(prepare).catch(error=>{renders.delete(track);throw error;});
 renders.set(track,result);
 return result;
}

async function render(track:OriginalTrack){
 const score=track==='promenade'?PROMENADE:ORIGINAL_CITY_MUSIC;
 const BEAT=60/score.bpm,duration=score.bars*4*BEAT,LOOP_FRAMES=Math.round(duration*SAMPLE_RATE);
 const Offline=globalThis.OfflineAudioContext||(globalThis as unknown as {webkitOfflineAudioContext?:typeof OfflineAudioContext}).webkitOfflineAudioContext;
 if(!Offline)throw new Error('当前浏览器不支持原创音乐离线合成');
 // Render two identical phrases; keep the second, including the preceding
 // phrase's releases and room tail. The loop is an exact integer sample count.
 const context=new Offline(2,LOOP_FRAMES*2,SAMPLE_RATE),output=context.createGain();
 output.gain.value=.72;
 const limiter=context.createDynamicsCompressor();limiter.threshold.value=-17;limiter.knee.value=12;limiter.ratio.value=2.8;limiter.attack.value=.012;limiter.release.value=.18;
 output.connect(limiter);limiter.connect(context.destination);
 const room=context.createConvolver(),roomLevel=context.createGain();roomLevel.gain.value=.13;room.connect(roomLevel).connect(output);
 const roomBuffer=context.createBuffer(2,Math.round(SAMPLE_RATE*1.7),SAMPLE_RATE);
 let seed=81371;
 const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296*2-1;};
 for(let ch=0;ch<2;ch++){const samples=roomBuffer.getChannelData(ch);for(let i=0;i<samples.length;i++)samples[i]=random()*Math.exp(-i/(SAMPLE_RATE*.36))*Math.min(1,i/(SAMPLE_RATE*.012))*.65;}
 room.buffer=roomBuffer;
 const noiseBuffer=context.createBuffer(1,SAMPLE_RATE,SAMPLE_RATE),noise=noiseBuffer.getChannelData(0);
 for(let i=0;i<noise.length;i++)noise[i]=random();
 const frequency=(midi:number)=>440*Math.pow(2,(midi-69)/12);
 const panned=(pan:number,wet:number)=>{const p=context.createStereoPanner();p.pan.value=pan;p.connect(output);if(wet){const send=context.createGain();send.gain.value=wet;p.connect(send).connect(room);}return p;};
 const keys=panned(-.24,.65),melody=panned(.18,.8),bass=panned(0,0),pad=panned(.06,1),drums=panned(0,.12);

 function piano(time:number,note:number,duration:number,level:number,destination:AudioNode){
  const envelope=context.createGain();envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(level,time+.012);envelope.gain.exponentialRampToValueAtTime(Math.max(.0001,level*.38),time+.2);envelope.gain.exponentialRampToValueAtTime(.0001,time+duration);envelope.gain.linearRampToValueAtTime(0,time+duration+.07);envelope.connect(destination);
  // A soft fundamental and decaying upper tine, with no sharp square-wave edge.
  for(const [ratio,weight,decay] of [[1,1,duration],[2,.2,Math.min(duration,.55)]]){
   const voice=context.createOscillator(),tine=context.createGain();voice.type='sine';voice.frequency.value=frequency(note)*ratio;tine.gain.setValueAtTime(weight,time);tine.gain.exponentialRampToValueAtTime(.0001,time+decay);voice.connect(tine).connect(envelope);voice.start(time);voice.stop(time+duration+.08);
  }
 }
 function softPad(time:number,notes:readonly number[],duration:number){
  const envelope=context.createGain(),filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=1250;filter.Q.value=.3;
  envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(.028,time+.65);envelope.gain.setValueAtTime(.028,time+duration-.6);envelope.gain.linearRampToValueAtTime(0,time+duration+.65);filter.connect(envelope).connect(pad);
  for(let i=0;i<notes.length;i++){const voice=context.createOscillator();voice.type='triangle';voice.frequency.value=frequency(notes[i]);voice.detune.value=i%2?3:-3;voice.connect(filter);voice.start(time);voice.stop(time+duration+.7);}
 }
 function lowNote(time:number,note:number,duration:number){
  const voice=context.createOscillator(),envelope=context.createGain();voice.type='sine';voice.frequency.value=frequency(note);
  envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(.17,time+.018);envelope.gain.exponentialRampToValueAtTime(.055,time+duration*.75);envelope.gain.linearRampToValueAtTime(0,time+duration);voice.connect(envelope).connect(bass);voice.start(time);voice.stop(time+duration+.01);
 }
 function kick(time:number,level:number){
  const voice=context.createOscillator(),envelope=context.createGain();voice.frequency.setValueAtTime(105,time);voice.frequency.exponentialRampToValueAtTime(42,time+.12);envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(level,time+.004);envelope.gain.exponentialRampToValueAtTime(.0001,time+.23);envelope.gain.linearRampToValueAtTime(0,time+.25);voice.connect(envelope).connect(drums);voice.start(time);voice.stop(time+.26);
 }
 function brush(time:number,kind:'hat'|'snare',accent:number){
  const voice=context.createBufferSource(),filter=context.createBiquadFilter(),envelope=context.createGain();voice.buffer=noiseBuffer;
  filter.type=kind==='hat'?'highpass':'bandpass';filter.frequency.value=kind==='hat'?6800:1800;filter.Q.value=kind==='hat'?.4:.7;
  const length=kind==='hat'?.045:.13,level=(kind==='hat'?.024:.06)*accent;envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(level,time+.003);envelope.gain.exponentialRampToValueAtTime(.0001,time+length);envelope.gain.linearRampToValueAtTime(0,time+length+.015);voice.connect(filter).connect(envelope).connect(drums);voice.start(time,kind==='hat'?.31:.07);voice.stop(time+length+.02);
 }

 // D minor 9 → B-flat major 9 → F major 9 → C add 9; the second
 // phrase resolves through G minor 9 and suspended A7 back to D minor.
 const harmony=[
  {bass:38,notes:[53,57,60,64]},{bass:34,notes:[53,57,60,62]},
  {bass:29,notes:[52,57,60,67]},{bass:36,notes:[52,55,60,62]},
  {bass:38,notes:[53,57,60,64]},{bass:34,notes:[53,57,60,62]},
  {bass:31,notes:[53,57,58,62]},{bass:33,notes:[55,57,62,64]},
 ];
 // Four related melodic phrases: a rising third, a descending answer, a
 // higher variation, then a quiet held E that leads into the opening D.
 const tune:ReadonlyArray<readonly [number,number,number,number]>=[
  [1,69,.75,.072],[2,72,.5,.065],[2.75,74,1.6,.08],[5,72,.75,.065],[6,69,1.45,.07],
  [9,65,.75,.065],[10,69,.5,.072],[11,67,1.65,.07],[13.5,64,.75,.06],[14.5,62,1.25,.07],
  [17,69,.75,.072],[18,72,.5,.068],[18.75,76,1.7,.08],[21.5,74,.75,.067],[22.5,72,1.25,.066],
  [25,67,.75,.067],[26,69,.5,.065],[27,67,1.4,.063],[29.5,64,1.8,.068],
  [33,69,.75,.075],[34,72,.5,.068],[34.75,74,1.6,.082],[37,77,.75,.074],[38,76,1.4,.073],
  [41,74,.75,.072],[42,72,.5,.067],[43,69,1.65,.07],[45.5,67,.75,.063],[46.5,65,1.25,.065],
  [49,70,.75,.072],[50,69,.5,.067],[50.75,67,1.7,.07],[53.5,65,.75,.062],[54.5,62,1.25,.063],
  [57,64,.75,.065],[58,67,.5,.065],[59,69,1.25,.07],[61.5,64,2,.06],
 ];
 for(let cycle=0;cycle<2;cycle++){
  const offset=cycle*duration;
  if(track==='promenade'){
   schedulePromenade(offset,{
    keys:(t,n,d,v)=>piano(t,n,d,v,keys),
    mallet:(t,n,d,v)=>{
     piano(t,n,d+.09,v,melody);
     // A short high partial gives the wooden attack its bell-like colour.
     piano(t,n+24,.21,v*.17,melody);
    },
    bass:lowNote,kick,brush,
   });
   continue;
  }
  harmony.forEach((chord,index)=>{
   const start=offset+index*8*BEAT;softPad(start,chord.notes,8*BEAT);
   for(const beat of [0,3.5,5.5])chord.notes.forEach((note,i)=>piano(start+beat*BEAT+i*.009,note,1.75*BEAT,(beat===0?.046:.034)*(i===chord.notes.length-1?.85:1),keys));
   for(const [beat,note,length] of [[0,chord.bass,1.5],[2.5,chord.bass+12,.7],[4,chord.bass,1.5],[6.5,chord.bass+7,.8]])lowNote(start+beat*BEAT,note,length*BEAT);
  });
  for(const [beat,note,length,level]of tune)piano(offset+beat*BEAT,note,length*BEAT,level,melody);
  for(let bar=0;bar<16;bar++){
   const start=offset+bar*4*BEAT;kick(start,.14);kick(start+2.5*BEAT,.1);brush(start+BEAT,'snare',.8);brush(start+3*BEAT,'snare',.95);
   for(let eighth=0;eighth<8;eighth++)brush(start+(eighth*.5+(eighth%2?.045:0))*BEAT,'hat',eighth%2?.65:.9);
  }
 }
 const rendered=await context.startRendering(),loop=context.createBuffer(2,LOOP_FRAMES,SAMPLE_RATE);
 let peak=0;
 for(let ch=0;ch<2;ch++){const data=loop.getChannelData(ch);data.set(rendered.getChannelData(ch).subarray(LOOP_FRAMES,LOOP_FRAMES*2));for(let i=0;i<data.length;i++)peak=Math.max(peak,Math.abs(data[i]));}
 // Leave headroom for traffic and effects. A 2 ms edge taper guards against
 // browser compressor rounding at the seam without fading the musical phrase.
 const level=peak>0?Math.min(1.6,.78/peak):1,seam=Math.round(SAMPLE_RATE*.002);
 for(let ch=0;ch<2;ch++){const data=loop.getChannelData(ch);for(let i=0;i<data.length;i++){const edge=Math.min(1,i/seam,(data.length-1-i)/seam);data[i]*=level*Math.sin(edge*Math.PI/2);}}
 return loop;
}
