const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{configureChaterBridges}=require('../app/chater-murray.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{terrainHeight}=require('../app/city-model.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),data=JSON.parse(fs.readFileSync(root+'/public/city/central-detail.json'));
configureChaterBridges(data,(x,z)=>terrainHeight(environment,x,z));const enclosed=data.bridges.filter(b=>b.source.photoEnclosed);assert(enclosed.length,'The real bridge configuration must contain the Chater Road enclosure.');
// Build the actual renderer, but omit unrelated bridges, roads, pedestrians and
// buildings. The real survey still determines the configured bridge endpoints.
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]};
const detail=createCentralDetail({...data,bridges:enclosed},{...environment,roads:[]},street,{roads:[],walks:[],trams:[],tracks:[]});detail.finish();detail.root.updateMatrixWorld(true);
const meshes=new Map();detail.root.traverse(o=>{if(o.isMesh){const name=o.material.name;let list=meshes.get(name);if(!list){list=[];meshes.set(name,list);}list.push(o);}});
const glass=meshes.get('Chater_link_reflective_glass'),cladding=meshes.get('Chater_link_silver_cladding'),louvres=meshes.get('Chater_link_bronze_louvres');assert(glass?.length&&cladding?.length&&louvres?.length);
const ray=new T.Raycaster(),cast=(objects,x,y,z,dx,dy,dz,far)=>{ray.set(new T.Vector3(x,y,z),new T.Vector3(dx,dy,dz));ray.far=far;return ray.intersectObjects(objects,false)[0];};
let crossSections=0,junctionSections=0,glassRays=0,claddingRays=0,louvreRays=0,roofRays=0,maxRoofError=0;
const checkedTurns=new Set();
for(let bridgeIndex=0;bridgeIndex<enclosed.length;bridgeIndex++){
 const bridge=enclosed[bridgeIndex],half=bridge.width/2;
 function check(x,z,dx,dz,label,isJunction=false){
  const floor=detail.ground(x,z,20),length=Math.hypot(dx,dz),nx=dz/length,nz=-dx/length;
  assert(detail.canWalk(x,z,floor+1),JSON.stringify({blockedEnclosureCenter:label,x,z,floor}));
  for(const side of [-1,1]){
   // Separate material filters prevent a low rail or one mullion from hiding a
   // missing wall panel. This includes the formerly empty trimmed-node spans.
   for(const height of [.3,.93,1.52,2.62]){
    const hit=cast(glass,x,floor+height,z,nx*side,0,nz*side,half+.2);assert(hit,JSON.stringify({missingGlass:label,side,height,x,z}));
    assert(Math.abs(hit.distance-half)<.15,JSON.stringify({glassOutsideSharedEdge:label,side,distance:hit.distance,half}));glassRays++;
   }
   for(const height of [.05,2.88]){const hit=cast(cladding,x,floor+height,z,nx*side,0,nz*side,half+.2);assert(hit,JSON.stringify({missingCladding:label,side,height,x,z}));claddingRays++;}
   const louvre=cast(louvres,x,floor+1.35,z,nx*side,0,nz*side,half+.2);assert(louvre,JSON.stringify({missingLouvre:label,side,x,z}));louvreRays++;
  }
  // Three rays across the width catch roof strips missing at portal seams,
  // rather than merely checking the centre point or junction metadata.
  for(const offset of [-half+.08,0,half-.08]){
   const X=x+nx*offset,Z=z+nz*offset,deck=detail.ground(X,Z,20),hit=cast(cladding,X,deck+4,Z,0,-1,0,1.2);assert(hit,JSON.stringify({missingRoof:label,offset,X,Z,deck}));
   const error=Math.abs(hit.point.y-deck-3.05);maxRoofError=Math.max(maxRoofError,error);assert(error<.003,JSON.stringify({roofHeightMismatch:label,offset,deck,roof:hit.point.y,error}));roofRays++;
  }
  crossSections++;if(isJunction)junctionSections++;
 }
 for(let i=1;i<bridge.p.length;i++){
  const a=bridge.p[i-1],b=bridge.p[i],dx=b[0]-a[0],dz=b[2]-a[2],length=Math.hypot(dx,dz),n=Math.ceil(length/.2);
  for(let k=0;k<n;k++){const t=(k+.5)/n;check(a[0]+dx*t,a[2]+dz*t,dx,dz,`bridge ${bridgeIndex}, segment ${i}, sample ${k}`);}
 }
 // Explicit samples straddle each internal bend and both of its clipped
 // approaches. Their offsets stay within the old 0.75–3.36 m missing sections.
 for(let i=1;i<bridge.p.length-1;i++){
  const p=bridge.p[i];checkedTurns.add(`${bridgeIndex}/${i}`);
  for(const direction of [-1,1]){const q=bridge.p[i+direction],dx=q[0]-p[0],dz=q[2]-p[2],length=Math.hypot(dx,dz);for(const distance of [0,.04,.12,.3,.6])check(p[0]+dx/length*distance,p[2]+dz/length*distance,dx,dz,`bridge ${bridgeIndex}, turn ${i}, approach ${direction}, distance ${distance}`,true);}
 }
}
assert.equal(checkedTurns.size,enclosed.reduce((n,b)=>n+b.p.length-2,0));assert(junctionSections>=20);
console.log(JSON.stringify({enclosedLink:'passed',configuredBridges:enclosed.length,internalTurns:checkedTurns.size,crossSections,junctionSections,glassRays,claddingRays,louvreRays,roofRays,maxRoofError}));
detail.dispose();detail.root.traverse(o=>{if(o.isMesh)o.geometry.dispose();});
