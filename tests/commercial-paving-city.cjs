const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCentralDetail,pointInRing}=require('../app/central-detail.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{terrainHeight}=require('../app/city-model.ts'),{makeSurveyStreetEdgesFlush}=require('../app/queensway-ground-grade.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),floats=f=>{const b=fs.readFileSync(root+'/public/city/'+f);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4).slice();};
const environment=read('environment.json'),manifest=read('manifest.json'),rows=manifest.tiles.flatMap(t=>read(t.key+'.json')),layers=read('road-surfaces.json').layers.map(l=>({...l,p:floats(l.file)}));
makeSurveyStreetEdgesFlush(environment,layers);
const start=performance.now(),detail=createCentralDetail(read('central-detail.json'),environment,read('streetscape.json'),read('activity-paths.json'),new T.Texture(),{roadLayers:layers});
assert(detail.commercialPaving,'The real storefront generator must expose its paving');
detail.ingest(manifest.landmarks);detail.ingest(rows);detail.addBuildings(rows);const fronts=detail.stats().shopfronts,queued=detail.commercialPaving.stats();assert.equal(queued.frontages,fronts,'Exactly the successful shops supply frontage intervals');
const finishStart=performance.now();detail.finish();const finishMs=performance.now()-finishStart,paving=detail.commercialPaving,stats=paving.stats(),asphalt=createRenderedRoadSurface(layers);
assert(fronts>1000);assert(stats.acceptedFrontages>fronts*.75,JSON.stringify({fronts,stats}));assert(stats.triangles<200000,'Small tiles are textures, not individual tile geometry');assert(stats.chunks<250);assert.equal(stats.materials,1);
// Independent building index validates every rendered triangle, including land
// holes and roads that are wider than the centreline metadata at intersections.
const cells=new Map();for(const b of [...rows,...manifest.landmarks])for(const poly of b.r){const r=poly[0],xs=r.map(q=>q[0]),zs=r.map(q=>q[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);for(let x=Math.floor(minX/32);x<=Math.floor(maxX/32);x++)for(let z=Math.floor(minZ/32);z<=Math.floor(maxZ/32);z++){const key=x+'_'+z;let list=cells.get(key);if(!list)cells.set(key,list=[]);list.push({r,minX,maxX,minZ,maxZ});}}
let samples=0,maxDatumDifference=0;const p=paving.surfacePositions;
for(let i=0;i<p.length;i+=9){const x=(p[i]+p[i+3]+p[i+6])/3,z=(p[i+2]+p[i+5]+p[i+8])/3,y=(p[i+1]+p[i+4]+p[i+7])/3,g=terrainHeight(environment,x,z);
 assert.equal(asphalt.height(x,z,y),undefined,JSON.stringify({asphaltCover:{x,y,z},triangle:i/9}));assert(environment.land.some(q=>pointInRing(x,z,q[0])&&!q.slice(1).some(h=>pointInRing(x,z,h))),'Paving cannot cover harbour water');
 assert(!(cells.get(Math.floor(x/32)+'_'+Math.floor(z/32))||[]).some(q=>x>q.minX+1e-5&&x<q.maxX-1e-5&&z>q.minZ+1e-5&&z<q.maxZ-1e-5&&pointInRing(x,z,q.r)),JSON.stringify({buildingCover:{x,y,z},triangle:i/9}));
 assert(Math.abs(paving.height(x,z,y)-y)<.0005,'Rendered and collision triangles agree');maxDatumDifference=Math.max(maxDatumDifference,Math.abs(y-g-.178));samples++;
}
assert(maxDatumDifference<.8,'No unexpected tall slab or curb wedge');
console.log(JSON.stringify({commercialPavingCity:'passed',fronts,stats,samples,finishMs:Math.round(finishMs),totalMs:Math.round(performance.now()-start),maxDatumDifference}));detail.dispose();
