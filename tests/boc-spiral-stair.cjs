const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{bocSpiralStair}=require('../app/boc-spiral-stair.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{terrainHeight}=require('../app/city-model.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),floats=f=>{const b=fs.readFileSync(root+'/public/city/'+f);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4).slice();};
const data=read('central-detail.json'),environment=read('environment.json'),layers=read('road-surfaces.json').layers.map(l=>({...l,p:floats(l.file)})),ground=(x,z)=>terrainHeight(environment,x,z),s=bocSpiralStair(ground),paving=createRenderedRoadSurface(layers,25,['sidewalk']),asphalt=createRenderedRoadSurface(layers);
assert.deepEqual(s.top,[240.5,11.653,600.8]);assert(s.rise>.10&&s.rise<.18);assert(Math.abs((s.center(.00001)[2]-s.center(0)[2])/(s.center(.00001)[0]-s.center(0)[0])-.075)<.002,'Lower exit must face along the pavement');
let pavementSamples=0;
for(let x=s.bottom[0]-2;x<=s.bottom[0]+.001;x+=.2)for(const off of[-.8,0,.8]){const z=s.bottom[2]+(x-s.bottom[0])*.075+off,h=paving.height(x,z,s.bottom[1]);assert(h!==undefined,JSON.stringify({offPavement:x,z}));assert(Math.abs(h-s.bottom[1])<.065);assert(asphalt.height(x,z,s.bottom[1])===undefined);pavementSamples++;}
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]},detail=createCentralDetail(data,environment,street,{roads:[],walks:[],trams:[],tracks:[]},new T.Texture());detail.finish();detail.root.updateMatrixWorld(true);
const solids=[],stairs=[];detail.root.traverse(o=>{if(o.isMesh){solids.push(o);if(o.material.name==='Photo_spiral_dark_concrete')stairs.push(o);}});const ray=new T.Raycaster();let floors=0,headroom=0,guards=0,minTread=Infinity;
for(let i=0;i<s.steps;i++){
 const a=s.center(i/s.steps),b=s.center((i+1)/s.steps);minTread=Math.min(minTread,Math.hypot(b[0]-a[0],b[2]-a[2]));
 for(const off of[-.45,0,.45])for(const fraction of[.2,.5,.8]){const pa=s.point(i/s.steps,off),pb=s.point((i+1)/s.steps,off),p=pa.map((v,j)=>v+(pb[j]-v)*fraction),height=detail.ground(p[0],p[2],p[1]);assert(Math.abs(height-p[1])<.045,JSON.stringify({floor:i,p,height}));assert(detail.canWalk(p[0],p[2],height+.85),JSON.stringify({guard:i,p}));guards++;
  ray.set(new T.Vector3(p[0],height+.22,p[2]),new T.Vector3(0,-1,0));ray.far=.26;const hit=ray.intersectObjects(stairs,false)[0];assert(hit,JSON.stringify({noTread:i,p}));assert(hit.point.y>=height-.01&&hit.point.y-height<s.rise+.015);floors++;
  ray.set(new T.Vector3(p[0],hit.point.y+.20,p[2]),new T.Vector3(0,1,0));ray.far=1.9;const obstruction=ray.intersectObjects(solids,false)[0];assert(!obstruction,JSON.stringify({headroom:i,p,material:obstruction?.object.material.name,hit:obstruction?.point.toArray()}));headroom++;
 }
}
assert(minTread>.27);
for(let z=600.85;z<605.6;z+=.15){const h=detail.ground(s.top[0],z,s.top[1]);assert(Math.abs(h-s.top[1])<.02);assert(detail.canWalk(s.top[0],z,h+.85));}
for(const side of[-1,1]){const p=s.point(.5,s.halfWidth*side);assert(!detail.canWalk(p[0],p[2],p[1]+.85));assert(!detail.canWalk(s.top[0]+s.halfWidth*side,602,s.top[1]+.85));}
console.log(JSON.stringify({bocSpiralStair:'passed',bottom:s.bottom,top:s.top,turns:1,rise:s.rise,minTread,pavementSamples,floors,headroom,guards}));
