const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),root=path.resolve(__dirname,'..'),ts=require(root+'/node_modules/typescript');
(async()=>{
 const T=await import(pathToFileURL(root+'/node_modules/three/build/three.module.js').href);
 const {GLTFLoader}=await import(pathToFileURL(root+'/node_modules/three/examples/jsm/loaders/GLTFLoader.js').href);
 require.extensions['.ts']=(module,file)=>{const normal=module.require.bind(module);module.require=id=>id==='three'?T:normal(id);module._compile(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,file);};
 const originalLoad=GLTFLoader.prototype.loadAsync,originalFetch=global.fetch,originalDocument=Object.getOwnPropertyDescriptor(global,'document');
 const gltfs=new Map();for(const name of ['heroine-tripo','leather-man']){const loader=new GLTFLoader();loader.register(parser=>{parser.loadTexture=async()=>null;return{name:'HEADLESS_TEXTURES'};});const bytes=fs.readFileSync(root+'/public/characters/'+name+'.glb');gltfs.set('/characters/'+name+'.glb',await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''));}
 GLTFLoader.prototype.loadAsync=async url=>{assert(gltfs.has(url));return gltfs.get(url);};
 global.fetch=async url=>{assert.equal(url,'/characters/heroine-arm-weights.bin');const bytes=fs.readFileSync(root+'/public'+url);return{ok:true,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)};};
 Object.defineProperty(global,'document',{configurable:true,value:{createElement:()=>({getContext:()=>({clearRect(){},fillText(){},fillRect(){}})})}});
 const live=[],results=[],point=new T.Vector3(),inverse=new T.Matrix4();
 function sync(a){a.root.updateMatrixWorld(true);inverse.copy(a.root.matrixWorld).invert();a.root.traverse(o=>{if(o instanceof T.SkinnedMesh)o.skeleton.update();if(o instanceof T.Bone)assert(o.matrixWorld.elements.every(Number.isFinite));});}
 function vertex(s){s.mesh.getVertexPosition(s.index,point);return point.applyMatrix4(s.mesh.matrixWorld).applyMatrix4(inverse);}
 function average(samples){const p=new T.Vector3();samples.forEach(s=>p.add(vertex(s)));return p.multiplyScalar(1/samples.length);}
 function minimum(samples){return Math.min(...samples.map(s=>vertex(s).y));}
 function take(samples){const step=Math.max(1,Math.ceil(samples.length/64));return samples.filter((_,i)=>i%step===0);}
 try{
  for(const [name,make]of [['female',require('../app/player-female-tripo.ts').createPlayerHeroine],['male',require('../app/player-male.ts').createPlayerMale]]){
   const a=make(),control=make();live.push(a,control);await Promise.all([a.ready,control.ready]);assert(a.root.userData.loaded);
   a.setWeapon('unarmed');a.resetPose();a.animate(0,0,false);sync(a);
   const candidates={negativeHand:[],positiveHand:[],negativeFoot:[],positiveFoot:[]};
   a.root.traverse(mesh=>{if(!(mesh instanceof T.SkinnedMesh))return;const p=mesh.geometry.getAttribute('position'),wi=mesh.geometry.getAttribute('skinIndex'),ww=mesh.geometry.getAttribute('skinWeight');for(let index=0;index<p.count;index++){
    const s={mesh,index},v=vertex(s);if(v.y<.065)candidates[v.x<0?'negativeFoot':'positiveFoot'].push(s);
    if(v.y<.72||v.y>1.03||Math.abs(v.x)<.17)continue;
    let handWeight=0;for(let j=0;j<4;j++){const bi=wi.getComponent(index,j),weight=ww.getComponent(index,j),bn=mesh.skeleton.bones[bi].name;if(name==='female'?bn.startsWith('Elbow'):bn.includes('Hand'))handWeight+=weight;}
    if(handWeight>.8)candidates[v.x<0?'negativeHand':'positiveHand'].push(s);
   }});
   const samples=Object.fromEntries(Object.entries(candidates).map(([key,list])=>{assert(list.length>8,`${name} real ${key} mesh samples`);return[key,take(list)];}));
   // Nontrivial root pose verifies that all animation axes remain local to the character.
   a.root.position.set(31,4,-16);a.root.rotation.y=.73;
   const metrics=[];
   for(const strike of ['left','right','kick']){
    a.resetPose();control.resetPose();let maxJump=0,previous=null,contact,draw;
    for(let frame=0;frame<=120;frame++){
     const phase=frame/120;a.setMeleePose(strike,phase);a.animate(1/120,0,false);control.animate(1/120,0,false);sync(a);
     const record={left:average(samples.positiveHand).toArray(),right:average(samples.negativeHand).toArray(),kick:average(samples.negativeFoot).toArray(),support:minimum(samples.positiveFoot),floor:Math.min(minimum(samples.positiveFoot),minimum(samples.negativeFoot))};
     assert(Object.values(record).flat().every(Number.isFinite));assert(record.floor>-.04&&record.floor<.05,`${name} ${strike} support stays grounded at ${phase}: ${record.floor}`);
     if(previous)for(const key of ['left','right','kick'])maxJump=Math.max(maxJump,new T.Vector3(...record[key]).distanceTo(new T.Vector3(...previous[key])));
     if(frame===24)draw=record;if(frame===(strike==='kick'?60:54))contact=record;previous=record;
    }
    assert(maxJump<.12,`${name} ${strike} continuous mesh motion: ${maxJump}`);
    if(strike==='kick'){
     assert(contact.kick[2]>.55&&contact.kick[1]>.35,`${name} foot actually extends forwards and off ground: ${contact.kick}`);
     assert(Math.abs(contact.support)<.035,`${name} kick keeps the other foot planted`);
    }else{
     assert(contact[strike][2]>draw[strike][2]+.20,`${name} ${strike} hand extends at hit frame: ${JSON.stringify({draw:draw[strike],contact:contact[strike]})}`);
     assert(contact[strike][2]>contact[strike==='left'?'right':'left'][2]+.10,`${name} correct arm strikes while other guards`);
    }
    metrics.push({strike,maxJump,contact});
   }
   // Cancel in mid-swing and compare all real bones to an identical running
   // control, including approved male recovery-foot alignment.
   a.resetPose();control.resetPose();a.setMeleePose('left',.45);a.animate(0,0,false);a.setMeleePose(null,0);
   const qa=[],qb=[];a.root.traverse(o=>{if(o instanceof T.Bone)qa.push(o);});control.root.traverse(o=>{if(o instanceof T.Bone)qb.push(o);});
   let maxCancelError=0,cancelAt;for(let f=0;f<120;f++){a.animate(1/120,12,false);control.animate(1/120,12,false);for(let i=0;i<qa.length;i++){const error=Math.max(qa[i].position.distanceTo(qb[i].position),...qa[i].quaternion.toArray().map((v,k)=>Math.abs(v-qb[i].quaternion.toArray()[k])));if(error>maxCancelError){maxCancelError=error;cancelAt={f,bone:qa[i].name,a:qa[i].position.toArray(),b:qb[i].position.toArray(),qa:qa[i].quaternion.toArray(),qb:qb[i].quaternion.toArray()};}}}
   assert(maxCancelError<1e-6,`${name} attack cancellation cannot change running: ${maxCancelError} ${JSON.stringify(cancelAt)}`);
   results.push({name,samples:Object.fromEntries(Object.entries(samples).map(([k,v])=>[k,v.length])),maxCancelError,metrics});
  }
  console.log(JSON.stringify({status:'passed',realGLB:true,results}));
 }finally{live.forEach(a=>a.dispose());GLTFLoader.prototype.loadAsync=originalLoad;global.fetch=originalFetch;if(originalDocument)Object.defineProperty(global,'document',originalDocument);else delete global.document;}
})().catch(e=>{console.error(e);process.exitCode=1;});
