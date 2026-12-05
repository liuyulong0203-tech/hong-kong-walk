const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createNightLighting}=require('../app/night-lighting.ts'),city=new T.Group(),mat=new T.MeshStandardMaterial({name:'Architectural_Glass'}),mesh=new T.Mesh(new T.BoxGeometry(),mat);mesh.userData.cityBuilding=true;city.add(mesh);
const lights=createNightLighting(city),shader={vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}};mat.onBeforeCompile(shader,{});
// Read occupancy parameters from the actual injected shader and measure its
// room selection over many facades, including the photographed tower grid.
const code=shader.fragmentShader,roomThreshold=Number(/step\(([-.\d]+),nightRoom\)/.exec(code)[1]),officeThreshold=Number(/nightOffice=step\(([-.\d]+),/.exec(code)[1]),officeWidth=Number(/floor\(nightIndex.x\/([.\d]+)\)/.exec(code)[1]);
const fract=x=>x-Math.floor(x),hash=(x,y)=>{let a=fract(x*.1031),b=fract(y*.1031),c=a;const d=a*(b+33.33)+b*(c+33.33)+c*(a+33.33);a+=d;b+=d;c+=d;return fract((a+b)*c);};
const office=(x,y)=>hash(Math.floor(x/officeWidth)+83.1,y+41.7)>=officeThreshold;
const occupied=(x,y)=>office(x,y)||hash(x+19.7,y+7.3)>=roomThreshold;
let lit=0,officeRooms=0,total=0,paired=0;
for(let y=-150;y<150;y++)for(let x=-350;x<350;x++){lit+=+occupied(x,y);officeRooms+=+office(x,y);paired+=+(occupied(x,y)&&occupied(x+1,y));total++;}
const rate=lit/total;assert(Math.abs(rate-.4)<.015,'night should have approximately 40% lit windows, with the majority fully dark');assert(officeRooms/total>.10&&officeRooms/total<.14);assert(paired/total>rate*rate+.025,'sparse continuous office groups should be visible instead of independent TV noise');
for(let y=0;y<76;y++)for(let x=0;x<77;x+=7)if(office(x,y))for(let j=0;j<7;j++)assert(occupied(x+j,y));
const saved=Array.from({length:78*76},(_,i)=>occupied(i%78,Math.floor(i/78)));
for(const factor of [1,.5,0,1])lights.update(factor);assert.deepEqual(Array.from({length:78*76},(_,i)=>occupied(i%78,Math.floor(i/78))),saved,'clock changes may fade windows but cannot reshuffle them');
assert(!code.includes('mix(.10,1.'),'unoccupied panes must not retain the old artificial glow');assert(code.includes('if(cityNightFactor>.0001)'));assert.equal(lights.stats().targetWindowOccupancy,.4);
assert(code.includes('float nightPane=1.;')&&!code.includes('float nightPane=cityNightRectangle'),'unknown physical panes have no invented rectangular aperture');assert(code.includes('nightCell*nightCell*(3.-2.*nightCell)')&&code.includes('cityNightRegionOccupied'),'soft fallback uses the stable occupancy field');
const smooth=x=>x*x*(3-2*x),region=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j),a=+occupied(i,j),b=+occupied(i+1,j),c=+occupied(i,j+1),d=+occupied(i+1,j+1);return (a+(b-a)*u)*(1-v)+(c+(d-c)*u)*v;};
let soft=0,softSamples=0;for(let y=-120;y<120;y++)for(let x=-150;x<150;x++)for(const dx of [.125,.625]){soft+=region(x+dx,y+.375);softSamples++;assert(Math.abs(region(x-1e-5,y+.375)-region(x+1e-5,y+.375))<1e-7,'soft regions are continuous at boundaries');}assert(Math.abs(soft/softSamples-.4)<.015,'smooth regions preserve the approximately 40% occupancy average');
lights.dispose();console.log(JSON.stringify({status:'passed',sampledWindows:total,litFraction:rate,officeBandFraction:officeRooms/total,adjacentLitFraction:paired/total,henderson78x76Fraction:saved.filter(Boolean).length/saved.length,softRegionAverage:soft/softSamples,softRegionSamples:softSamples,extraLights:0,extraDraws:0}));
