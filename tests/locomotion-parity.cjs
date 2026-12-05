const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict'), {pathToFileURL} = require('node:url');
const root = path.resolve(__dirname, '..'), ts = require(root + '/node_modules/typescript');
const baseline = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures/female-locomotion-legacy.json'), 'utf8'));

(async () => {
  const T = await import(pathToFileURL(root + '/node_modules/three/build/three.module.js').href);
  const {GLTFLoader} = await import(pathToFileURL(root + '/node_modules/three/examples/jsm/loaders/GLTFLoader.js').href);
  const originalTs = require.extensions['.ts'], originalLoad = GLTFLoader.prototype.loadAsync;
  const originalDocument = Object.getOwnPropertyDescriptor(global, 'document'), originalFetch = global.fetch;
  const live = new Set();
  require.extensions['.ts'] = (module, filename) => {
    const normalRequire = module.require.bind(module);
    module.require = id => id === 'three' ? T : normalRequire(id);
    module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, filename);
  };
  const loader = new GLTFLoader();
  // Decode actual supplied geometry, hierarchy and weights. No fake skeletons;
  // only image/GPU decoding is omitted because these checks concern motion.
  loader.register(parser => {parser.loadTexture = () => Promise.resolve(null);return {name:'HEADLESS_TEXTURES'};});
  const assets = new Map();
  for (const name of ['heroine-tripo.glb', 'leather-man.glb']) {
    const bytes = fs.readFileSync(root + '/public/characters/' + name);
    assets.set('/characters/' + name, await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ''));
  }
  const arm = fs.readFileSync(root + '/public/characters/heroine-arm-weights.bin');
  Object.defineProperty(global, 'document', {configurable:true,value:{createElement:()=>({getContext:()=>({clearRect(){},fillText(){},fillRect(){}})})}});
  global.fetch = async url => {assert.equal(url, '/characters/heroine-arm-weights.bin');return {ok:true,arrayBuffer:async()=>arm.buffer.slice(arm.byteOffset,arm.byteOffset+arm.byteLength)};};
  GLTFLoader.prototype.loadAsync = async url => {assert(assets.has(url), 'unexpected character asset');return assets.get(url);};
  function release(avatar) {avatar.dispose();live.delete(avatar);}
  async function create(factory) {const avatar=factory();live.add(avatar);await avatar.ready;assert.equal(avatar.root.userData.loaded,true);return avatar;}
  const finite = values => values.every(Number.isFinite);
  const inverse = new T.Matrix4(), point = new T.Vector3();
  function skinsOf(avatar) {const skins=[];avatar.root.traverse(o=>{if(o instanceof T.SkinnedMesh)skins.push(o);});return skins;}
  function posedBounds(avatar, skins) {
    avatar.root.updateMatrixWorld(true);inverse.copy(avatar.root.matrixWorld).invert();
    const box = new T.Box3();
    for (const skin of skins) {
      skin.skeleton.update();
      const positions=skin.geometry.getAttribute('position');
      // All male vertices are cheap (~20k) and catch feet penetrating the floor.
      for(let i=0;i<positions.count;i++){skin.getVertexPosition(i,point);point.applyMatrix4(skin.matrixWorld).applyMatrix4(inverse);assert(finite(point.toArray()),'deformed GLB vertex remains finite');box.expandByPoint(point);}
    }
    return box;
  }
  try {
    const femaleFactory = require('../app/player-female-tripo.ts').createPlayerHeroine;
    const maleFactory = require('../app/player-male.ts').createPlayerMale;
    let legacyPoses = 0, legacyMaxError = 0;
    for (const scenario of baseline.scenarios) {
      const female = await create(femaleFactory), skin=female.root.getObjectByName('Tripo_heroine_skinned');
      assert(skin instanceof T.SkinnedMesh, 'approved female mesh is still active');
      const snapshots=new Map(scenario.samples.map(s=>[s.frame,s]));let frame=0;
      for (const [count,...args] of scenario.segments) for(let n=0;n<count;n++) {
        female.animate(...args);frame++;const expected=snapshots.get(frame);if(!expected)continue;
        for(const saved of expected.bones) {
          const bone=skin.skeleton.bones.find(b=>b.name===saved.name);assert(bone, 'legacy bone '+saved.name);
          const values=[...bone.position.toArray(),...bone.quaternion.toArray()], before=[...saved.p,...saved.q];
          assert(finite(values));values.forEach((v,i)=>{const error=Math.abs(v-before[i]);legacyMaxError=Math.max(legacyMaxError,error);assert(error<1e-5,`${scenario.name} frame ${frame} ${saved.name} component ${i} changed by ${error}`);});
        }
        skin.parent.position.toArray().forEach((v,i)=>{const error=Math.abs(v-expected.body[i]);legacyMaxError=Math.max(legacyMaxError,error);assert(error<1e-5,`${scenario.name} frame ${frame} legacy grounding changed`);});
        legacyPoses++;
      }
      release(female);
    }

    // Compare character-space motion recovered from actual non-identity Mixamo
    // rest frames, rather than testing the shared evaluator's own constants.
    const maps = [
      ['Hips','Hips'],['Spine','Spine'],['Head','Head'],
      ['Thigh-1','RightUpLeg'],['Knee-1','RightLeg'],['Shoulder-1','RightArm'],['Elbow-1','RightForeArm'],
      ['Thigh1','LeftUpLeg'],['Knee1','LeftLeg'],['Shoulder1','LeftArm'],['Elbow1','LeftForeArm'],
    ];
    const delta = new T.Quaternion(), errorQ = new T.Quaternion(), inverseQ = new T.Quaternion();
    let comparedJoints=0, maxQuaternionError=0, groundMinimum=Infinity, groundMaximum=-Infinity;
    const motions = [
      {name:'walk',speed:()=>1.35,dt:()=>1/60,frames:150},
      {name:'run',speed:()=>12,dt:()=>1/60,frames:150},
      {name:'transition-irregular-frame-time',speed:i=>i<50?1.35:i<110?12:0,dt:i=>[1/120,1/60,1/30][i%3],frames:150},
    ];
    for(const motion of motions) {
      const female=await create(femaleFactory),male=await create(maleFactory),maleSkins=skinsOf(male);
      const femaleBones=new Map();female.root.traverse(o=>{if(o instanceof T.Bone)femaleBones.set(o.name,o);});
      const maleBones=new Map();male.root.traverse(o=>{if(o instanceof T.Bone)maleBones.set(o.name.replace(/^mixamorig[:_]?/,''),o);});
      assert.equal(maleBones.size,65,'original complete male rig retained');
      const rest=new Map();
      male.root.updateMatrixWorld(true);
      for(const [femaleName,maleName]of maps){
        const bone=maleBones.get(maleName);assert(bone && femaleBones.has(femaleName),'mapped anatomical joint exists');
        rest.set(maleName,{qInv:bone.quaternion.clone().invert(),parent:bone.parent.getWorldQuaternion(new T.Quaternion())});
      }
      assert(Math.abs(maleBones.get('Hips').quaternion.y)>.7,'test exercises non-identity source bind');
      // Opposite X sides are intentionally named differently in the two assets.
      assert(maleBones.get('RightUpLeg').getWorldPosition(new T.Vector3()).x<0);
      assert(femaleBones.get('Thigh-1').getWorldPosition(new T.Vector3()).x<0);
      // A yawed, translated runtime root must not change the retargeted stride.
      male.root.position.set(113,7,-51);male.root.rotation.y=.73;
      female.root.position.set(-24,3,19);female.root.rotation.y=-.41;
      for(let frame=0;frame<motion.frames;frame++){
        const args=[motion.dt(frame),motion.speed(frame),false,0,0,0];
        female.animate(...args);male.animate(...args);
        if(frame%5!==0)continue;
        for(const [femaleName,maleName]of maps){
          const bone=maleBones.get(maleName), bind=rest.get(maleName),expected=femaleBones.get(femaleName);
          inverseQ.copy(bind.parent).invert();
          delta.copy(bind.parent).multiply(bone.quaternion).multiply(bind.qInv).multiply(inverseQ).normalize();
          errorQ.copy(expected.quaternion).invert().multiply(delta).normalize();
          const error=2*Math.atan2(Math.hypot(errorQ.x,errorQ.y,errorQ.z),Math.abs(errorQ.w));
          maxQuaternionError=Math.max(maxQuaternionError,error);
          assert(error<2e-4,`${motion.name} frame ${frame} ${maleName} phase/amplitude differs by ${error} radians`);
          comparedJoints++;
        }
        if(frame%30===0){
          const box=posedBounds(male,maleSkins);groundMinimum=Math.min(groundMinimum,box.min.y);groundMaximum=Math.max(groundMaximum,box.min.y);
          assert(box.getSize(new T.Vector3()).length()<4,'male stays inside a human-scale envelope');
          assert(box.min.y>-.055 && box.min.y<.12,`${motion.name} frame ${frame}: supporting sole at ${box.min.y}`);
          if(motion.name==='run' && frame>=90){
            const torso=male.root.getObjectByName('Leather_man_motion');
            assert(torso && Math.abs(torso.position.y)<.002,'settled sprint grounds leg chains without bouncing the whole torso');
          }
        }
      }
      release(female);release(male);
    }
    console.log(JSON.stringify({status:'passed',legacyScenarios:baseline.scenarios.length,legacyPoses,legacyMaxError,realMaleJoints:65,comparedJoints,maxQuaternionError,groundRange:[groundMinimum,groundMaximum],legacySourceSha256:baseline.legacySourceSha256}));
  } finally {
    for(const avatar of live)avatar.dispose();
    GLTFLoader.prototype.loadAsync=originalLoad;global.fetch=originalFetch;
    if(originalTs)require.extensions['.ts']=originalTs;else delete require.extensions['.ts'];
    if(originalDocument)Object.defineProperty(global,'document',originalDocument);else delete global.document;
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
