const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url'), Module = require('node:module');
const root = path.resolve(__dirname, '..'), ts = require(root + '/node_modules/typescript');

(async () => {
  const T = await import(pathToFileURL(root + '/node_modules/three/build/three.module.js').href);
  const {GLTFLoader} = await import(pathToFileURL(root + '/node_modules/three/examples/jsm/loaders/GLTFLoader.js').href);
  const originalTs = require.extensions['.ts'], originalLoad = GLTFLoader.prototype.loadAsync;
  const originalDocument = Object.getOwnPropertyDescriptor(global, 'document'), live = new Set();
  function compile(module, filename, source) {
    const normalRequire = module.require.bind(module);
    module.require = id => id === 'three' ? T : normalRequire(id);
    module._compile(ts.transpileModule(source, {compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, filename);
  }
  require.extensions['.ts'] = (module, filename) => compile(module, filename, fs.readFileSync(filename, 'utf8'));
  const loader = new GLTFLoader();
  // Original GLB skin and mesh are exercised; only GPU texture decoding is omitted.
  loader.register(parser => {parser.loadTexture = () => Promise.resolve(null);return {name:'HEADLESS_TEXTURES'};});
  const bytes = fs.readFileSync(root + '/public/characters/leather-man.glb');
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  Object.defineProperty(global, 'document', {configurable:true,value:{createElement:()=>({getContext:()=>({clearRect(){},fillText(){},fillRect(){}})})}});
  GLTFLoader.prototype.loadAsync = async url => {assert.equal(url, '/characters/leather-man.glb');return gltf;};
  const point = new T.Vector3(), inverse = new T.Matrix4();
  function bonesOf(avatar) {
    const bones = new Map();
    avatar.root.traverse(object => {if(object instanceof T.Bone)bones.set(object.name.replace(/^mixamorig[:_]?/, ''), object);});
    return bones;
  }
  function sync(avatar) {
    avatar.root.updateMatrixWorld(true);inverse.copy(avatar.root.matrixWorld).invert();
    avatar.root.traverse(object => {if(object instanceof T.SkinnedMesh)object.skeleton.update();});
  }
  function vertex(sample) {sample.mesh.getVertexPosition(sample.index, point);return point.applyMatrix4(sample.mesh.matrixWorld).applyMatrix4(inverse);}
  function shoeSamples(avatar) {
    sync(avatar);
    const samples={Right:[],Left:[]};
    avatar.root.traverse(mesh => {
      if(!(mesh instanceof T.SkinnedMesh))return;
      for(let index=0;index<mesh.geometry.getAttribute('position').count;index++){
        const sample={mesh,index};const p=vertex(sample);
        if(p.y<.065)samples[p.x<0?'Right':'Left'].push({...sample,z:p.z});
      }
    });
    for(const side of ['Right','Left']){
      const sole=samples[side].sort((a,b)=>a.z-b.z);assert(sole.length>40,'actual shoe sole has enough mesh samples');
      const count=Math.max(8,Math.floor(sole.length*.15));
      samples[side]={sole,heel:sole.slice(0,count),toe:sole.slice(-count)};
    }
    return samples;
  }
  function mean(samples) {
    const result=new T.Vector3();
    for(const sample of samples)result.add(vertex(sample));
    return result.multiplyScalar(1/samples.length);
  }
  function localBone(bones,name) {return bones.get(name).getWorldPosition(new T.Vector3()).applyMatrix4(inverse);}
  function quaternionAngle(a,b) {return 2*Math.acos(Math.min(1,Math.abs(a.dot(b))));}
  async function create(factory) {const avatar=factory();live.add(avatar);await avatar.ready;return avatar;}
  function release(avatar) {avatar.dispose();live.delete(avatar);}
  try {
    const factory=require('../app/player-male.ts').createPlayerMale;
    // Compile an isolated control with the running overrides disabled. This is
    // the approved male walking path; production sources remain unchanged.
    const filename=root+'/app/player-male.ts',source=fs.readFileSync(filename,'utf8');
    const needle='createPlayerLocomotion(pose.bones, pose.rest, LEATHER_MAN_MOTION_PROFILE)';
    assert.equal(source.split(needle).length,2,'unique male profile injection point');
    const controlModule=new Module(filename,module);controlModule.filename=filename;
    controlModule.paths=Module._nodeModulePaths(path.dirname(filename));
    compile(controlModule,filename,source.replace(needle,'createPlayerLocomotion(pose.bones, pose.rest, {toeCorrection:0})'));
    const current=await create(factory),control=await create(controlModule.exports.createPlayerMale);
    const currentBones=bonesOf(current),controlBones=bonesOf(control);
    let walkMaximumError=0;
    for(let frame=0;frame<240;frame++){
      const dt=[1/120,1/60,1/30][frame%3],speed=frame<180?1.35:0;
      current.animate(dt,speed,false);control.animate(dt,speed,false);
      for(const [name,bone]of currentBones){
        const prior=controlBones.get(name);
        [...bone.position.toArray(),...bone.quaternion.toArray()].forEach((value,index)=>{
          const before=[...prior.position.toArray(),...prior.quaternion.toArray()][index];
          walkMaximumError=Math.max(walkMaximumError,Math.abs(value-before));
        });
      }
      const bodyA=current.root.getObjectByName('Leather_man_motion'),bodyB=control.root.getObjectByName('Leather_man_motion');
      walkMaximumError=Math.max(walkMaximumError,bodyA.position.distanceTo(bodyB.position));
    }
    assert(walkMaximumError<1e-10,'male walking and stopping must retain the approved motion exactly');
    release(current);release(control);

    const male=await create(factory),bones=bonesOf(male),samples=shoeSamples(male);
    // A nontrivial player transform also checks character/world-space conversion.
    male.root.position.set(35,4,-18);male.root.rotation.y=.71;
    for(let frame=0;frame<360;frame++)male.animate(1/120,12,false);
    let groundMin=Infinity,groundMax=-Infinity,maxFootStep=0,maxFootStepAt=null;
    const previous={},recovery={Right:[],Left:[]},support={Right:[],Left:[]},frames=[];
    for(let frame=0;frame<240;frame++){
      male.animate(1/120,12,false);sync(male);
      let minimum=Infinity;
      const record={frame,sides:{}};
      for(const side of ['Right','Left']){
        const shoe=samples[side],heel=mean(shoe.heel),toe=mean(shoe.toe),direction=toe.clone().sub(heel).normalize();
        let sideMinimum=Infinity;
        for(const sample of shoe.sole){const y=vertex(sample).y;assert(Number.isFinite(y));sideMinimum=Math.min(sideMinimum,y);}
        minimum=Math.min(minimum,sideMinimum);
        const hip=localBone(bones,side+'UpLeg'),knee=localBone(bones,side+'Leg'),ankle=localBone(bones,side+'Foot');
        const footQ=bones.get(side+'Foot').getWorldQuaternion(new T.Quaternion());
        if(previous[side]){
          const step=quaternionAngle(footQ,previous[side]);
          if(step>maxFootStep){maxFootStep=step;maxFootStepAt={frame,side};}
        }
        previous[side]=footQ;
        const behind=ankle.z-hip.z,elevation=ankle.y;
        record.sides[side]={hip:hip.toArray(),knee:knee.toArray(),ankle:ankle.toArray(),shoeDirection:direction.toArray(),sole:sideMinimum};
        // Strong folded recovery is geometrically identified from the real rig,
        // independently of internal phase counters and motion-profile constants.
        if(behind<-.25 && elevation>.45)recovery[side].push({direction:direction.toArray(),behind,elevation});
        if(sideMinimum<.008 && elevation<.23)support[side].push(direction.toArray());
      }
      groundMin=Math.min(groundMin,minimum);groundMax=Math.max(groundMax,minimum);
      assert(minimum>-.035 && minimum<.04,`complete sprint cycle grounded at frame ${frame}: ${minimum}`);
      frames.push(record);
    }
    for(const side of ['Right','Left']){
      assert(recovery[side].length>=10,side+' has sampled rear-leg recovery');
      assert(support[side].length>=10,side+' has sampled stance');
      // The heel-up recovery shoe must point back and down at its clearest
      // folded samples, while the grounded shoe remains forward-facing.
      assert(recovery[side].some(sample=>sample.direction[2]<-.35 && sample.direction[1]<-.35),side+' recovery shoe points back and down');
      assert(support[side].every(direction=>direction[2]>.5),side+' supporting toe always points forward');
      assert(support[side].every(direction=>Math.abs(Math.atan2(direction[0],direction[2]))<5*Math.PI/180),side+' grounded shoe stays within five degrees of forward');
      // In the rear view, even the lifted shoe should stay in its sagittal
      // plane. Use lateral direction rather than yaw, which is undefined when
      // a recovering shoe points almost vertically down.
      assert(frames.every(record=>Math.abs(record.sides[side].shoeDirection[0])<Math.sin(6*Math.PI/180)),side+' whole-cycle shoe direction must not splay sideways');
    }
    if(process.env.GAIT_AUDIT_OUTPUT)fs.writeFileSync(process.env.GAIT_AUDIT_OUTPUT,JSON.stringify(frames,null,2));
    assert(maxFootStep<.5,`no instantaneous ankle flip: largest 120 Hz rotation ${maxFootStep} at ${JSON.stringify(maxFootStepAt)}`);
    // Halving the step should approximately halve the maximum angular change.
    // A quaternion branch flip would remain a large jump at both sample rates.
    const fine=await create(factory),fineBones=bonesOf(fine),finePrevious={};
    let fineMaximumStep=0;
    for(let frame=0;frame<720;frame++)fine.animate(1/240,12,false);
    for(let frame=0;frame<480;frame++){
      fine.animate(1/240,12,false);
      for(const side of ['Right','Left']){
        const q=fineBones.get(side+'Foot').getWorldQuaternion(new T.Quaternion());
        if(finePrevious[side])fineMaximumStep=Math.max(fineMaximumStep,quaternionAngle(q,finePrevious[side]));
        finePrevious[side]=q;
      }
    }
    assert(fineMaximumStep<maxFootStep*.65,'ankle trajectory converges when time steps are halved, without an orientation branch flip');
    release(fine);
    const range=values=>[Math.min(...values),Math.max(...values)],rearView={};
    for(const side of ['Right','Left']){
      const samples=frames.map(record=>record.sides[side]);
      rearView[side]={
        stanceYawDegrees:range(support[side].map(direction=>Math.atan2(direction[0],direction[2])*180/Math.PI)),
        wholeCycleShoeLateral:range(samples.map(sample=>sample.shoeDirection[0])),
        kneeFromHipXMetres:range(samples.map(sample=>sample.knee[0]-sample.hip[0])),
        ankleFromKneeXMetres:range(samples.map(sample=>sample.ankle[0]-sample.knee[0])),
      };
    }
    console.log(JSON.stringify({status:'passed',walkFrames:240,walkMaximumError,sprintFrames:240,groundRange:[groundMin,groundMax],maxFootRotationPer120HzFrame:maxFootStep,maxFootRotationPer240HzFrame:fineMaximumStep,maxFootStepAt,recoverySamples:{Right:recovery.Right.length,Left:recovery.Left.length},stanceSamples:{Right:support.Right.length,Left:support.Left.length},rearView}));
  } finally {
    for(const avatar of live)avatar.dispose();
    GLTFLoader.prototype.loadAsync=originalLoad;
    if(originalTs)require.extensions['.ts']=originalTs;else delete require.extensions['.ts'];
    if(originalDocument)Object.defineProperty(global,'document',originalDocument);else delete global.document;
  }
})().catch(error=>{console.error(error);process.exitCode=1;});
