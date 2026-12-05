const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules/typescript'));
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText, filename);
const T = require('three');

// Exercise the real selection controller, with only network/model construction
// substituted by controllable promises. No renderer or GLTF download is needed.
function deferred() {
  let resolve, reject;
  const promise = new Promise((accept, fail) => {resolve = accept; reject = fail;});
  return {promise, resolve, reject};
}
function fakeAvatar(kind, gate) {
  const root = new T.Group();
  root.name = kind;
  const state = {character:'traveler', weapon:'unarmed', aiming:false, equipmentVisible:true, disposed:0, calls:[]};
  const record = (method, args) => state.calls.push([method, ...args]);
  return {
    root, ready:gate.promise, state,
    setCharacter(id) {state.character = id;},
    setWeapon(value) {state.weapon = value;},
    setWaterAim(value) {state.aiming = value;},
    setEquipmentVisible(value) {state.equipmentVisible = value;},
    setMeleePose(...args) {record('setMeleePose', args);},
    animate(...args) {record('animate', args);},
    resetPose() {record('resetPose', []);},
    pilot(...args) {record('pilot', args);},
    scooter(...args) {record('scooter', args);},
    helm(...args) {record('helm', args);},
    aimEquipment(...args) {record('aimEquipment', args);},
    waterNozzle(out) {record('waterNozzle', [out]);return out.set(kind === 'male' ? 2 : 1, 1.3, .25);},
    dispose() {state.disposed++;root.removeFromParent();},
  };
}
let fixture;
const femaleFile = require.resolve('../app/player-female-tripo.ts');
const maleFile = require.resolve('../app/player-male.ts');
require.cache[femaleFile] = {id:femaleFile, filename:femaleFile, loaded:true, exports:{createPlayerHeroine:() => fixture.female}};
require.cache[maleFile] = {id:maleFile, filename:maleFile, loaded:true, exports:{createPlayerMale:() => fixture.createMale()}};
const {createPlayerHeroine} = require('../app/player-tripo.ts');
const {createOutfitController, CHARACTER_OUTFITS} = require('../app/player-outfits.ts');
function setup({femalePending = false} = {}) {
  const femaleGate = deferred();
  fixture = {
    femaleGate, female:fakeAvatar('female', femaleGate), males:[], maleGates:[],
    createMale() {
      const gate = deferred(), avatar = fakeAvatar('male', gate);
      this.maleGates.push(gate);this.males.push(avatar);return avatar;
    },
  };
  if (!femalePending) femaleGate.resolve();
  return {...fixture, avatar:createPlayerHeroine()};
}
const results = [];
async function test(name, run) {await run();results.push(name);}

(async () => {
  await test('opening offers only the two approved models and migrates removed saved outfits to the red girl', () => {
    const file = path.join(root, 'app/opening-screen.tsx'), source = fs.readFileSync(file, 'utf8');
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const names = new Set(['DEFAULT_OPENING_PREFERENCES','OPENING_PREFERENCES_KEY','CHARACTERS']);
    const declarations = ast.statements.filter(node =>
      ts.isFunctionDeclaration(node) && node.name?.text === 'readOpeningPreferences' ||
      ts.isVariableStatement(node) && node.declarationList.declarations.some(declaration => names.has(declaration.name.getText(ast))));
    assert.equal(declarations.length, 4);
    const plain = declarations.map(node => node.getText(ast).replace(/^export\s+/, '')).join('\n');
    const script = ts.transpileModule(plain, {compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
    let saved = null;
    const preferences = new Function('localStorage','matchMedia',script+'\nreturn {readOpeningPreferences,CHARACTERS};')(
      {getItem:() => saved}, () => ({matches:false}));
    assert.deepEqual(preferences.CHARACTERS.map(character => character.id), ['traveler','leather-man']);
    for (const character of ['traveler','leather-man']) {
      saved = JSON.stringify({version:1,character,destination:'ifc',time:'night',motion:false});
      const value = preferences.readOpeningPreferences();
      assert.equal(value.character, character);assert.equal(value.destination,'ifc');
    }
    for (const removed of ['explorer','night','unknown']) {
      saved = JSON.stringify({version:1,character:removed,destination:'ifc',time:'night',motion:false});
      const value = preferences.readOpeningPreferences();
      assert.equal(value.character,'traveler');assert.equal(value.destination,'ifc');
      assert.equal(value.time,'night','night lighting is independent from the removed night outfit');
      assert.equal(value.motion,false);
    }
  });

  await test('only the original girl is registered and selecting her never downloads the male model', async () => {
    const {avatar, female, males} = setup();
    const stableRoot = avatar.root;stableRoot.position.set(12, 3, -9);
    await avatar.ready;
    await avatar.setCharacter('traveler');
    assert.equal(avatar.characterId, 'traveler');assert.equal(female.state.character, 'traveler');
    assert.equal(avatar.root, stableRoot);assert.deepEqual(avatar.root.position.toArray(), [12, 3, -9]);
    assert.equal(males.length, 0);
    assert.deepEqual(Object.keys(CHARACTER_OUTFITS), ['traveler']);
    const outfit = createOutfitController(), material = new T.MeshStandardMaterial({color:0x7c2825});
    const compile = material.onBeforeCompile;
    for (const removed of ['explorer','night','leather-man']) outfit.select(removed);
    assert.equal(outfit.id, 'traveler');
    assert.equal(outfit.material(material), material, 'original red-jacket material remains untouched');
    assert.equal(material.onBeforeCompile, compile);
    avatar.dispose();
  });

  await test('male selection changes ready dynamically and only activates after model readiness', async () => {
    const {avatar, female, males, maleGates} = setup({femalePending:true});
    const originalReady = avatar.ready, selection = avatar.setCharacter('leather-man');
    assert.equal(males.length, 1);assert.equal(avatar.ready, selection);
    assert.equal(avatar.initialReady, originalReady);
    assert.equal(avatar.setCharacter('leather-man'), selection, 'repeated selection shares the in-flight load');
    assert.equal(avatar.characterId, 'traveler');
    assert.equal(female.root.visible, true);assert.equal(males[0].root.visible, false);
    maleGates[0].resolve();await selection;
    assert.equal(avatar.characterId, 'leather-man');assert.equal(avatar.root.userData.characterName, '黑皮衣旅人');
    assert.equal(female.root.visible, false);assert.equal(males[0].root.visible, true);
    assert.equal(avatar.root.userData.loading, false);
    avatar.dispose();
  });

  await test('city initial readiness remains independent of a selected male download', async () => {
    const {avatar, femaleGate, maleGates} = setup({femalePending:true});
    const selection = avatar.setCharacter('leather-man');let selectedReady = false;
    selection.then(() => {selectedReady = true;});
    femaleGate.resolve();await avatar.initialReady;
    assert.equal(selectedReady, false);
    maleGates[0].resolve();await avatar.ready;assert.equal(selectedReady, true);
    avatar.dispose();
  });

  await test('rapid male to girl switching ignores stale success and reuses the loaded male later', async () => {
    const {avatar, female, males, maleGates} = setup();
    const firstMale = avatar.setCharacter('leather-man');
    const girl = avatar.setCharacter('traveler');assert.equal(avatar.ready, girl);await girl;
    maleGates[0].resolve();await firstMale;
    assert.equal(avatar.characterId, 'traveler');assert.equal(female.root.visible, true);
    assert.equal(males[0].root.visible, false);
    await avatar.setCharacter('leather-man');
    assert.equal(males.length, 1);assert.equal(avatar.characterId, 'leather-man');
    await avatar.setCharacter('traveler');
    assert.equal(female.state.character, 'traveler');assert.equal(males[0].root.visible, false);
    avatar.dispose();
  });

  await test('latest weapon, aim and visibility migrate; gameplay actions follow the active model', async () => {
    const {avatar, female, males, maleGates} = setup();
    const selection = avatar.setCharacter('leather-man');
    avatar.setWeapon('pistol');avatar.setWaterAim(true);avatar.setEquipmentVisible(false);
    assert.equal(female.state.weapon, 'pistol');
    maleGates[0].resolve();await selection;
    assert.equal(males[0].state.weapon, 'pistol');assert.equal(males[0].state.aiming, true);
    assert.equal(males[0].state.equipmentVisible, false);
    const before = female.state.calls.length, point = new T.Vector3(), grips = [new T.Object3D()];
    avatar.animate(.016, 3, false, 0, 0, 0);avatar.pilot(.016);avatar.scooter(.016, grips);avatar.helm(.016);
    avatar.aimEquipment(point);assert.equal(avatar.waterNozzle(point).x, 2);
    assert.equal(female.state.calls.length, before);
    assert.deepEqual(males[0].state.calls.slice(-6).map(call => call[0]), ['animate','pilot','scooter','helm','aimEquipment','waterNozzle']);
    avatar.setWeapon('unarmed');avatar.setWaterAim(false);avatar.setEquipmentVisible(true);
    await avatar.setCharacter('traveler');
    assert.equal(female.state.weapon, 'unarmed');assert.equal(female.state.aiming, false);
    assert.equal(female.state.equipmentVisible, true);
    avatar.dispose();
  });

  await test('failed male load retains the girl and a single retry creates a fresh male', async () => {
    const {avatar, female, males, maleGates} = setup();
    const selection = avatar.setCharacter('leather-man'), rejected = assert.rejects(selection, /offline/);
    maleGates[0].reject(Error('offline'));await rejected;
    assert.equal(avatar.characterId, 'traveler');assert.equal(female.root.visible, true);
    assert.equal(avatar.root.userData.loadError, true);assert.equal(males[0].state.disposed, 1);
    const retry = avatar.setCharacter('leather-man');
    assert.equal(males.length, 2);assert.equal(avatar.root.userData.loadError, undefined);
    assert.equal(avatar.ready, retry);maleGates[1].resolve();await retry;
    assert.equal(avatar.characterId, 'leather-man');avatar.dispose();
    assert.equal(males[0].state.disposed, 1);assert.equal(males[1].state.disposed, 1);
  });

  await test('stale male failure does not flag the girl or poison the next male selection', async () => {
    const {avatar, males, maleGates} = setup();
    const selection = avatar.setCharacter('leather-man'), rejected = assert.rejects(selection, /stale offline/);
    const girl = avatar.setCharacter('traveler');await girl;
    maleGates[0].reject(Error('stale offline'));await rejected;
    assert.equal(avatar.ready, girl);assert.equal(avatar.characterId, 'traveler');
    assert.equal(avatar.root.userData.loadError, undefined);assert.equal(avatar.root.userData.loading, false);
    assert.equal(males[0].state.disposed, 1, 'stale rejected model is released');
    const next = avatar.setCharacter('leather-man');
    assert.equal(males.length, 2, 'first re-selection retries rather than reusing a rejected promise');
    maleGates[1].resolve();await next;
    assert.equal(avatar.characterId, 'leather-man');avatar.dispose();
  });

  await test('disposal while loading prevents late activation and disposes each model once', async () => {
    for (const outcome of ['resolve', 'reject']) {
      const {avatar, female, males, maleGates} = setup(), scene = new T.Scene();scene.add(avatar.root);
      const selection = avatar.setCharacter('leather-man');
      const settled = outcome === 'reject' ? assert.rejects(selection, /disposed download/) : selection;
      avatar.dispose();avatar.dispose();
      assert.equal(avatar.root.parent, null);assert.equal(female.state.disposed, 1);assert.equal(males[0].state.disposed, 1);
      outcome === 'resolve' ? maleGates[0].resolve() : maleGates[0].reject(Error('disposed download'));
      await settled;
      assert.equal(avatar.characterId, 'traveler');assert.equal(males[0].state.disposed, 1);
      await assert.rejects(avatar.setCharacter('leather-man'), /已释放/);
      assert.equal(males.length, 1);
    }
  });

  await test('removed and unknown character ids cannot disturb an active valid model', async () => {
    const {avatar, males} = setup();await avatar.setCharacter('traveler');
    const ready = avatar.ready;
    for(const removed of ['explorer','night','unknown']) await assert.rejects(avatar.setCharacter(removed), /未知角色/);
    assert.equal(avatar.characterId, 'traveler');assert.equal(avatar.ready, ready);assert.equal(males.length, 0);
    avatar.dispose();
  });
  console.log(JSON.stringify({status:'passed',count:results.length,tests:results},null,2));
})().catch(error => {console.error(error);process.exitCode = 1;});
