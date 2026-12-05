const fs=require('fs'),path=require('path'),assert=require('assert');
const project=path.resolve(__dirname,'..');
const ts=require(project+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const {planRegion,parkBoundary,gardenBoundary,pavementBoundary}=require(project+'/app/chater-site-plan.ts');
function old(r,u,v,margin){let inside=false,min=Infinity;for(let i=0,j=r.length-1;i<r.length;j=i++){const a=r[j],b=r[i],dx=b[0]-a[0],dv=b[1]-a[1],t=Math.max(0,Math.min(1,((u-a[0])*dx+(v-a[1])*dv)/(dx*dx+dv*dv)));min=Math.min(min,Math.hypot(u-a[0]-dx*t,v-a[1]-dv*t));if((a[1]>v)!==(b[1]>v)&&u<(b[0]-a[0])*(v-a[1])/(b[1]-a[1])+a[0])inside=!inside;}return(inside?min:-min)>=-margin;}
let seed=819,cases=0;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
for(const ring of [parkBoundary,gardenBoundary,pavementBoundary]){const region=planRegion(ring);for(let i=0;i<12000;i++){const u=random()*400-220,v=random()*240-100;for(const margin of [0,.01,.3,2,-.2,-1]){assert.equal(region.contains(u,v,margin),old(ring,u,v,margin));cases++;}}for(const [u,v]of ring)for(const margin of [0,.2,-.2]){assert.equal(region.contains(u,v,margin),old(ring,u,v,margin));cases++;}}
const {createCityRoaming}=require(project+'/app/city-roaming.ts');let checks=0,clear=true;const roaming=createCityRoaming([{p:[[0,0,0],[0,0,50],[50,0,50],[50,0,0],[0,0,0]],width:12}],[],{junctions:[]},()=>{checks++;return clear;},()=>true);
const plan=()=>roaming.plan([2,0,20],0,2,4,()=>.4);assert(plan());const first=checks;assert(plan());assert.equal(checks,first);clear=false;roaming.invalidate();assert.equal(plan(),undefined);assert(checks>first);
const {safeTravel}=require(project+'/app/walk-collision.ts');let rejected=0;
for(let i=0;i<5000;i++){const h=2+random()*20,b={x:0,y:0,z:0,yaw:random()*6.28,width:1+random()*2,length:1+random()*11,height:4},p={x:(random()-.5)*100,y:0,z:(random()-.5)*100,radius:.45},radius=8+random()*20;
 if(Math.hypot(p.x,p.z)<h+Math.hypot(b.width,b.length)/2+.7)continue;
 const at=d=>({...b,x:radius*(1-Math.cos(d/radius)),z:radius*Math.sin(d/radius),yaw:b.yaw+d/radius});assert.equal(safeTravel(h,at,p,.2),h);rejected++;
}
console.log(JSON.stringify({boundaryComparisons:cases,routeCache:{initialChecks:first,invalidationPassed:true},curvedSweepRejects:rejected}));

const {createDrivingQuality}=require(project+'/app/driving-quality.ts');
const quality=createDrivingQuality(2);
quality.update(16,true);
for(let i=0;i<48;i++)quality.update(150,true);
assert(quality.ratio<=.7,'sustained low FPS must reduce scale promptly during walking as well as driving');
for(let i=0;i<4000;i++)quality.update(16,true);
assert(quality.ratio>.7&&quality.ratio<=1,'quality recovers gradually without exceeding the interactive pixel budget');
const lowDpi=createDrivingQuality(.5);for(let i=0;i<100;i++)lowDpi.update(100,true);assert.equal(lowDpi.ratio,.5);
console.log(JSON.stringify({interactiveQualityRegression:'passed',walkingAndDriving:true}));