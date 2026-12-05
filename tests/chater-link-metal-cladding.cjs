const fs=require('fs'),path=require('path'),assert=require('assert'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText,f);
const T=require('three'),{PhotoGeometry}=require('../app/photo-geometry.ts'),{configureChaterBridges,buildMurrayColonnade}=require('../app/chater-murray.ts'),{createCentralDetail}=require('../app/central-detail.ts'),{terrainHeight}=require('../app/city-model.ts');
const environment=JSON.parse(fs.readFileSync(root+'/public/city/environment.json')),data=JSON.parse(fs.readFileSync(root+'/public/city/central-detail.json'));configureChaterBridges(data,(x,z)=>terrainHeight(environment,x,z));
const street={trees:[],shrubs:[],stops:[],grates:[],poles:[],grassFiles:[],grassArea:0,streetTreeCount:0,crossings:[],crossingBases:[],beacons:[],wireSpans:[]},reflection=new T.Texture();
const detail=createCentralDetail({...data,bridges:data.bridges.filter(b=>b.source.photoEnclosed)},{...environment,roads:[]},street,{roads:[],walks:[],trams:[],tracks:[]},reflection);detail.finish();detail.root.updateMatrixWorld(true);
const meshes=[];detail.root.traverse(o=>{if(o.isMesh)meshes.push(o);});
const skins=meshes.filter(o=>o.material.name==='Chater_link_silver_cladding'),joints=meshes.filter(o=>o.material.name==='Chater_link_metal_panel_seam');assert(skins.length&&joints.length);
for(const o of skins){assert.equal(o.material.color.getHex(),0xbec9cb);assert.equal(o.material.metalness,.82);assert.equal(o.material.roughness,.23);assert.equal(o.material.envMap,reflection);assert.equal(o.material.envMapIntensity,1);}
const ray=new T.Raycaster(),seen=new Set();let jointsChecked=0,skinHits=0,addedTriangles=0;
for(const mesh of joints){const p=mesh.geometry.getAttribute('position');assert.equal(p.count%72,0);addedTriangles+=p.count/3;
 for(let start=0;start<p.count;start+=72){
  let centre;
  for(const offset of [0,36]){const box=new T.Box3();for(let i=start+offset;i<start+offset+36;i++)box.expandByPoint(new T.Vector3().fromBufferAttribute(p,i));const c=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3());assert(size.x<=.017&&size.z<=.017);assert(Math.abs(size.y-(offset===0?.656:.366))<.00002);
   if(!offset){centre=c;const key=[c.x,c.z].map(v=>Math.round(v*1000)).join('/');assert(!seen.has(key),'Duplicate coplanar seam');seen.add(key);}
   // Check real rendered silver still seals each dark joint from at least one
   // side, including all small junction and facade-end closure pieces.
   let sealed=false;for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){ray.set(new T.Vector3(c.x-dx*.12,c.y,c.z-dz*.12),new T.Vector3(dx,0,dz));ray.far=.24;if(ray.intersectObjects(skins,false).length){sealed=true;break;}}
   assert(sealed,JSON.stringify({unbackedPanelSeam:c.toArray()}));skinHits++;
  }jointsChecked++;
 }
}
assert(jointsChecked>=30&&jointsChecked<100);assert(addedTriangles<2000);
const g=new PhotoGeometry();buildMurrayColonnade(g,()=>{},()=>{});const park=g.finish('actual_murray');let junctionMaterial;
park.traverse(o=>{if(o.isMesh&&o.material.name==='Chater_stainless_link_north_junction_roof')junctionMaterial=o.material;});assert(junctionMaterial);assert.equal(junctionMaterial.color.getHex(),skins[0].material.color.getHex());assert.equal(junctionMaterial.metalness,skins[0].material.metalness);assert.equal(junctionMaterial.roughness,skins[0].material.roughness);assert(/Chater_(water|glass|stainless)/.test(junctionMaterial.name),'North closure must receive the real world reflection');
console.log(JSON.stringify({silverCladding:'passed',hendersonMaterialMatch:true,environmentReflection:true,jointsChecked,backingSkinRays:skinHits,addedTriangles}));
detail.dispose();reflection.dispose();
