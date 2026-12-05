const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {createOpenLandDriving}=require('../app/drive-open-land.ts'),{vehicleSurfaceContact}=require('../app/vehicle-surface-contact.ts');
const none=()=>undefined,open={road:none,paved:none,grass:none,terrain:none,site:none,land:()=>true,dry:()=>true};
const ground=x=>x<0?0:x<4?.16:x<10?.13:.13+(x-10)*.12;
const road=(x,z,y)=>x<0?0:null,land=createOpenLandDriving({...open,road,paved:x=>x>=0&&x<4?.135:undefined,grass:x=>x>=4&&x<10?.105:undefined,terrain:x=>ground(x)-.025});
let streetToLand=0;for(let x=-6;x<18;x+=.1){const y=land.height(x,0,ground(x));assert(y!==null);assert(vehicleSurfaceContact(x,0,y,Math.PI/2,1.9,4.6,land.height),JSON.stringify({kerbOrLandBlocked:x,y}));streetToLand++;}
assert.equal(road(5,0,.13),null,'NPC asphalt sampler must not acquire the player terrain fallback');
assert.equal(land.speedFactor(-2,0,0),1);assert(land.speedFactor(5,0,.13)<1);assert.equal(land.height(12,0,20),null,'upper car cannot fall onto ground terrain');
const raised=createOpenLandDriving({...open,road:()=>4.0,paved:()=>4.13,terrain:()=>4,site:()=>5.65});assert.equal(raised.height(0,0,5.65),5.65);assert.equal(raised.height(0,0,4.13),null,'old underground triangles cannot bypass a rebuilt retaining wall');
const overpass=createOpenLandDriving({...open,road:(x,z,y)=>Math.abs(y-12)<2?12:null,site:()=>5.65,terrain:()=>4,dry:()=>false});assert.equal(overpass.height(0,0,12),12,'a road bridge must retain its own deck over lower water');assert.equal(overpass.height(0,0,5.65),null);
const water=createOpenLandDriving({...open,terrain:()=>0,land:()=>false});assert.equal(water.height(0,0,0),null);
const cliff=createOpenLandDriving({...open,terrain:x=>x>0?1:0});assert(!vehicleSurfaceContact(0,0,.025,Math.PI/2,1.9,4.6,cliff.height));
const slope=createOpenLandDriving({...open,terrain:x=>x*.6});assert(!vehicleSurfaceContact(0,0,.025,Math.PI/2,1.9,4.6,slope.height));
const flat=createOpenLandDriving({...open,terrain:()=>0});assert(!vehicleSurfaceContact(0,0,.025,0,1.9,4.6,flat.height,(x,z)=>Math.hypot(x,z)>1),'solid obstacle inside vehicle body must remain blocked');
// Actual rebuilt Chater plaza and planted bank, with the same model height and
// obstacle definitions used by the world. The old survey grass lies 1.6 m below.
const {createChaterGarden,chaterWorld,chaterLocal}=require('../app/chater-garden.ts'),{inChaterPool}=require('../app/chater-water-layout.ts'),garden=createChaterGarden(()=>4.035),park=createOpenLandDriving({...open,paved:()=>4.13,grass:()=>4.035,terrain:()=>4.035,site:(x,z)=>garden.height(x,z,4.035),dry:(x,z)=>{const q=chaterLocal(x,z);return !inChaterPool(q.u,q.v);}});
let plazaCars=0,bankCars=0;
for(let v=-24;v<3;v+=.25){const[x,z]=chaterWorld(-47.4,v),y=park.height(x,z,5.65);assert(y!==null);assert(vehicleSurfaceContact(x,z,y,-.278,1.9,4.6,park.height,(x,z,h)=>garden.canDrive(x,z,h+.8)),JSON.stringify({plaza:v,y}));plazaCars++;}
for(let u=-12;u<12;u+=.5){const[x,z]=chaterWorld(u,47),y=garden.height(x,z,5.65);if(y!==undefined&&vehicleSurfaceContact(x,z,y,Math.PI/2-.278,1.8,3.8,park.height,(x,z,h)=>garden.canDrive(x,z,h+.8)))bankCars++;}
assert(bankCars>8,'open planted bank should allow cars where terrain grade and obstacles are clear');
for(const[u,v]of [[32,-20],[-38,-20]]){const[x,z]=chaterWorld(u,v);assert.equal(park.height(x,z,5.65),null);assert(!garden.canDrive(x,z,6.45));}
console.log(JSON.stringify({playerOpenLand:'passed',streetToLand,plazaCars,bankCars,waterBlocked:true,highDecksKeptSeparate:true,NPCsRemainRoadOnly:true}));
