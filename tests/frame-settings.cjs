const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {createFrameLimiter}=require('../app/frame-limiter.ts');
const {renderQualitySettings,adaptiveFrameSample}=require('../app/render-quality-settings.ts');
const {createDrivingQuality}=require('../app/driving-quality.ts');
function simulate(refreshRate,target,seconds=20){
 const limiter=createFrameLimiter(target);let frames=0,simulationMs=0;
 for(let i=0;i<=Math.round(refreshRate*seconds);i++){const tick=limiter.advance(i*1000/refreshRate);if(tick){frames++;simulationMs+=tick.elapsedMs;}}
 return {limiter,frames,simulationMs};
}
let pacingCases=0;
for(const refreshRate of [30,59.94,60,75,90,120,144,165,240])for(const target of [30,60]){
 const {frames,simulationMs,limiter}=simulate(refreshRate,target);const expected=Math.min(refreshRate,target);
 assert(Math.abs((frames-1)/20-expected)<.15,`${refreshRate} Hz / ${target} target lost frames (${frames})`);
 assert(Math.abs(simulationMs-20000)<40,'paced simulation must cover the elapsed real time');
 assert(Math.abs(limiter.fps-expected)<2.1,'FPS reflects rendered cadence instead of requested cap');pacingCases++;
}
const stalled=createFrameLimiter(60);stalled.advance(0);assert(stalled.advance(1000));assert.equal(stalled.advance(1001),null,'a stall does not produce immediate catch-up frames');assert(stalled.advance(1017));
stalled.reset();assert.deepEqual(stalled.advance(600000),{elapsedMs:0},'tab visibility reset discards the background interval');assert.equal(stalled.fps,0,'stale FPS is cleared on visibility reset');
assert.equal(stalled.advance(NaN),null);assert.deepEqual(stalled.advance(500000),{elapsedMs:0},'clock reset never causes negative delta');
const switching=createFrameLimiter();switching.advance(0);switching.advance(17);switching.setFrameRate(30);assert.deepEqual(switching.advance(18),{elapsedMs:0});assert.equal(switching.advance(35),null);assert(switching.advance(52));switching.setFrameRate(60);assert.deepEqual(switching.advance(53),{elapsedMs:0});assert(switching.advance(70));
// Rendering intentionally at 30 FPS should not be interpreted as sustained overload.
for(const target of [30,60]){
 const quality=createDrivingQuality(2);for(let i=0;i<1200;i++)quality.update(adaptiveFrameSample(1000/target,target),true);
 assert.equal(quality.ratio,1,`${target} FPS cap incorrectly lowered automatic resolution`);
 for(let i=0;i<400;i++)quality.update(adaptiveFrameSample(1700/target,target),true);
 assert.equal(quality.ratio,.65,`${target} FPS mode must still react to actual missed frame budgets`);
}
for(const dpr of [.8,1,1.5,2,3]){
 const presets=['low','medium','high','ultra'].map(q=>renderQualitySettings(q,dpr));
 for(let i=0;i<presets.length;i++){
  assert(presets[i].pixelRatio<=dpr&&presets[i].pixelRatio<=1.6,'explicit presets stay inside the existing GPU budget');
  if(i)assert(presets[i].shadowSize>presets[i-1].shadowSize,'even a 1× display gets distinct shadow-quality presets');
 }
 assert.equal(presets[0].shadowSize,0);assert.equal(presets[3].shadowSize,2048);
}
assert.equal(renderQualitySettings('auto',2,.7).pixelRatio,.7);assert.equal(renderQualitySettings('medium',NaN).pixelRatio,1);
console.log(JSON.stringify({status:'passed',pacingCases,scenarios:['30/60 FPS across nine display rates','simulation elapsed time','measured FPS','stalls','visibility reset','runtime cap switch','auto-quality normalization','five quality presets']}));
