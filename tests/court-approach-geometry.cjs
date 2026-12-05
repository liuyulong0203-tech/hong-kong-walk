const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{PhotoGeometry}=require('../app/photo-geometry.ts'),{buildCourtApproach,courtApproachHeight}=require('../app/chater-court-approach.ts'),{terrainHeight}=require('../app/city-model.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),ground=(x,z)=>terrainHeight(environment,x,z),C=Math.cos(.278),S=Math.sin(.278),world=(u,v)=>[206+u*C-v*S,535+u*S+v*C];
const geometry=new PhotoGeometry(),paving=new T.MeshStandardMaterial({name:'test_court_paving'}),stone=new T.MeshStandardMaterial({name:'test_court_stone'});
buildCourtApproach(geometry,ground,paving,stone);const court=geometry.finish('Court_approach_test');court.updateMatrixWorld(true);
const surfaces=[];court.traverse(o=>{if(o.isMesh&&(o.material===paving||o.material===stone))surfaces.push(o);});
assert.equal(stone.side,T.FrontSide,'The fix must have outward faces, not hide reversed geometry with DoubleSide.');
const ray=new T.Raycaster(),cast=(p,d)=>{ray.set(new T.Vector3(...p),new T.Vector3(...d));return ray.intersectObjects(surfaces,false)[0];},base=ground(...world(-69.2,31.5))+.12,rise=(5.65-base)/7;

// The screenshot looks uphill. All seven risers must be visible from that side
// with ordinary front-face rendering; previously none of these rays hit.
for(let i=0;i<7;i++){
 const u=-69.2+i*.6,y=base+(i+.5)*rise,hit=cast([u-.25,y,31.5],[1,0,0]);
 assert(hit,`Missing uphill-facing view of riser ${i}`);
 assert(Math.abs(hit.point.x-u)<.00002,JSON.stringify({riser:i,expectedU:u,hit:hit.point.toArray()}));
 assert(hit.face.normal.x<-.99,`Riser ${i} faces away from the forecourt`);
}

// The blue wedge beside the raised planter was the uncapped side of the flight.
// Check both stair cheeks and the raised top landing from outside the footprint.
for(const u of [-68.9,-68.3,-67.7,-67.1,-66.5,-65.9,-65.3,-63.5])for(const side of [-1,1]){
 const v=side<0?26:37,top=courtApproachHeight(u,31.5,ground),y=(base+top)/2,hit=cast([u,y,v+side*.3],[0,0,-side]);
 assert(hit,JSON.stringify({missingSide:{u,side}}));
 assert(Math.abs(hit.point.z-v)<.00002,JSON.stringify({side,u,hit:hit.point.toArray()}));
 assert(hit.face.normal.z*side>.99,JSON.stringify({side,u,normal:hit.face.normal.toArray()}));
}

// The lower landing must join the changing survey grade. Keeping it completely
// horizontal previously left a visible 5–9 cm rectangular opening in the apron.
for(const v of [26.1,27,29.5,31.5,34,36.9]){
 const outside=courtApproachHeight(-73.42,v,ground),inside=courtApproachHeight(-73.38,v,ground);
 assert(Math.abs(outside-inside)<.002,JSON.stringify({lowerLandingSeam:{v,outside,inside}}));
}

// Compare rendered floors to the actual collision sampler across both landings
// and all seven treads using the real, non-flat site terrain.
let floorSamples=0,maxFloorError=0;
for(const u of [-73.3,-72.8,-71.4,-70.1,-69.3,-68.9,-68.3,-67.7,-67.1,-66.5,-65.9,-65.3,-64.8,-63.1,-61.6])for(const v of [26.1,27.3,29.1,31.5,34.4,36.9]){
 const expected=courtApproachHeight(u,v,ground),hit=cast([u,8,v],[0,-1,0]);assert(hit,JSON.stringify({missingFloor:{u,v}}));
 const error=Math.abs(hit.point.y-expected);maxFloorError=Math.max(maxFloorError,error);
 assert(error<.015,JSON.stringify({u,v,rendered:hit.point.y,collision:expected,error}));floorSamples++;
}
for(const u of [-72,-68.9,-65.3,-63.5]){const hit=cast([u,2,31.5],[0,1,0]);assert(hit,`Missing underside at ${u}`);assert(hit.face.normal.y<-.99);}
console.log(JSON.stringify({courtApproach:'passed',frontFacingRisers:7,closedSideSamples:16,lowerLandingSeams:6,floorSamples,maxFloorError,closedUndersides:4}));

// The actual plaza was lowered after this entrance was first modelled. Check
// the replacement edge against that surface, including its raised planted belt.
const {parkPlan}=require('../app/chater-site-plan.ts'),{plazaLowering}=require('../app/chater-pool-edge.ts'),{plazaBelt}=require('../app/chater-plaza-edge.ts'),{inCourtApproach}=require('../app/chater-court-approach.ts');
const localGround=(u,v)=>T.MathUtils.lerp(ground(...world(u,v))+.035,5.65,Math.min(1,Math.max(0,parkPlan.distance(u,v))/4))-plazaLowering(u,v);
const plazaGround=(u,v)=>localGround(u,v)+(plazaBelt.contains(u,v)?.13+.13*T.MathUtils.smoothstep(plazaBelt.distance(u,v),0,1.25):0);
const actualGeo=new PhotoGeometry();buildCourtApproach(actualGeo,ground,paving,stone,plazaGround);const actual=actualGeo.finish('Court_actual_plaza');actual.updateMatrixWorld(true);let joinSamples=0,wedgeSamples=0;
for(const v of [26.1,28,31.5,34,36.9]){const inside=courtApproachHeight(-61.501,v,ground,plazaGround),outside=plazaGround(-61.499,v);assert(Math.abs(inside-outside)<.002,JSON.stringify({upperLandingJoin:{v,inside,outside}}));joinSamples++;}
const diagonalA=[-61.5,37],diagonalB=[-68.3,44],du=diagonalB[0]-diagonalA[0],dv=diagonalB[1]-diagonalA[1],len=Math.hypot(du,dv),nu=-dv/len,nv=du/len;
for(let t=.06;t<.96;t+=.1){const u=T.MathUtils.lerp(diagonalA[0],diagonalB[0],t),v=T.MathUtils.lerp(diagonalA[1],diagonalB[1],t);if(!parkPlan.contains(u,v,.01))continue;const inside=courtApproachHeight(u+nu*.002,v+nv*.002,ground,plazaGround),outside=plazaGround(u-nu*.002,v-nv*.002);assert(inside!==undefined);assert(Math.abs(inside-outside)<.009,JSON.stringify({diagonalApronJoin:{u,v,inside,outside}}));joinSamples++;}
for(let u=-72.13;u< -61.5;u+=.73)for(let v=37.13;v<43.5;v+=.71){if(!inCourtApproach(u,v))continue;const expected=courtApproachHeight(u,v,ground,plazaGround);ray.set(new T.Vector3(u,8,v),new T.Vector3(0,-1,0));const hit=ray.intersectObject(actual,true)[0];assert(hit,JSON.stringify({missingWedgePaving:{u,v}}));assert(Math.abs(hit.point.y-expected)<.025,JSON.stringify({apronFloor:{u,v,expected,visible:hit.point.y}}));wedgeSamples++;}
console.log(JSON.stringify({loweredPlazaAndApronJoins:joinSamples,blueWedgePavingSamples:wedgeSamples}));
