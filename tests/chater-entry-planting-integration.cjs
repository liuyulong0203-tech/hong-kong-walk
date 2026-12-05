const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createChaterGarden,chaterWorld,chaterLocal,inChaterGarden,cutChaterGarden}=require('../app/chater-garden.ts'),{inEntryPlanting}=require('../app/chater-entry-planting.ts');
const {terrainHeight}=require('../app/city-model.ts'),{entranceGround,CHATER_ENTRANCE}=require('../app/chater-entrance.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),ground=(x,z)=>terrainHeight(environment,x,z),garden=createChaterGarden(ground);garden.root.updateMatrixWorld(true);
const bed=[],oldPaving=[],deck=[],ray=new T.Raycaster();let shrubs=0;
garden.root.traverse(o=>{
 if(!o.isMesh)return;const name=o.material?.name||'';
 if(name.startsWith('Chater_entry_planter_'))bed.push(o);
 if(['Chater_plaza_200x100_running_bond','Chater_plaza_belt_groundcover','Chater_site_boundary_granite'].includes(name))oldPaving.push(o);
 if(name==='Chater_warm_granite_paths')deck.push(o);
 if(o.isInstancedMesh&&o.name==='Chater_shrub_leaf_geometry_LOD_0'){const matrix=new T.Matrix4(),p=new T.Vector3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,matrix);p.setFromMatrixPosition(matrix);if(inEntryPlanting(p.x,p.z))shrubs++;}}
});
assert.equal(shrubs,103,'All new shrubs must reach the actual shared LOD collector');assert.equal(garden.root.userData.entryPlanting.shrubs,shrubs);
function hit(objects,u,v,y=10){const[x,z]=chaterWorld(u,v);ray.set(new T.Vector3(x,y,z),new T.Vector3(0,-1,0));return ray.intersectObjects(objects,false)[0];}
let groundChecks=0,maxHeightError=0;
for(let u=-77.7;u<-65.5;u+=.59)for(let v=-47.8;v<-39.7;v+=.59){
 if(!inEntryPlanting(u,v,-.08))continue;const[x,z]=chaterWorld(u,v),floor=hit(bed,u,v);assert(floor);assert(inChaterGarden(x,z),'The exterior portion must enter the world collision dispatch');
 const y=garden.height(x,z,4.5),error=Math.abs(y-floor.point.y);maxHeightError=Math.max(error,maxHeightError);assert(error<.00002,JSON.stringify({heightMismatch:{u,v,y,rendered:floor.point.y}}));
 assert(!garden.canWalk(x,z,y+.85),'Pedestrians cannot pass through the bank');assert(!garden.canWalk(x,z,ground(x,z)+.8),'Cars on the original grass cannot pass through the bank');
 assert(!hit(oldPaving,u,v),'Old paving or old bed edging must not remain under the replacement planting');groundChecks++;
}

// Collision padding is outside the cutout, but must still be routed to garden
// collision instead of falling back to generic city/grass collision.
for(const v of[-47.5,-45,-42]){const[x,z]=chaterWorld(-65.2,v);assert(inChaterGarden(x,z));assert(!garden.canWalk(x,z,4.8));}
let stairs=0,paths=0,decks=0;
for(const u of[-64.35,-60,-48,-31.5])for(let i=0;i<12;i++){
 const v=CHATER_ENTRANCE.toe+(i+.5)*(CHATER_ENTRANCE.landing-CHATER_ENTRANCE.toe)/12,[x,z]=chaterWorld(u,v),y=entranceGround(u,v);assert(Math.abs(garden.height(x,z,y)-y)<1e-8);assert(garden.canWalk(x,z,y+.85),JSON.stringify({blockedStair:{u,v}}));stairs++;
}
for(const u of[-80,-79.1])for(let v=-47.5;v<-33;v+=.51){const[x,z]=chaterWorld(u,v),y=garden.height(x,z,4)??ground(x,z);assert(garden.canWalk(x,z,y+.85),JSON.stringify({blockedCourtPath:{u,v,y}}));assert(!hit(bed,u,v));paths++;}
for(const u of[-73,-72,-71,-69.5,-68,-66])for(const v of[-40.35,-39.95]){
 const[x,z]=chaterWorld(u,v),y=garden.height(x,z,12.25),floor=hit(deck,u,v,13);if(!floor||Math.abs(floor.point.y-12.25)>.001)continue;
 assert.equal(y,12.25,'The north/perimeter deck stays above the new ground-height override');assert(garden.canWalk(x,z,13.1),'Ground shrubs and trees must not block the upper gallery');decks++;
}
assert(decks>=9);

// Use the actual surveyed grass, terrain and sidewalk source triangles. Limit
// their spatial extent before clipping, avoiding a full city rebuild in a test.
const streets=JSON.parse(fs.readFileSync(root+'/public/city/streetscape.json')),roads=JSON.parse(fs.readFileSync(root+'/public/city/road-surfaces.json'));
const files=[...streets.grassFiles,'terrain-surface.bin',...roads.layers.filter(l=>['sidewalk','curb'].includes(l.name)).map(l=>l.file)],layers=[];
let inputTriangles=0,outputTriangles=0;
for(const file of files){const b=fs.readFileSync(root+'/public/city/'+file),p=new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength)),near=[];
 for(let i=0;i<p.length;i+=9){const uv=[0,3,6].map(k=>chaterLocal(p[i+k],p[i+k+2]));if(Math.max(...uv.map(p=>p.u))< -80||Math.min(...uv.map(p=>p.u))> -63||Math.max(...uv.map(p=>p.v))< -50||Math.min(...uv.map(p=>p.v))> -38)continue;for(let j=0;j<9;j++)near.push(p[i+j]);}
 inputTriangles+=near.length/9;const clipped=cutChaterGarden(new Float32Array(near));outputTriangles+=clipped.length/9;layers.push({name:'survey',p:clipped});
}
const survey=createRenderedRoadSurface(layers,2,['survey']);let exteriorCutoutChecks=0;
for(let u=-77;u<-66;u+=.7)for(let v=-47.5;v<-43.6;v+=.7){const[x,z]=chaterWorld(u,v);assert.equal(survey.height(x,z,4),undefined,'Original grass/terrain/sidewalk must be removed outside the old garden outline');exteriorCutoutChecks++;}
console.log(JSON.stringify({entryPlantingIntegration:'passed',shrubs,groundChecks,maxHeightError,stairs,paths,decks,exteriorCutoutChecks,inputTriangles,outputTriangles}));
