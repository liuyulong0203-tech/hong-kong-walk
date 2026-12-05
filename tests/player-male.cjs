const fs = require('fs'), path = require('path'), assert = require('assert/strict'), {pathToFileURL} = require('url');
const root = path.resolve(__dirname, '..'), ts = require(root + '/node_modules/typescript');
(async () => {
  // Use the same Three module as the real GLTFLoader/SkeletonUtils in this Node test.
  const T = await import(pathToFileURL(root + '/node_modules/three/build/three.module.js').href);
  const {GLTFLoader} = await import(pathToFileURL(root + '/node_modules/three/examples/jsm/loaders/GLTFLoader.js').href);
  require.extensions['.ts'] = (module, filename) => {
    const originalRequire = module.require.bind(module);
    module.require = id => id === 'three' ? T : originalRequire(id);
    module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions: {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText, filename);
  };
  const bytes = fs.readFileSync(root + '/public/characters/leather-man.glb');
  const loader = new GLTFLoader();
  // Geometry, skin, hierarchy and material factors are real. Only image decoding
  // is omitted, allowing the actual supplied GLB to be exercised without a GPU.
  const textures = new Map();
  loader.register(parser => {parser.loadTexture = async index => {
    if(!textures.has(index)){
      const texture = new T.Texture(), image = parser.json.images[parser.json.textures[index].source];
      texture.name=image.name;texture.userData.embeddedImage=image.bufferView;textures.set(index,texture);
    }
    return textures.get(index);
  };return {name:'HEADLESS_TEXTURES'};});
  const gltf = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
  const originalLoad = GLTFLoader.prototype.loadAsync;
  const originalDocument = Object.getOwnPropertyDescriptor(global, 'document');
  Object.defineProperty(global, 'document', {configurable:true,value:{createElement:()=>({getContext:()=>({clearRect(){},fillText(){},fillRect(){}})})}});
  GLTFLoader.prototype.loadAsync = async url => {assert.equal(url, '/characters/leather-man.glb');return gltf;};
  let avatar, second;
  try {
    const {createPlayerMale} = require('../app/player-male.ts');
    avatar = createPlayerMale();
    assert.equal(avatar.root.visible, false);assert.equal(avatar.root.userData.loading, true);
    await avatar.ready;
    assert.equal(avatar.root.userData.loading, false);assert.equal(avatar.root.userData.loaded, true);assert.equal(avatar.root.userData.loadError, null);
    const skins = [], originalSkins = [], bones = new Map();
    avatar.root.traverse(object => {if (object instanceof T.SkinnedMesh) skins.push(object);if (object instanceof T.Bone) bones.set(object.name.replace(/^mixamorig[:_]?/, ''), object);});
    gltf.scene.traverse(object => {if (object instanceof T.SkinnedMesh) originalSkins.push(object);});
    assert.equal(bones.size, 65);assert.equal(skins.length, originalSkins.length);
    for (let i = 0; i < skins.length; i++) {
      const skin = skins[i], source = originalSkins[i];
      assert.notEqual(skin.skeleton, source.skeleton);assert.notEqual(skin.geometry, source.geometry);
      for (const attribute of ['position','normal','uv','skinIndex','skinWeight']) assert.deepEqual(skin.geometry.getAttribute(attribute).array, source.geometry.getAttribute(attribute).array, attribute + ' remains unchanged');
      const materials = Array.isArray(skin.material) ? skin.material : [skin.material], sources = Array.isArray(source.material) ? source.material : [source.material];
      materials.forEach((material, j) => {
        const source=sources[j];
        assert.notEqual(material,source);assert.equal(material.type,source.type);assert.equal(material.color.getHex(),source.color.getHex());assert.equal(material.metalness,source.metalness);assert.equal(material.roughness,source.roughness);
        for(const key of ['map','normalMap','roughnessMap','metalnessMap']){
          assert(source[key] instanceof T.Texture, 'real GLB declares '+key);
          assert.equal(material[key],source[key],key+' retains the original embedded texture and UV setup');
        }
        assert.deepEqual(material.normalScale.toArray(),source.normalScale.toArray());
        const shader={uniforms:T.UniformsUtils.clone(T.ShaderLib.standard.uniforms),vertexShader:T.ShaderLib.standard.vertexShader,fragmentShader:T.ShaderLib.standard.fragmentShader};
        material.onBeforeCompile(shader,{});
        assert.equal(shader.uniforms.maleShadowFill,require('../app/heroine-lighting.ts').heroineShadowFill,'male dark-side fill follows existing weather uniform');
        assert.equal(shader.vertexShader,T.ShaderLib.standard.vertexShader,'fill does not modify skinning or vertex positions');
        assert(!source.customProgramCacheKey().includes('male-leather-sky-fill'),'cached GLB material is not patched');
      });
    }
    avatar.root.traverse(object=>assert(!object.isLight,'male readability adds no light or shadow passes'));
    const rest = new Map([...bones].map(([name, bone]) => [name, {position:bone.position.clone(),quaternion:bone.quaternion.clone()}]));
    assert(Math.abs(rest.get('Hips').quaternion.y) > .7, 'non-identity Hips bind quaternion is retained');
    const local = new T.Vector3(), world = new T.Vector3(), inverse = new T.Matrix4();
    function bounds() {
      avatar.root.updateMatrixWorld(true);skins.forEach(skin => skin.skeleton.update());inverse.copy(avatar.root.matrixWorld).invert();
      const box = new T.Box3();
      for (const skin of skins) {
        const positions = skin.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {skin.getVertexPosition(i, local);world.copy(local).applyMatrix4(skin.matrixWorld).applyMatrix4(inverse);assert(world.toArray().every(Number.isFinite), 'all deformed vertices stay finite');box.expandByPoint(world);}
      }
      for (const bone of bones.values()) {assert(bone.matrixWorld.elements.every(Number.isFinite));assert(Math.abs(bone.quaternion.length() - 1) < 1e-5);}
      return box;
    }
    const standing = bounds();
    assert(Math.abs(standing.max.y - standing.min.y - 1.78) < 1e-4, 'normalized height is 1.78m');
    assert(Math.abs(standing.min.y) < 1e-4, 'feet start at ground level');
    const leftToe = bones.get('LeftToeBase').getWorldPosition(new T.Vector3()), leftHeel = bones.get('LeftFoot').getWorldPosition(new T.Vector3());assert(leftToe.z > leftHeel.z, 'forward is +Z');
    const cases = [];
    for (const [name, speed, airborne, verticalSpeed, crouch, vault] of [
      ['idle',0,false,0,0,0],['walk',1.35,false,0,0,0],['run',12,false,0,0,0],['jump',4,true,4,0,0],['fall',4,true,-5,0,0],['crouch',0,false,0,1,0],['vault',4,true,1,0,1],
    ]) {
      avatar.resetPose();for (let frame = 0; frame < 40; frame++) avatar.animate(1/60, speed, airborne, verticalSpeed, crouch, vault);
      const box = bounds();assert(box.getSize(new T.Vector3()).length() < 4, name + ' stays within a human-scale envelope');
      if (!airborne) assert(box.min.y > -.04 && box.min.y < .1, name + ' keeps a supporting foot near the ground');cases.push(name);
    }
    avatar.resetPose();avatar.setWeapon('pistol');avatar.setEquipmentVisible(true);avatar.setWaterAim(true);
    for (let i = 0; i < 30; i++) avatar.animate(1/60,0,false);
    const anchor = avatar.root.getObjectByName('Leather_man_hand_equipment_anchor'), hand = bones.get('RightHand');
    assert.equal(anchor.parent, avatar.root, 'equipment is outside scaled GLB hierarchy');
    assert(anchor.getWorldPosition(new T.Vector3()).distanceTo(hand.getWorldPosition(new T.Vector3())) < .16, 'grip follows the real right hand');
    const target = new T.Vector3(0,1.5,20);avatar.aimEquipment(target);const nozzle = avatar.waterNozzle(new T.Vector3());assert(nozzle.toArray().every(Number.isFinite));assert(nozzle.distanceTo(hand.getWorldPosition(new T.Vector3())) < .4, 'pistol is metre-scale rather than inherited GLB scale');
    bounds();cases.push('pistol aim');
    avatar.root.position.set(200,8,-50);avatar.root.rotation.y=.8;avatar.animate(1/60,1.35,false);avatar.aimEquipment(target);bounds();
    assert(anchor.getWorldPosition(new T.Vector3()).distanceTo(hand.getWorldPosition(new T.Vector3())) < .16, 'translated/rotated root keeps grip attached');
    for (const mode of ['pilot','scooter','helm']) {avatar[mode](1/60);bounds();cases.push(mode);}
    const handlebar = new T.Group();handlebar.position.copy(avatar.root.position);handlebar.quaternion.copy(avatar.root.quaternion);
    const grips = [-.28,.28].map(x => {const grip = new T.Object3D();grip.position.set(x,1.1,.34);handlebar.add(grip);return grip;});handlebar.updateMatrixWorld(true);
    avatar.scooter(1/60,grips);bounds();
    for (const [i,name] of ['RightHand','LeftHand'].entries()) assert(bones.get(name).getWorldPosition(new T.Vector3()).distanceTo(grips[i].getWorldPosition(new T.Vector3())) < .075, name + ' reaches its own grip without crossing arms');
    avatar.resetPose();
    for (const [name, bone] of bones) {assert(bone.position.distanceTo(rest.get(name).position) < 1e-10, name + ' position reset');assert.deepEqual(bone.quaternion.toArray(), rest.get(name).quaternion.toArray(), name + ' bind rotation reset');}
    second = createPlayerMale();await second.ready;
    const secondHips = second.root.getObjectByProperty('name', bones.get('Hips').name);
    avatar.animate(1/30,12,true,3);assert.deepEqual(secondHips.quaternion.toArray(), rest.get('Hips').quaternion.toArray(), 'separate avatars do not share bones');
    avatar.dispose();avatar.dispose();assert.equal(avatar.root.children.length, 0);assert(originalSkins[0].geometry.getAttribute('skinWeight'), 'disposing clone does not alter cached source');
    delete require.cache[require.resolve('../app/player-male.ts')];
    GLTFLoader.prototype.loadAsync = async () => {throw new Error('offline asset');};
    const retryFactory = require('../app/player-male.ts').createPlayerMale, failed = retryFactory();
    await assert.rejects(failed.ready, /offline asset/);assert.equal(failed.root.userData.loaded,false);assert.equal(failed.root.userData.loading,false);assert.equal(failed.root.userData.loadError,'offline asset');assert.equal(failed.root.visible,false);failed.dispose();
    GLTFLoader.prototype.loadAsync = async () => gltf;
    const retried = retryFactory();await retried.ready;assert.equal(retried.root.userData.loaded,true);retried.dispose();
    console.log(JSON.stringify({status:'passed',sourceBytes:bytes.length,bones:bones.size,vertices:skins.reduce((n,s)=>n+s.geometry.getAttribute('position').count,0),cases,originalWeightsPreserved:true,sourceMaterialsPreserved:true,height:standing.max.y-standing.min.y}));
  } finally {avatar?.dispose();second?.dispose();textures.forEach(texture=>texture.dispose());GLTFLoader.prototype.loadAsync = originalLoad;if (originalDocument) Object.defineProperty(global, 'document', originalDocument);else delete global.document;}
})().catch(error => {console.error(error);process.exitCode = 1;});
