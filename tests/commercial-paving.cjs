const fs=require('fs'),path=require('path'),assert=require('assert/strict'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{createCommercialPaving}=require('../app/commercial-paving.ts'),{createRenderedRoadSurface}=require('../app/road-surface.ts');
const rect=(a,b,c,d)=>[[a,b],[c,b],[c,d],[a,d],[a,b]],flat=()=>2,slope=(x,z)=>2+.027*x+.015*z;
function building(id,r){return {id,r:[r],x:0,z:15,b:2,h:24,n:'',en:'',q:'official'};}
function env(land=[rect(-100,-100,100,100)]){return {n:2,step:200,heights:[2,2,2,2],land:[land],roads:[{t:'road',width:8,p:[[-60,2,0],[60,2,0]]}]};}
function surface(r,ground=flat){const p=[];for(let i=1;i<r.length-2;i++)for(const q of [r[0],r[i],r[i+1]])p.push(q[0],ground(...q)+.17,q[1]);return new Float32Array(p);}
function layers(ground=flat){return [{name:'asphalt',p:surface(rect(-60,-4,60,4),ground)},{name:'sidewalk',p:surface(rect(-60,4,60,6),ground)}];}
function build(options={}){const ground=options.ground||flat,e=options.environment||env(),l=options.layers||layers(ground),p=createCommercialPaving(e,{ground,roadLayers:l});p.ingest(options.buildings||[building(1,[rect(-10,12,10,22)])]);for(const f of options.fronts||[{buildingId:1,a:[-10,12],b:[0,12],outward:[0,-1]},{buildingId:1,a:[0,12],b:[10,12],outward:[0,-1]}])p.addFront(f);assert.equal(p.height(0,8,2),undefined);p.finish();p.finish();return {p,e,l,ground};}
let sampled=0;
function check({p,e,l,ground},extra=()=>{}){const asphalt=createRenderedRoadSurface(l),positions=p.surfacePositions;assert(positions.length>0);for(let i=0;i<positions.length;i+=9){const a=[positions[i],positions[i+2]],b=[positions[i+3],positions[i+5]],c=[positions[i+6],positions[i+8]],cross=(b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]);assert(cross>0,'Top faces point up');for(const [u,v]of [[.15,.15],[.7,.15],[.15,.7],[1/3,1/3]]){const x=a[0]+(b[0]-a[0])*u+(c[0]-a[0])*v,z=a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v;assert.equal(asphalt.height(x,z,ground(x,z)),undefined,'No triangle covers an asphalt junction/curve');assert(Math.abs(p.height(x,z,ground(x,z))-ground(x,z)-.178)<.00002,'Rendered geometry and sampler follow the same slope');extra(x,z);sampled++;}}
 const mats=new Set();p.root.traverse(o=>{if(o.isMesh){mats.add(o.material);assert.equal(o.castShadow,false);assert(o.userData.commercialPaving);}});assert.equal(mats.size,1);assert.equal(p.stats().tileMetres,.225);assert(p.stats().chunks<8,'Small cells share one mesh instead of one mesh per tile');}
const basic=build();check(basic);for(let x=-9.5;x<10;x+=.5)for(let z=6;z<12;z+=.5)assert(basic.p.height(x,z,2)!==undefined,'No grass remains between adjacent successful shop bays');assert.equal(basic.p.height(12,8,2),undefined,'Non-commercial grass stays intact');assert.equal(basic.p.height(0,4.5,2),undefined,'Existing roadside large-brick strip is distinct');
const graded=build({ground:slope});check(graded);
const crossroads=layers();crossroads.push({name:'asphalt',p:surface(rect(-1,3,1,12))});const junction=build({layers:crossroads});check(junction);assert.equal(junction.p.height(0,8,2),undefined);
const neighbour=build({buildings:[building(1,[rect(-10,12,10,22)]),building(2,[rect(2,8,4,14)])]});check(neighbour,(x,z)=>assert(!(x>2&&x<4&&z>8&&z<14),'Neighbouring building remains uncovered'));
const water=build({environment:env([rect(-100,-100,100,100),rect(-6,7,-4,9)])});check(water,(x,z)=>assert(!(x>-6&&x<-4&&z>7&&z<9),'Land hole remains water'));
const duplicated=build({fronts:[{buildingId:1,a:[-10,12],b:[10,12],outward:[0,-1]},{buildingId:1,a:[-10,12],b:[10,12],outward:[0,-1]}]});assert(Math.abs(duplicated.p.stats().areaM2-basic.p.stats().areaM2)<.05,'Overlapping commercial strips are united, not double drawn');check(duplicated);
// Curved carriageway plus its actual diagonal triangulation, deliberately
// wider than its centreline metadata: the mask must respect rendered asphalt.
const curveEnv=env();curveEnv.roads=[{t:'road',width:8,p:[[-40,2,-1],[0,2,0],[40,2,5]]}];const curveLayers=[{name:'asphalt',p:surface([[-40,-6],[0,-5],[40,0],[40,9],[0,4],[-40,3],[-40,-6]])},{name:'sidewalk',p:surface([[-40,3],[0,4],[40,9],[40,11],[0,6],[-40,5],[-40,3]])}];const curved=build({environment:curveEnv,layers:curveLayers});check(curved);
// An inner courtyard is intentionally not commercial street paving even when
// an accidental frontage is submitted there; outer building footprint excludes it.
const courtyard=build({buildings:[building(1,[rect(-10,12,10,25),rect(-4,15,4,21)])],fronts:[{buildingId:1,a:[-3,16],b:[3,16],outward:[0,-1]}]});assert.equal(courtyard.p.surfacePositions.length,0);
console.log(JSON.stringify({commercialPaving:'passed',sampled,basic:basic.p.stats(),curve:curved.p.stats(),sloped:graded.p.stats(),water:water.p.stats(),junction:junction.p.stats(),neighbour:neighbour.p.stats()}));
for(const q of [basic,graded,junction,neighbour,water,duplicated,curved,courtyard])q.p.dispose();
