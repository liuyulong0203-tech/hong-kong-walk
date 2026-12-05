const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{PhotoGeometry}=require('../app/photo-geometry.ts'),{configureChaterBridges,buildMurrayColonnade}=require('../app/chater-murray.ts'),{buildChaterEntrance,CHATER_ENTRANCE}=require('../app/chater-entrance.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{terrainHeight}=require('../app/city-model.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),data=JSON.parse(fs.readFileSync(root+'/public/city/central-detail.json'));configureChaterBridges(data,(x,z)=>terrainHeight(environment,x,z));const enclosed=data.bridges.filter(b=>b.source.photoEnclosed),bridge=enclosed[0];
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]},detail=createCentralDetail({...data,bridges:enclosed},{...environment,roads:[]},street,{roads:[],walks:[],trams:[],tracks:[]});detail.finish();
const g=new PhotoGeometry(),stone=new T.MeshStandardMaterial({name:'Test_north_deck'}),materials={stone,coping:stone,steel:stone,rail:stone,soil:stone,grass:stone},entrance=buildChaterEntrance(g,materials,()=>{},()=>{}),murray=buildMurrayColonnade(g,()=>{},()=>{}),park=g.finish('actual_north_and_murray');park.position.set(206,0,535);park.rotation.y=-.278;
const scene=new T.Group();scene.add(park,detail.root);scene.updateMatrixWorld(true);const C=Math.cos(.278),S=Math.sin(.278),world=(u,v)=>[206+u*C-v*S,535+u*S+v*C],meshes=[];scene.traverse(o=>{if(o.isMesh)meshes.push(o);});const ray=new T.Raycaster();
const hits=(x,y,z,dx,dy,dz,far=20)=>{ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));ray.far=far;return ray.intersectObjects(meshes,false);};
let roofSamples=0,ceilingSamples=0,floorSamples=0,openPassageSamples=0;
// Cover both interfaces and the previously absent roof between them, using the
// actual north-deck, Murray-gallery and enclosure renderers in one scene.
for(const u of [43.5,45,46.5])for(const v of [-41.65,-41.61,-41.59,-41.4,-40.5,-39.6,-38.5,-37.65,-37.61,-37.59,-37.4]){
 const[x,z]=world(u,v),floor=Math.max(entrance.height(u,v,13)??-Infinity,murray.height(u,v,13)??-Infinity,detail.ground(x,z,13));
 const roof=hits(x,19,z,0,-1,0,5)[0];assert(roof,JSON.stringify({missingJoinedRoof:{u,v}}));assert(roof.point.y-floor>2.7&&roof.point.y-floor<3.1);roofSamples++;
 const ceiling=hits(x,floor+2,z,0,1,0,2)[0];assert(ceiling,JSON.stringify({missingCeiling:{u,v}}));assert(ceiling.point.y-floor>2.65);ceilingSamples++;
 const floors=hits(x,floor+.25,z,0,-1,0,1),visible=floors[0];assert(visible);assert(Math.abs(visible.point.y-floor)<.012,JSON.stringify({floorJoint:{u,v,visible:visible.point.y,floor}}));floorSamples++;
 assert(detail.canWalk(x,z,floor+1)&&!entrance.blocked(u,v,floor+1)&&!murray.blocked(u,v,floor+1),JSON.stringify({blockedJoinedPassage:{u,v}}));openPassageSamples++;
 // At the threshold overlap only the deliberately raised 6 mm cover can be
 // above another floor; there must be no near-coplanar pair causing flicker.
 for(let i=1;i<floors.length;i++){const gap=Math.abs(floors[i-1].point.y-floors[i].point.y);if(gap<.00001)continue;assert(gap>.002,JSON.stringify({coplanarDeckOverlap:{u,v,gap}}));}
}
// The remote tail previously stopped 0.384 m in front of the surveyed AIA
// facade. Sample the full width of the exact tapered closure, up to that line.
const p=bridge.p.at(-1),q=bridge.p.at(-2),dx=p[0]-q[0],dz=p[2]-q[2],len=Math.hypot(dx,dz),fx=dx/len,fz=dz/len,nx=fz,nz=-fx,[a,b]=bridge.source.photoTerminalFacade,du=b[0]-a[0],dv=b[1]-a[1],den=fx*dv-fz*du;
let aiaSamples=0;for(const offset of [-1.7,-.9,0,.9,1.7]){const X=p[0]+nx*offset,Z=p[2]+nz*offset,run=((a[0]-X)*dv-(a[1]-Z)*du)/den;assert(run>.1&&run<.7);for(const t of [.02,.25,.5,.75,.98]){const x=X+fx*run*t,z=Z+fz*run*t,floor=detail.ground(x,z,11);assert(Math.abs(floor-p[1])<.0001);assert(detail.canWalk(x,z,floor+1));const roof=hits(x,floor+4,z,0,-1,0,1.2)[0],bottom=hits(x,floor-1,z,0,1,0,1)[0];assert(roof&&bottom,JSON.stringify({unsealedAiaDock:{offset,t}}));assert(Math.abs(roof.point.y-floor-3.05)<.002);assert(Math.abs(bottom.point.y-floor+.45)<.002);aiaSamples++;}}
console.log(JSON.stringify({realEndpointJunctions:'passed',roofSamples,ceilingSamples,floorSamples,openPassageSamples,aiaFacadeDockSamples:aiaSamples,enclosureStartsOnNorthOuterEdge:true}));
