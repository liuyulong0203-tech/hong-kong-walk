const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{buildHendersonAccess,hendersonAccessLayout,hendersonAccessPoint,hendersonAccessSurface,HENDERSON_ART_STAIR}=require('../app/henderson-access.ts');
const H={x:291.89,z:580.49,base:6.5,yaw:-1.851},silver=new T.MeshStandardMaterial({name:'Test_silver',side:T.DoubleSide}),frame=new T.MeshStandardMaterial({name:'Test_joint',side:T.DoubleSide}),stone=new T.MeshStandardMaterial({name:'Test_stone',side:T.DoubleSide}),glass=new T.MeshStandardMaterial({name:'Test_glass',side:T.DoubleSide});
const scene=buildHendersonAccess({silver,frame,stone,glass,liftGlass:glass,leaves:[silver],soil:stone});scene.position.set(H.x,H.base,H.z);scene.rotation.y=H.yaw;scene.updateMatrixWorld(true);
const strips=hendersonAccessLayout(),surface=hendersonAccessSurface(H),c=Math.cos(H.yaw),s=Math.sin(H.yaw),world=p=>{const q=hendersonAccessPoint(p);return new T.Vector3(H.x+q.x*c+q.z*s,H.base+q.y,H.z-q.x*s+q.z*c);};
const decks=[],solid=[],capsule=[],glassRails=[];let skinTriangles=0;scene.traverse(o=>{if(!o.isMesh)return;if(o.name==='Henderson_walkable_deck')decks.push(o);if(['Henderson_brushed_metal_wrap','Henderson_long_capsule_metal_cheeks','Henderson_continuous_handrail','Henderson_capsule_opening_soft_return','Henderson_metal_panel_seam'].includes(o.name))solid.push(o);if(o.name==='Henderson_long_capsule_metal_cheeks'){capsule.push(o);skinTriangles+=(o.geometry.index?o.geometry.index.count:o.geometry.getAttribute('position').count)/3;}if(o.name==='Henderson_glass_balustrade')glassRails.push(o);});
const ray=new T.Raycaster(),cast=(objects,a,b)=>{ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b);return ray.intersectObjects(objects,false)[0];};
let floorRays=0,walkSamples=0,portalSamples=0,maxError=0;
for(const strip of strips.slice(0,3))for(let i=1;i<strip.points.length-1;i++){
 const p=strip.points[i],a=strip.points[i-1],b=strip.points[i+1],d=b.clone().sub(a),len=Math.hypot(d.x,d.z);
 // The smoothed Y-junction has its own continuous outer boundary. The old
 // square-corner strip perimeter is no longer the physical rail location.
 const offset=Math.hypot(p.x-23,p.z-21.3)<6?.55:strip.width/2-.35;
 for(const off of[-offset,0,offset]){const q=p.clone().add(new T.Vector3(d.z/len*off,0,-d.x/len*off)),w=world(q),hit=cast(decks,w.clone().add(new T.Vector3(0,.3,0)),w.clone().add(new T.Vector3(0,-.3,0)));assert(hit,JSON.stringify({missingDeck:{i,off,q:q.toArray()}}));const h=surface.height(w.x,w.z,w.y+.3);assert(h!==undefined);const err=Math.abs(hit.point.y-h-.02);maxError=Math.max(maxError,err);assert(err<.025,JSON.stringify({floorMismatch:{i,off,err}}));assert(surface.canWalk(w.x,w.z,h+.85),JSON.stringify({blockedGallery:{i,off,q:q.toArray()}}));floorRays++;walkSamples++;}
}
// The large foyer portals are genuinely open above their floor. A collision
// exception without removing the old half-metre metal lip is insufficient.
for(const x of[-5.85,11.17]){for(const z of[12.6,12,11.4,10.8]){const w=world(new T.Vector3(x,5,z));assert(surface.canWalk(w.x,w.z,w.y+.85));portalSamples++;}for(const h of[.18,.85,1.65]){const from=world(new T.Vector3(x,5+h,12.5)),to=world(new T.Vector3(x,5+h,10.3));assert(!cast([...solid,...glassRails],from,to),JSON.stringify({solidFoyerPortal:{x,h}}));}}
// The deleted escalator's central exit now has a real edge and a collision rail.
const oldEscalatorX=(-1.2+2.5)/.94;
for(const x of[oldEscalatorX-1,oldEscalatorX,oldEscalatorX+1]){const w=world(new T.Vector3(x,5.85,10.5));assert.equal(surface.canWalk(w.x,w.z,w.y),false,'Former escalator exit must be guarded');assert(cast([...solid,...glassRails],world(new T.Vector3(x,5.85,12.5)),world(new T.Vector3(x,5.85,10.3))),'Former escalator exit is missing its visible rail');}
// Real silver surrounds, but does not fill, the long viewing opening.
for(const x of[-15,2]){const a=world(new T.Vector3(x,6.9,17)),b=world(new T.Vector3(x,6.9,14));assert(!cast(capsule,a,b),'Capsule opening must be empty');}
assert(cast(capsule,world(new T.Vector3(-6.94,6.6,17)),world(new T.Vector3(-6.94,6.6,14))),'Solid web closes the opening at a main-column bay');
assert(capsule.length>=3&&skinTriangles<15000);assert.equal(HENDERSON_ART_STAIR.steps,54);assert.equal(HENDERSON_ART_STAIR.sweepDegrees,540);assert.deepEqual(strips.at(-1).points.at(-1).toArray(),[22.25,5.08,29]);
const left=world(strips[0].points[0]),right=world(strips[1].points.at(-1));assert(left.distanceTo(new T.Vector3(338.2,11.316,589.546))<.002);assert(right.distanceTo(new T.Vector3(274.656,10.876,547.211))<.002);
console.log(JSON.stringify({hendersonGallery:'passed',floorRays,walkSamples,portalSamples,maxError,skinTriangles,leftEndpoint:left.toArray(),rightEndpoint:right.toArray(),spiralSteps:54}));
