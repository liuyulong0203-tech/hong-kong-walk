const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {createIndexedCrossings}=require('../app/indexed-crossings.ts');
const original=(data,x,y,z)=>data.junctions.some(j=>j.arms.some(a=>{if(a.crossing===false)return false;const dx=x-a.point[0],dz=z-a.point[2];return Math.abs(y-a.point[1])<1.2&&Math.abs(dx*a.out[0]+dz*a.out[1])<2.4&&Math.abs(dx*a.out[1]-dz*a.out[0])<a.width/2+1.5;}));
let seed=22931;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const arm=(point,out,width,crossing)=>({point,out,width,crossing,name:'test',type:'secondary'});
const synthetic={junctions:[{id:0,center:[0,0,0],signal:false,arms:[
  arm([32,0,32],[1,0],8),arm([-32,12,-32],[Math.SQRT1_2,Math.SQRT1_2],20),
  arm([100,0,100],[.3,2],14),arm([0,0,0],[1,0],300),arm([200,0,200],[1,0],8,false),
  arm([300,0,300],[1,0],-4),arm([400,0,400],[NaN,0],8)
]}]};
const index=createIndexedCrossings(synthetic);
const verify=(data,check,points)=>{for(const p of points)assert.equal(check(...p),original(data,...p),'different crossing result at '+JSON.stringify(p));};
const points=Array.from({length:20000},()=>[(random()-.5)*1000,(random()-.5)*30,(random()-.5)*1000]);
for(const a of synthetic.junctions[0].arms)for(const dy of [0,1.2,-1.2,1.199999,-1.199999])for(const along of [-2.400001,-2.4,-2.399999,0,2.399999,2.4,2.400001])for(const cross of [-a.width/2-1.500001,-a.width/2-1.5,0,a.width/2+1.5,a.width/2+1.500001]){
  const [u,v]=a.out,n=u*u+v*v;points.push([a.point[0]+(along*u+cross*v)/n,a.point[1]+dy,a.point[2]+(along*v-cross*u)/n]);
}
verify(synthetic,index,points);
const fallbackData={junctions:[{id:1,center:[0,0,0],signal:false,arms:[arm([0,10,0],[0,0],8),arm([100,0,100],[1e-8,0],8),arm([100,20,100],[1,0],Infinity)]}]};
const fallback=createIndexedCrossings(fallbackData);verify(fallbackData,fallback,[[1e9,10,1e9],[0,12,0],[0,11.19999,0],[1e7,0,1e7],[100,20,1e8],[100,20,0],...points.slice(0,2000)]);assert.equal(fallback.stats().globalArms,3);

const city=JSON.parse(fs.readFileSync(root+'/public/city/junctions.json','utf8')),cityIndex=createIndexedCrossings(city),cityPoints=[];
for(const j of city.junctions)for(const a of j.arms){cityPoints.push(a.point);for(let i=0;i<10;i++)cityPoints.push([a.point[0]+(random()-.5)*(a.width+15),a.point[1]+(random()-.5)*5,a.point[2]+(random()-.5)*(a.width+15)]);}
for(let i=0;i<10000;i++)cityPoints.push([(random()-.5)*8000,random()*60,(random()-.5)*8000]);
const t0=performance.now();const expected=cityPoints.map(p=>original(city,...p));const oldMs=performance.now()-t0;
const t1=performance.now();const actual=cityPoints.map(p=>cityIndex(...p));const indexedMs=performance.now()-t1;assert.deepEqual(actual,expected);
const stats=cityIndex.stats();assert(stats.globalArms===0,'real city uses only bounded local grid cells');assert(stats.candidateChecks/stats.queries<30,'local queries do not scan the city catalogue');
console.log(JSON.stringify({status:'passed',syntheticQueries:points.length,junctions:city.junctions.length,cityQueries:cityPoints.length,...stats,oldMs:+oldMs.toFixed(2),indexedMs:+indexedMs.toFixed(2),speedup:+(oldMs/indexedMs).toFixed(1)}));
