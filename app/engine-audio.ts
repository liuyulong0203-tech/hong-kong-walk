import {createSettingsAudioBus} from './settings-runtime';
/** Separate exhaust and commuter-engine voices; all audio is synthesized locally. */
export const ENGINE_VOICES:Record<string,{sport:boolean;cylinders:number;idle:number;range:number;load:number;level:number;cutoff:number;tone:number;harmonics:number[]}>= {
 scooter:{sport:false,cylinders:2,idle:1200,range:2800,load:0,level:.18,cutoff:2600,tone:1,harmonics:[0,0,0,0,0,.62,.18]},
 taxi:{sport:false,cylinders:4,idle:680,range:1550,load:300,level:.026,cutoff:310,tone:.91,harmonics:[0,0,0,0,0,.20,.018]},
 sedan:{sport:false,cylinders:4,idle:730,range:1800,load:340,level:.030,cutoff:360,tone:1,harmonics:[0,0,0,0,0,.18,.025]},
 suv:{sport:false,cylinders:6,idle:680,range:1650,load:300,level:.033,cutoff:330,tone:.87,harmonics:[0,0,0,0,0,.21,.028]},
 bus:{sport:false,cylinders:6,idle:550,range:1100,load:220,level:.040,cutoff:260,tone:.78,harmonics:[0,0,0,0,0,.24,.045]},
 mclaren:{sport:true,cylinders:8,idle:820,range:3600,load:550,level:.090,cutoff:800,tone:1.04,harmonics:[.17,.32,.19,.10,.045,0,0]},
 harbourgt:{sport:true,cylinders:8,idle:760,range:3000,load:480,level:.082,cutoff:660,tone:.92,harmonics:[.26,.34,.15,.065,.025,0,0]},
 silverwedge:{sport:true,cylinders:8,idle:780,range:3300,load:500,level:.078,cutoff:720,tone:.96,harmonics:[.23,.34,.18,.08,.03,0,0]},
 teslaroadster:{sport:false,cylinders:0,idle:0,range:0,load:0,level:.052,cutoff:1800,tone:1,harmonics:[0,0,0,0,0,.36,.08]},
 ferrari:{sport:true,cylinders:8,idle:900,range:3900,load:650,level:.095,cutoff:960,tone:1.1,harmonics:[.12,.30,.24,.14,.07,0,0]},
 porsche:{sport:true,cylinders:6,idle:780,range:3200,load:530,level:.085,cutoff:740,tone:1,harmonics:[.24,.33,.20,.10,.035,0,0]},
 lamborghini:{sport:true,cylinders:10,idle:850,range:3800,load:620,level:.092,cutoff:920,tone:.98,harmonics:[.18,.31,.23,.13,.055,0,0]},
 yacht:{sport:false,cylinders:8,idle:600,range:1800,load:360,level:.045,cutoff:300,tone:.8,harmonics:[0,0,0,0,0,.24,.045]},
};
export function createEngineAudio(){
 let output:ReturnType<typeof createSettingsAudioBus>|undefined;
 let context:AudioContext|null=null,master:GainNode|null=null,motionGain:GainNode|null=null,exhaust:GainNode|null=null,commuter:GainNode|null=null,filter:BiquadFilterNode|null=null,noiseGain:GainNode|null=null,tireGain:GainNode|null=null,tireFilter:BiquadFilterNode|null=null;
 let driftGain:GainNode|null=null,driftFilter:BiquadFilterNode|null=null,driftTone:OscillatorNode|null=null,driftToneGain:GainNode|null=null,driftLevel=0;
 let jetGain:GainNode|null=null,jetFilter:BiquadFilterNode|null=null,jetLevel=0;
 let motionFrom=0,motionTo=0,motionAt=0,motionDuration=0;
 let oscillators:OscillatorNode[]=[],voices:GainNode[]=[],quietFilter:BiquadFilterNode|null=null,noise:AudioBufferSourceNode|null=null,enabled=true,active=false,rpm=850,lastGear=1,shiftUntil=0,disposed=false,profile='';
 function init(){
  if(context||disposed||typeof window==='undefined')return;
  const Audio=window.AudioContext||(window as unknown as {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;if(!Audio)return;
  context=new Audio();master=context.createGain();master.gain.value=0;
  const limiter=context.createDynamicsCompressor();limiter.threshold.value=-12;limiter.knee.value=18;limiter.ratio.value=4;motionGain=context.createGain();motionGain.gain.value=0;master.connect(motionGain);motionGain.connect(limiter);output=createSettingsAudioBus(context);limiter.connect(output.input);
  exhaust=context.createGain();exhaust.gain.value=0;commuter=context.createGain();commuter.gain.value=0;
  filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=900;filter.Q.value=.65;
  const body=context.createBiquadFilter();body.type='peaking';body.frequency.value=180;body.Q.value=.65;body.gain.value=5;
  const cut=context.createBiquadFilter();cut.type='highpass';cut.frequency.value=32;
  const saturation=context.createWaveShaper(),curve=new Float32Array(2048);for(let i=0;i<curve.length;i++){const x=i/(curve.length-1)*2-1;curve[i]=Math.tanh(x*2.1)/Math.tanh(2.1);}saturation.curve=curve;saturation.oversample='2x';
  exhaust.connect(saturation).connect(body).connect(filter).connect(cut).connect(master);
  quietFilter=context.createBiquadFilter();quietFilter.type='lowpass';quietFilter.frequency.value=360;commuter.connect(quietFilter).connect(master);
  // Rich exhaust harmonics plus a half-order rumble, with no shared sport voice on taxis.
  for(let i=0;i<7;i++){const osc=context.createOscillator(),gain=context.createGain();osc.type=i===0?'triangle':'sine';gain.gain.value=0;voices.push(gain);osc.connect(gain);gain.connect(i<5?exhaust:commuter);osc.frequency.value=60;osc.start();oscillators.push(osc);}
  const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate),data=buffer.getChannelData(0);let previous=0;for(let i=0;i<data.length;i++){previous=(previous+(Math.random()*2-1)*.12)/1.12;data[i]=previous;}
  noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;noiseGain=context.createGain();noiseGain.gain.value=.02;noise.connect(noiseGain);noiseGain.connect(exhaust);
  tireGain=context.createGain();tireGain.gain.value=0;tireFilter=context.createBiquadFilter();tireFilter.type="bandpass";tireFilter.frequency.value=900;tireFilter.Q.value=.7;noise.connect(tireFilter).connect(tireGain).connect(master);
  // Skidding has its own filtered squeal, downstream of the engine volume so
  // electric cars retain audible tyres. The shared motion/settings bus still
  // controls pause, mute and user volume for both sources.
  driftGain=context.createGain();driftGain.gain.value=0;driftGain.connect(motionGain);
  driftFilter=context.createBiquadFilter();driftFilter.type='bandpass';driftFilter.frequency.value=1500;driftFilter.Q.value=1.9;
  noise.connect(driftFilter).connect(driftGain);
  driftTone=context.createOscillator();driftTone.type='triangle';driftTone.frequency.value=850;
  driftToneGain=context.createGain();driftToneGain.gain.value=.08;driftTone.connect(driftToneGain).connect(driftGain);driftTone.start();
  jetGain=context.createGain();jetGain.gain.value=0;jetGain.connect(motionGain);
  jetFilter=context.createBiquadFilter();jetFilter.type='lowpass';jetFilter.frequency.value=1500;jetFilter.Q.value=.5;noise.connect(jetFilter).connect(jetGain);noise.start();
 }
 function unlock(){if(!enabled||disposed)return;try{init();if(context?.state==='suspended')void context.resume().catch(()=>{});}catch{enabled=false;}}
 // Keep oscillators running and change only the output envelope to avoid clicks.
 function setMotion(audible:boolean,duration:number){
  const target=audible?1:0;if(!context||!motionGain||target===motionTo)return;
  const now=context.currentTime,progress=motionDuration?Math.min(1,Math.max(0,(now-motionAt)/motionDuration)):1;
  motionFrom+=(motionTo-motionFrom)*progress;motionTo=target;motionAt=now;motionDuration=duration;
  motionGain.gain.cancelScheduledValues(now);motionGain.gain.setValueAtTime(motionFrom,now);motionGain.gain.linearRampToValueAtTime(target,now+duration);
 }
 function silence(){driftLevel=0;jetLevel=0;setMotion(false,.08);if(context){master?.gain.setTargetAtTime(0,context.currentTime,.045);driftGain?.gain.setTargetAtTime(0,context.currentTime,.045);jetGain?.gain.setTargetAtTime(0,context.currentTime,.035);}}
 const visibility=()=>{if(document.hidden)silence();};if(typeof document!=='undefined')document.addEventListener('visibilitychange',visibility);
 return {start(){silence();active=true;rpm=850;lastGear=1;shiftUntil=0;unlock();},unlock,stop(){active=false;silence();},pause:silence,
  toggle(){enabled=!enabled;if(enabled)unlock();else silence();return enabled;},
  update(speed:number,throttle:boolean,kind:string,dt:number,slipIntensity=0,jetThrust=0){if(!active||!enabled||!context||!master||!filter||!exhaust||!commuter||document.hidden){silence();return;}
   const voice=ENGINE_VOICES[kind]||ENGINE_VOICES.sedan,sport=voice.sport,v=Math.abs(speed),gear=Math.min(6,1+Math.floor(v/8.5)),now=context.currentTime;
   // Parked cars are silent, including throttle against an obstacle. Hysteresis
   // prevents tiny speed fluctuations from retriggering the 650 ms take-off fade.
   jetLevel=kind==='teslaroadster'&&Number.isFinite(jetThrust)?Math.min(1,Math.max(0,jetThrust)):0;
   jetGain?.gain.setTargetAtTime(.32*jetLevel,now,jetLevel?.012:.035);
   const road=kind!=='helicopter'&&kind!=='yacht',moving=jetLevel>0||!road||v>(motionTo?.03:.06);
   setMotion(moving,moving?(jetLevel>0?.025:road?.65:.045):.08);
   driftLevel=road&&kind!=='scooter'&&kind!=='bus'&&speed>4&&Number.isFinite(slipIntensity)?Math.min(1,Math.max(0,slipIntensity)):0;
   driftGain?.gain.setTargetAtTime(.075*driftLevel*Math.min(1,v/12),now,driftLevel?.04:.1);
   driftFilter?.frequency.setTargetAtTime(1350+driftLevel*500+v*8,now,.08);
   driftTone?.frequency.setTargetAtTime(850+v*9+Math.sin(now*23)*15*driftLevel,now,.06);
   if(profile!==kind){profile=kind;rpm=voice.idle;exhaust.gain.cancelScheduledValues(now);commuter.gain.cancelScheduledValues(now);exhaust.gain.setValueAtTime(sport||kind==='helicopter'?1:0,now);commuter.gain.setValueAtTime(sport||kind==='helicopter'?0:1,now);voices.forEach((gain,i)=>gain.gain.setTargetAtTime(kind==='helicopter'?[.25,.36,.25,.15,.09,0,0][i]:voice.harmonics[i],now,.04));quietFilter?.frequency.setTargetAtTime(voice.cutoff,now,.1);}
   tireGain?.gain.setTargetAtTime(kind==='scooter'?Math.min(.16,v*.012):kind==='teslaroadster'?Math.min(.08,v*.002):0,now,.12);
   if(kind==='teslaroadster'){
    // A quiet continuous electric whine, without combustion pulses or gear dips.
    const motorHz=85+Math.min(v,50)*14;rpm=motorHz*60;
    oscillators[5].frequency.setTargetAtTime(motorHz,now,.10);oscillators[6].frequency.setTargetAtTime(motorHz*2.01,now,.10);
    tireFilter?.frequency.setTargetAtTime(550+v*25,now,.12);
    master.gain.setTargetAtTime(voice.level*(.4+.6*Math.min(1,v/50))*(throttle?1:.78),now,.10);noiseGain?.gain.setTargetAtTime(0,now,.04);return;
   }
   if(kind==='scooter'){
    // Electric drive has no combustion idle or gear-change dips. Both motor
    // pitch and tyre hiss rise smoothly over the full 0–50 km/h range.
    const motorHz=140+Math.min(v,50/3.6)*28;rpm=motorHz*60;
    oscillators[5].frequency.setTargetAtTime(motorHz,now,.08);oscillators[6].frequency.setTargetAtTime(motorHz*2.01,now,.08);
    tireFilter?.frequency.setTargetAtTime(650+v*55,now,.12);
    master.gain.setTargetAtTime(voice.level*(.45+.55*Math.min(1,v/(50/3.6)))*(throttle?1:.76),now,.08);noiseGain?.gain.setTargetAtTime(0,now,.04);return;
   }
   if(kind==='helicopter'){rpm=380;oscillators.forEach((o,i)=>o.frequency.setTargetAtTime([24,48,96,144,280,420,560][i]*(.45+Math.min(1,v/12)*.55),now,.12));filter.frequency.setTargetAtTime(throttle?900:660,now,.12);noiseGain?.gain.setTargetAtTime(.05,now,.08);master.gain.setTargetAtTime((.038+Math.sin(now*24)*.007)*Math.min(1,v/12),now,.018);return;}
   if(gear!==lastGear){shiftUntil=now+.16;lastGear=gear;}
   const target=voice.idle+(v<.3?(throttle?voice.load:0):Math.min(1,(v-(gear-1)*8.5)/8.5)*voice.range+(sport?950:500))+(throttle?voice.load:0);
   rpm+=(target-rpm)*(1-Math.exp(-Math.min(dt,.1)*7));const firing=rpm/60*voice.cylinders/2*voice.tone;
   const ratios=[.5,1,2,3,4,1,2];oscillators.forEach((o,i)=>o.frequency.setTargetAtTime(firing*ratios[i]*(now<shiftUntil?.82:1),now,.055));
   filter.frequency.setTargetAtTime(voice.cutoff+rpm*(throttle?.22:.11),now,.09);noiseGain?.gain.setTargetAtTime(sport?(throttle?.04:.01):0,now,.08);
   // Gear changes cut load briefly; commuter cars remain much quieter at every speed.
   const level=voice.level*(throttle?1:.56);
   master.gain.setTargetAtTime(level*(now<shiftUntil?.48:1),now,.07);
  },info:()=>({enabled,available:!!context,running:context?.state==='running',rpm:Math.round(rpm),profile,driftLevel,jetLevel}),
  dispose(){disposed=true;active=false;if(typeof document!=='undefined')document.removeEventListener('visibilitychange',visibility);oscillators.forEach(o=>{o.stop();o.disconnect();});oscillators=[];driftTone?.stop();driftTone?.disconnect();driftToneGain?.disconnect();driftFilter?.disconnect();driftGain?.disconnect();jetGain?.disconnect();jetFilter?.disconnect();noise?.stop();noise?.disconnect();master?.disconnect();output?.dispose();output=undefined;void context?.close().catch(()=>{});context=null;}
 };
}
