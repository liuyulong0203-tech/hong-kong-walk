const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{configureBocLippoFlyover}=require('../app/boc-lippo-flyover.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{createCityRoaming}=require('../app/city-roaming.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),data=read('central-detail.json'),environment=read('environment.json'),activity=read('activity-paths.json');
const result=configureBocLippoFlyover(data,environment,activity);assert(result);
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail(data,environment,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();
const layers=read('road-surfaces.json').layers.filter(l=>l.name==='asphalt').map(l=>{const b=fs.readFileSync(root+'/public/city/'+l.file);return {...l,p:new Float32Array(b.buffer,b.byteOffset,b.byteLength/4)};}),road=require('../app/road-surface.ts').createRenderedRoadSurface(layers),contact=require('../app/vehicle-surface-contact.ts').vehicleSurfaceContact;
const surface=(x,z,y)=>{const r=road.height(x,z,y),b=detail.drivableHeight(x,z,y);if(b!==undefined&&(r===undefined||b>=r-.08))return b;if(r!==undefined&&Math.abs(r-y)<2)return r+.025;return null;};
const footprint=(x,z,y,yaw,width,length)=>contact(x,z,surface(x,z,y)??y,yaw,width+.5,length+.5,surface,(X,Z,H)=>detail.canWalk(X,Z,H+.8)&&detail.vehicleHeadroomClear(X,Z,H,2.2));
const network=createCityRoaming(environment.roads,[],{junctions:[]},footprint,()=>true);
function sample(points,dist,s){s=Math.max(0,Math.min(s,dist.at(-1)));let i=1;while(i<dist.length-1&&dist[i]<s)i++;const t=(s-dist[i-1])/(dist[i]-dist[i-1]);return points[i-1].map((v,k)=>v+t*(points[i][k]-v));}
let plans=0,poses=0,maxPitch=0,maxGrade=0,worst;
for(const points of[result.main.points,result.trunk.points])for(const direction of[-1,1])for(let seed=1;seed<=8;seed++){
 let rng=seed;const random=()=>((rng=Math.imul(1664525,rng)+1013904223>>>0)/4294967296);
 const i=points.findIndex(p=>Math.hypot(p[0]-400.64,p[2]-597.793)<16),a=points[i],b=points[i+direction],yaw=Math.atan2(b[0]-a[0],b[2]-a[2]);
 const journey=network.plan(a,yaw,2.08,4.7,random);assert(journey&&journey.length>12,JSON.stringify({direction,seed}));plans++;
 const p=journey.p,dist=[0];for(let j=1;j<p.length;j++)dist.push(dist.at(-1)+Math.hypot(...p[j].map((v,k)=>v-p[j-1][k])));
 for(let s=.3;s<dist.at(-1)-.3;s+=.1){const center=sample(p,dist,s);if(Math.hypot(center[0]-400.64,center[2]-597.793)>15)continue;const before=sample(p,dist,s-.2),after=sample(p,dist,s+.2),pitch=Math.abs(Math.atan2(after[1]-before[1],Math.hypot(after[0]-before[0],after[2]-before[2])));poses++;if(pitch>maxPitch){maxPitch=pitch;worst={seed,direction,center,before,after};}}
}
assert(maxPitch<.35,JSON.stringify({maxPitch,worst}));
// A precisely modeled route cannot be absorbed by a nearby ordinary street,
// whichever one is inserted first. Exact intended endpoint joins still work.
const precise={p:[[0,0,0],[0,0,10]],width:6,nodeSnapTolerance:.01},near={p:[[.3,0,0],[.3,0,10]],width:6},shared={p:[[0,0,0],[10,0,0]],width:6};
for(const lines of[[precise,near],[near,precise]])assert.equal(createCityRoaming(lines,[],{junctions:[]},()=>true,()=>true).stats().roadNodes,4);
assert.equal(createCityRoaming([precise,shared],[],{junctions:[]},()=>true,()=>true).stats().roadNodes,3);
assert.equal(createCityRoaming([{...precise,nodeSnapTolerance:undefined},near],[],{junctions:[]},()=>true,()=>true).stats().roadNodes,2);
console.log(JSON.stringify({bocLippoNpcMerge:'passed',plans,poses,maxPitchDegrees:maxPitch*180/Math.PI}));
