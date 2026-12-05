const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three');
class Events{constructor(){this.events=new Map();}addEventListener(k,fn){const list=this.events.get(k)||new Set();list.add(fn);this.events.set(k,list);}removeEventListener(k,fn){this.events.get(k)?.delete(fn);}count(){return [...this.events.values()].reduce((n,v)=>n+v.size,0);}}
global.window=new Events();global.document=new Events();document.hidden=false;document.activeElement=null;document.pointerLockElement=null;
const {createVehicleDriving,VEHICLE_NAMES}=require('../app/vehicle-driving.ts'),{vehicleBodyHeight,vehicleRoofHeight}=require('../app/vehicle-roof.ts');
function session(kind='teslaroadster',surface=()=>0,clear=()=>true){const canvas=new Events(),keys=new Set(),camera=new T.PerspectiveCamera(60,1,.1,1000),v={id:99,kind,position:new T.Vector3(),yaw:0,pitch:0,speed:0,length:4.70,width:2.13,s:0},drive=createVehicleDriving(camera,canvas,keys,surface,clear);drive.enter(v);return{drive,v,keys,camera,canvas,tick(seconds,fps=60){for(let n=0;n<Math.round(seconds*fps);n++)drive.update(1/fps);},dispose(){drive.dispose();assert.equal(canvas.count(),0);}};}
const roadster=session(),sedan=session('sedan'),sport=session('mclaren');
assert.equal(roadster.drive.info().name,VEHICLE_NAMES.teslaroadster);assert.equal(roadster.drive.info().gear,'N');
for(const s of[roadster,sedan,sport]){s.keys.add('w');s.tick(5);}
assert(roadster.v.speed>sedan.v.speed*1.2,'new electric sports car must not silently use ordinary sedan acceleration');
assert(Math.abs(roadster.v.speed-sport.v.speed)<1e-8,'Roadster retains the existing controllable sports-car acceleration');
assert(roadster.v.position.z>0&&Math.abs(roadster.v.position.x)<1e-8,'normalized +Z model matches forward driving');assert.equal(roadster.drive.info().gear,'D');
roadster.tick(20);assert(roadster.v.speed<=50.001,'existing street-driving speed cap remains bounded');
roadster.keys.clear();roadster.keys.add(' ');roadster.tick(6);assert.equal(roadster.v.speed,0);assert.equal(roadster.drive.info().gear,'N');
roadster.keys.clear();roadster.keys.add('s');roadster.tick(3);assert(roadster.v.speed<0);assert.equal(roadster.drive.info().gear,'R');
for(const s of[roadster,sedan,sport])s.dispose();
const turn=session();turn.keys.add('w');turn.keys.add('a');turn.tick(3);assert(turn.v.yaw>0&&turn.v.position.x>0,'front-wheel steering changes both heading and travel');assert(turn.camera.position.toArray().every(Number.isFinite));turn.dispose();
const blocked=session('teslaroadster',()=>0,(_v,_x,_y,z)=>z<3);blocked.keys.add('w');blocked.tick(3);assert(blocked.v.position.z<3,'summoned model uses the same swept collision path');assert(blocked.v.damage>0,'impact retains collision damage');blocked.dispose();
const slope=session('teslaroadster',(_x,z)=>z*.08);slope.keys.add('w');slope.tick(4);assert(Math.abs(slope.v.pitch+Math.atan(.08))<.002,'low body follows continuous road grade');assert(Math.abs(slope.v.position.y-slope.v.position.z*.08)<1e-8);slope.dispose();
const identity=new T.Matrix4(),roof={id:99,kind:'teslaroadster',matrix:identity};assert.equal(vehicleBodyHeight('teslaroadster'),1.153);assert(Math.abs(vehicleRoofHeight(roof,0,0,2)-1.153)<1e-8);assert.equal(vehicleRoofHeight(roof,.95,0,2),undefined,'walking beside the wide body must not snap onto its roof');assert.equal(vehicleRoofHeight(roof,0,0,.8),undefined,'headroom probe below roof does not climb through it');
roof.matrix.compose(new T.Vector3(2,4,8),new T.Quaternion().setFromEuler(new T.Euler(-.08,.4,0,'YXZ')),new T.Vector3(1,1,1));const roofPoint=new T.Vector3(0,1.153,0).applyMatrix4(roof.matrix);assert(Math.abs(vehicleRoofHeight(roof,roofPoint.x,roofPoint.z,roofPoint.y+.02)-roofPoint.y)<1e-8,'roof contact follows car pitch and yaw');
assert.equal(window.count()+document.count(),0,'all controller/audio listeners are released');

// Exercise the actual audio graph across the speed where combustion cars shift.
class Param{constructor(){this.value=0;}cancelScheduledValues(){}setValueAtTime(v){this.value=v;}setTargetAtTime(v){this.value=v;}linearRampToValueAtTime(v){this.value=v;}}
class AudioNode{constructor(type){this.type=type;this.outputs=[];for(const key of['gain','frequency','Q','threshold','knee','ratio'])this[key]=new Param();}connect(node){this.outputs.push(node);return node;}disconnect(){this.outputs=[];}start(){}stop(){}}
let context;
class Audio{constructor(){context=this;this.currentTime=5;this.sampleRate=10;this.state='running';this.destination=new AudioNode('destination');this.nodes=[];}node(type){const n=new AudioNode(type);this.nodes.push(n);return n;}createGain(){return this.node('gain');}createOscillator(){return this.node('oscillator');}createDynamicsCompressor(){return this.node('compressor');}createBiquadFilter(){return this.node('filter');}createWaveShaper(){return this.node('shaper');}createBufferSource(){return this.node('buffer');}createBuffer(_c,n){return{getChannelData:()=>new Float32Array(n)};}resume(){return Promise.resolve();}close(){this.state='closed';return Promise.resolve();}}
window.AudioContext=Audio;const {createEngineAudio}=require('../app/engine-audio.ts'),audio=createEngineAudio();audio.start();audio.update(8.4,true,'teslaroadster',1/60);const osc=context.nodes.filter(n=>n.type==='sine'||n.type==='triangle');assert.equal(osc.length,8);const frequency=osc[5].frequency.value;
audio.update(8.6,true,'teslaroadster',1/60);assert(osc[5].frequency.value>frequency&&osc[5].frequency.value<frequency*1.03,'electric pitch rises smoothly through the old gearbox threshold');
assert(osc.slice(0,5).every(n=>n.outputs[0].gain.value===0),'combustion/exhaust harmonics remain silent');assert(osc[5].outputs[0].gain.value>0,'electric motor channel is audible while moving');assert.equal(audio.info().profile,'teslaroadster');
const skidGain=osc[7].outputs[0].outputs[0];assert.equal(skidGain.gain.value,0,'ordinary rolling does not squeal');
audio.update(18,false,'teslaroadster',1/60,.8);assert.equal(audio.info().driftLevel,.8);assert(skidGain.gain.value>.04,'slipping tyres have a separate audible source');
assert(skidGain.outputs[0].outputs[0].type==='compressor','drift shares motion envelope and settings output, independent of EV motor volume');
audio.update(18,false,'teslaroadster',1/60,0);assert.equal(skidGain.gain.value,0,'airborne/straight travel silences squeal');
audio.update(2,false,'teslaroadster',1/60,1);assert.equal(audio.info().driftLevel,0,'low speed handbrake has no tyre squeal');
for(const kind of['scooter','bus','helicopter','yacht']){audio.update(18,false,kind,1/60,1);assert.equal(audio.info().driftLevel,0);}
audio.update(18,false,'sedan',1/60,.8);assert(skidGain.gain.value>0,'ordinary cars also have controlled drift audio');audio.pause();assert.equal(skidGain.gain.value,0);assert.equal(audio.info().driftLevel,0);
audio.update(18,false,'teslaroadster',1/60,.8);document.hidden=true;audio.update(18,false,'teslaroadster',1/60,.8);assert.equal(skidGain.gain.value,0,'background tab stays silent');document.hidden=false;
audio.update(0,false,'teslaroadster',1/60,0,.8);assert.equal(audio.info().jetLevel,.8,'stationary jump still emits thrust whoosh');audio.pause();assert.equal(audio.info().jetLevel,0);audio.update(0,false,'sedan',1/60,0,1);assert.equal(audio.info().jetLevel,0,'other vehicles never get jet sound');audio.stop();audio.dispose();assert.equal(window.count()+document.count(),0);
console.log(JSON.stringify({status:'passed',scenarios:['sports acceleration','existing vehicle baseline','forward axis','speed cap','D/N/R','steering','swept collision','road grade','roof bounds','pitched roof','electric audio','no combustion','smooth pitch','cleanup']}));
