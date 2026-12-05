const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {removeCkc2EntranceSpur,ckc2SpurWorld,CKC2_REMOVED_SPUR}=require('../app/ckc2-spur-removal.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts'),{createCityNavigation}=require('../app/city-navigation.ts');
const read=f=>JSON.parse(fs.readFileSync(root+'/public/city/'+f)),floats=f=>{const b=fs.readFileSync(root+'/public/city/'+f);return new Float32Array(b.buffer,b.byteOffset,b.byteLength/4).slice();};
const environment=read('environment.json'),activity=read('activity-paths.json'),junctions=read('junctions.json'),layers=read('road-surfaces.json').layers.map(l=>({...l,p:floats(l.file)})),manifest=read('manifest.json');
const original=structuredClone(environment.roads[CKC2_REMOVED_SPUR.sourceRoadId]),otherRoads=JSON.stringify(environment.roads.filter((_,i)=>i!==CKC2_REMOVED_SPUR.sourceRoadId)),otherJunctions=JSON.stringify(junctions.junctions.filter(j=>j.id!==683)),mainArms=JSON.stringify(junctions.junctions.find(j=>j.id===683).arms.slice(0,2));
const oldRoad=createRenderedRoadSurface(layers),sample=(surface,u,v)=>surface.height(...ckc2SpurWorld(u,v),5.3),mainSamples=[];
for(let u=-20;u<=12;u+=1)for(let v=-10;v<=3;v+=1){const y=sample(oldRoad,u,v);if(y!==undefined)mainSamples.push({u,v,y});}
assert(sample(oldRoad,0,20)!==undefined,'Baseline contains the marked dead end');
// Support older activity saves as well as the current catalogue with no seed on this road.
activity.roads.push({p:structuredClone(original.p),name:'obsolete spur spawn',speed:5});activity.walks.push({p:structuredClone(original.p),name:'obsolete spur walk',speed:1});
const before=performance.now(),result=removeCkc2EntranceSpur(environment,activity,layers,junctions),elapsedMs=performance.now()-before;assert(result);
assert.equal(result.removedArms,1);assert.equal(result.removedActivityRoads,1);assert.equal(result.removedActivityWalks,1);
assert.equal(JSON.stringify(environment.roads),otherRoads,'Every unrelated road and navigation polyline stays identical');
assert.equal(JSON.stringify(junctions.junctions.filter(j=>j.id!==683)),otherJunctions);
assert.equal(JSON.stringify(junctions.junctions.find(j=>j.id===683).arms),mainArms,'Keep both main-road crossings and signals');
const surfaces=Object.fromEntries(['asphalt','sidewalk','curb','markings'].map(name=>[name,createRenderedRoadSurface(layers,25,[name])]));
let removedSamples=0;
for(let v=10;v<=24;v+=.7)for(const u of[-4,-3.5,-2.2,0,2.2,3.5,4])for(const [name,surface]of Object.entries(surfaces)){assert.equal(sample(surface,u,v),undefined,`No old ${name} survives at ${u},${v}`);removedSamples++;}
for(const {u,v,y}of mainSamples)assert(Math.abs(sample(surfaces.asphalt,u,v)-y)<1e-5,'Keep all main-road carriageway samples');
let joins=0;
for(let i=2;i<result.edge.length-2;i++){
 const a=result.edge[i-1],b=result.edge[i+1],p=result.edge[i],dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length;
 assert(surfaces.asphalt.height(p[0]-nx*.1,p[1]-nz*.1,5.3)!==undefined,'Road reaches the new kerb');
 assert.equal(surfaces.asphalt.height(p[0]+nx*.5,p[1]+nz*.5,5.3),undefined,'Paving does not cover surviving asphalt');
 assert(surfaces.curb.height(p[0]+nx*.12,p[1]+nz*.12,5.36)!==undefined,'Continuous main-road kerb');
 assert(surfaces.sidewalk.height(p[0]+nx*.9,p[1]+nz*.9,5.25)!==undefined,'Continuous main-road sidewalk');joins++;
}
const terrain=createRenderedRoadSurface([{name:'terrain',p:floats('terrain-surface.bin')}],25,['terrain']);assert(sample(terrain,0,20)!==undefined,'Exposed original ground fills the removed parcel');
const navigation=createCityNavigation(environment,manifest);navigation.select('hutchison',310,5.27,520);const route=navigation.state().path;assert(route.length>0);assert(!route.some(p=>Math.hypot(p[0]-340.74,p[2]-504.36)<5),'Navigation must stop on the real main road instead of entering the deleted spur');
const counts=layers.map(l=>l.p.length),after=JSON.stringify({environment,activity,junctions});assert.equal(removeCkc2EntranceSpur(environment,activity,layers,junctions),undefined);assert.deepEqual(layers.map(l=>l.p.length),counts);assert.equal(JSON.stringify({environment,activity,junctions}),after,'Repeated init is idempotent');
if(process.argv.includes('--plot')){const parts=layers.map(l=>{const p=[];for(let i=0;i<l.p.length;i+=9){if(Math.max(l.p[i],l.p[i+3],l.p[i+6])<300||Math.min(l.p[i],l.p[i+3],l.p[i+6])>370||Math.max(l.p[i+2],l.p[i+5],l.p[i+8])<485||Math.min(l.p[i+2],l.p[i+5],l.p[i+8])>555)continue;for(let j=0;j<9;j++)p.push(l.p[i+j]);}return {name:l.name,p};});fs.writeFileSync(root+'/../../work/short-spur-after.json',JSON.stringify(parts));}
console.log(JSON.stringify({ckc2SpurRemoval:'passed',elapsedMs,removedSamples,preservedMainSamples:mainSamples.length,joins,removedArms:result.removedArms,navigationEnd:route.at(-1)}));
