const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {createFlyoverClearance}=require('../app/flyover-clearance.ts');
const bridge=(kind,x,y,z)=>({kind,width:6,p:[[x,y,z],[x+10,y+2,z]],source:{},length:10});
const mask=createFlyoverClearance([bridge('flyover',0,5,0),bridge('footbridge',0,5,18)]);
assert(mask.overlaps(0,5,0,0,1),'ramp begins at its first portal');
assert(mask.overlaps(5,0,0,0,7),'a tall tree below the deck would enter the carriageway');
assert(!mask.overlaps(5,0,0,.1,1),'low street railings fit under a high span');
assert(!mask.overlaps(5,6,18,0,1),'walkways have their own pedestrian deck and rails');
const area=p=>{let a=0;for(let i=0;i<p.length;i+=9)a+=Math.abs((p[i+3]-p[i])*(p[i+8]-p[i+2])-(p[i+5]-p[i+2])*(p[i+6]-p[i]))/2;return a;};
const crossing=new Float32Array([0,5,-5,10,7,-5,0,5,5,0,5,5,10,7,-5,10,7,5]);
assert(Math.abs(area(mask.cut(crossing))-40)<.001,'only two 2m strips remain outside the 6m ramp');
const lower=crossing.map((v,i)=>i%3===1?0:v);assert.equal(mask.cut(lower),lower,'ground crossing below the elevated span survives');
const street={trees:[[5,0,0,0,1],[5,0,15,0,1]],grates:[[5,0,0,0,1],[5,0,15,0,1]]};mask.clearTrees(street);
assert.deepEqual(street.trees.map(p=>p[2]),[15]);assert.deepEqual(street.grates.map(p=>p[2]),[15]);
const read=f=>JSON.parse(fs.readFileSync(path.join(root,'public/city',f),'utf8'));
const data=read('central-detail.json'),env=read('environment.json'),activity=read('activity-paths.json'),streets=read('streetscape.json');
require('../app/boc-lippo-flyover.ts').configureBocLippoFlyover(data,env,activity);
const cityMask=createFlyoverClearance(data.bridges),before=streets.trees.length;cityMask.clearTrees(streets);
assert(before>streets.trees.length);
for(const [x,z] of [[587.091,595.719],[583.751,610.454]]){
 const at=p=>p[0]===x&&p[2]===z;
 assert(read('streetscape.json').trees.some(at),'the photographed twin-ramp entrance has a source tree here');
 assert(!streets.trees.some(at)&&!streets.grates.some(at),'clear both the tree and its pit at the entrance');
}
let removedArea=0,remainingArea=0;const reclaimed=[];
for(const layer of read('road-surfaces.json').layers.filter(l=>l.name==='sidewalk'||l.name==='curb')){
 const bytes=fs.readFileSync(path.join(root,'public/city',layer.file)),v=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4),cut=cityMask.cut(v,layer.name==='sidewalk'?reclaimed:undefined);
 const old=area(v),now=area(cut);assert(now<=old+1);remainingArea+=now;removedArea+=old-now;
}
const {createRenderedRoadSurface}=require('../app/road-surface.ts');
const apron=createRenderedRoadSurface([{name:'asphalt',p:reclaimed}]);
for(const [x,z]of [[594.57,602.74],[590.74,599.56],[589.79,599.44]])assert(Math.abs(apron.height(x,z,4.8)-4.8)<.05,'old paving in the approach becomes drivable asphalt');
assert(removedArea>1&&remainingArea>removedArea);
console.log({treesCleared:before-streets.trees.length,overlappingPavementArea:Math.round(removedArea),remainingPavementArea:Math.round(remainingArea)});
