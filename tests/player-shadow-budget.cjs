const fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
(async()=>{
 const T=await import(pathToFileURL(root+'/node_modules/three/build/three.module.js').href),{GLTFLoader}=await import(pathToFileURL(root+'/node_modules/three/examples/jsm/loaders/GLTFLoader.js').href);
 require.extensions['.ts']=(m,f)=>{const old=m.require.bind(m);m.require=id=>id==='three'?T:old(id);m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);};
 const models=new Map(),sources=[];for(const name of ['heroine-tripo','leather-man']){
  const loader=new GLTFLoader();loader.register(parser=>{parser.loadTexture=async()=>new T.Texture();return {name:'HEADLESS_TEXTURES'};});const bytes=fs.readFileSync(root+'/public/characters/'+name+'.glb');const gltf=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  gltf.scene.traverse(o=>{if(o instanceof T.Mesh){o.castShadow=true;sources.push(o);}});models.set('/characters/'+name+'.glb',gltf);
 }
 const load=GLTFLoader.prototype.loadAsync,fetchOriginal=global.fetch,documentOriginal=global.document;let avatar;
 GLTFLoader.prototype.loadAsync=async url=>{assert(models.has(url));return models.get(url);};
 global.fetch=async url=>{assert.equal(url,'/characters/heroine-arm-weights.bin');const bytes=fs.readFileSync(root+'/public/characters/heroine-arm-weights.bin');return {ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)};};
 global.document={createElement:()=>({getContext:()=>({clearRect(){},fillText(){},fillRect(){}})})};
 const results=[];
 try{
  const {createPlayerHeroine}=require('../app/player-tripo.ts');avatar=createPlayerHeroine();
  const verify=label=>{let meshes=0,skins=0;avatar.root.traverse(o=>{if(!(o instanceof T.Mesh))return;meshes++;assert.equal(o.castShadow,false,label+': no character/equipment shadow-map draw');if(o instanceof T.SkinnedMesh){skins++;assert.equal(o.receiveShadow,true,'body continues receiving world lighting/shadows');}});assert(meshes>0);results.push({label,meshes,skins});};
  verify('female placeholder');await avatar.ready;assert(avatar.root.getObjectByName('Tripo_heroine_skinned'));verify('female loaded');
  avatar.setWeapon('pistol');avatar.setWaterAim(true);avatar.animate(1/60,2,false);verify('female armed');
  await avatar.setCharacter('leather-man');assert.equal(avatar.characterId,'leather-man');avatar.animate(1/60,8,false);verify('male running');
  for(const weapon of ['unarmed','watergun','bat','rc','camera','pistol']){avatar.setWeapon(weapon);avatar.animate(1/60,0,false);verify('male '+weapon);}
  await avatar.setCharacter('traveler');avatar.animate(1/60,1,false);verify('switch back to female');
  assert(sources.every(o=>o.castShadow),'source GLB and potential other actors are untouched');
  const {createToyModel}=require('../app/toy-models.ts'),toy=createToyModel('camera');let toyCaster=false;toy.root.traverse(o=>{if(o.isMesh&&o.castShadow)toyCaster=true;});assert(toyCaster,'standalone world toy retains its original shadow flag');
  // The procedural offline fallback also uses non-casting construction.
  assert(!/castShadow\s*=\s*true/.test(fs.readFileSync(root+'/app/player-heroine.ts','utf8')));
  console.log(JSON.stringify({status:'passed',results,sourceMeshesUnaffected:sources.length,worldToyUnchanged:true}));
 }finally{avatar?.dispose();GLTFLoader.prototype.loadAsync=load;global.fetch=fetchOriginal;if(documentOriginal)global.document=documentOriginal;else delete global.document;}
})().catch(error=>{console.error(error);process.exitCode=1;});
