const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules/typescript'));
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText, filename);

const {GAME_SETTINGS_KEY, DEFAULT_GAME_SETTINGS: defaults, normalizeGameSettings, readGameSettings, saveGameSettings} = require('../app/game-settings.ts');
const originalStorage = Object.getOwnPropertyDescriptor(global, 'localStorage');
const checks = [];
function test(name, run) {run(); checks.push(name);}
function memoryStorage() {
  const values = new Map();
  const writes = [];
  Object.defineProperty(global, 'localStorage', {configurable: true, value: {
    getItem: key => values.get(key) ?? null,
    setItem(key, value) {values.set(key, String(value)); writes.push(key);},
  }});
  return {values, writes};
}

try {
  test('new visitors receive independent safe defaults', () => {
    const store = memoryStorage();
    const settings = readGameSettings();
    assert.deepEqual(settings, defaults);
    settings.masterVolume = 0;
    assert.equal(readGameSettings().masterVolume, 80);
    assert.deepEqual(store.writes, [], 'reading preferences must not rewrite storage');
  });

  test('existing opening quality migrates without losing its intent', () => {
    memoryStorage();
    assert.equal(readGameSettings('balanced').quality, 'medium');
    assert.equal(readGameSettings('high').quality, 'high');
    assert.equal(readGameSettings('auto').quality, 'auto');
  });

  test('saved settings round-trip and take precedence over old preferences', () => {
    const store = memoryStorage();
    const chosen = {...defaults, quality: 'ultra', frameRate: 30, showFps: true, masterVolume: 0, musicVolume: 42, musicSource: 'radio', radioStation: 'chillsynth', effectsVolume: 27,
      hudScale: 125, lookSensitivity: .25, invertY: true, tutorialHints: false};
    saveGameSettings(chosen);
    assert.deepEqual(readGameSettings('balanced'), chosen);
    assert.deepEqual(store.writes, [GAME_SETTINGS_KEY]);
    assert.deepEqual(JSON.parse(store.values.get(GAME_SETTINGS_KEY)), chosen);
  });

  test('all five quality choices survive reload', () => {
    memoryStorage();
    for (const quality of ['auto', 'low', 'medium', 'high', 'ultra']) {
      saveGameSettings({...defaults, quality});
      assert.equal(readGameSettings().quality, quality);
    }
  });

  test('corrupt, empty and unsupported saves fall back to migrated preferences', () => {
    const store = memoryStorage();
    for (const value of ['', '{broken', 'null', '[]', '123', '"text"', '{"version":2,"quality":"ultra"}']) {
      store.values.set(GAME_SETTINGS_KEY, value);
      assert.deepEqual(readGameSettings('balanced'), {...defaults, quality: 'medium'});
    }
    assert.deepEqual(store.writes, [], 'loading a bad save must not silently destroy it');
  });

  test('partial valid saves recover new fields and reject wrong types', () => {
    const store = memoryStorage();
    store.values.set(GAME_SETTINGS_KEY, JSON.stringify({version: 1, quality: 'low', masterVolume: '0', effectsVolume: null,
      frameRate: '30', showFps: 'false', invertY: 1, tutorialHints: 0}));
    assert.deepEqual(readGameSettings(), {...defaults, quality: 'low'});
  });

  test('out-of-range values are contained before reaching renderer and audio', () => {
    const low = normalizeGameSettings({...defaults, masterVolume: -30, musicVolume: -10, effectsVolume: -1, hudScale: 0, lookSensitivity: -9});
    assert.equal(low.masterVolume, 0);
    assert.equal(low.musicVolume, 0);
    assert.equal(low.effectsVolume, 0);
    assert.equal(low.hudScale, 75);
    assert.equal(low.lookSensitivity, .25);
    const high = normalizeGameSettings({...defaults, masterVolume: 10000, musicVolume: 150, effectsVolume: 101, hudScale: 999, lookSensitivity: 50});
    assert.equal(high.masterVolume, 100);
    assert.equal(high.musicVolume, 100);
    assert.equal(high.effectsVolume, 100);
    assert.equal(high.hudScale, 125);
    assert.equal(high.lookSensitivity, 2.5);
  });

  test('non-finite numbers, invalid caps and quality recover safe values', () => {
    for (const bad of [NaN, Infinity, -Infinity]) {
      assert.deepEqual(normalizeGameSettings({...defaults, masterVolume: bad, musicVolume: bad, effectsVolume: bad, hudScale: bad, lookSensitivity: bad}), defaults);
    }
    for (const frameRate of [0, 24, 120, undefined]) assert.equal(normalizeGameSettings({...defaults, frameRate}).frameRate, 60);
    assert.equal(normalizeGameSettings({...defaults, quality: 'invalid'}).quality, 'auto');
    for (const value of [null, undefined, false, 6, 'settings']) assert.deepEqual(normalizeGameSettings(value), defaults);
  });

  test('zero volume and false switches are intentional values, not missing fields', () => {
    const chosen = {...defaults, masterVolume: 0, musicVolume: 0, effectsVolume: 0, showFps: false, invertY: false, tutorialHints: false};
    assert.deepEqual(normalizeGameSettings(chosen), chosen);
    assert.equal(normalizeGameSettings({...defaults, lookSensitivity: 1.35}).lookSensitivity, 1.35);
  });

  test('music volume is saved independently without mutating caller', () => {
    memoryStorage();
    const chosen = {...defaults, musicVolume: 100, hudScale: 999};
    const copy = {...chosen};
    saveGameSettings(chosen);
    assert.equal(readGameSettings().musicVolume, 100);
    assert.equal(readGameSettings().effectsVolume, defaults.effectsVolume);
    assert.equal(readGameSettings().hudScale, 125);
    assert.deepEqual(chosen, copy);
  });

  test('both music sources and radio stations survive reload', () => {
    memoryStorage();
    for (const musicSource of ['original', 'radio']) for (const radioStation of ['nightride', 'chillsynth']) {
      const chosen = {...defaults, musicSource, radioStation};
      saveGameSettings(chosen);
      assert.deepEqual(readGameSettings(), chosen);
    }
    assert.equal(normalizeGameSettings({...defaults, musicSource: 'unknown'}).musicSource, 'original');
    assert.equal(normalizeGameSettings({...defaults, radioStation: 'unknown'}).radioStation, 'nightride');
  });

  test('old settings acquire a source but preserve an explicit muted music volume', () => {
    const store = memoryStorage();
    store.values.set(GAME_SETTINGS_KEY, JSON.stringify({version: 1, quality: 'medium', musicVolume: 0}));
    assert.deepEqual(readGameSettings(), {...defaults, quality: 'medium', musicVolume: 0});
    const fresh = normalizeGameSettings({version: 1});
    assert.equal(fresh.musicVolume, 35);
    assert.equal(fresh.musicSource, 'original');
  });

  test('playback state is not persisted as an autoplay preference', () => {
    const store = memoryStorage();
    saveGameSettings({...defaults, playing: true, status: 'playing', autoplay: true});
    const saved = JSON.parse(store.values.get(GAME_SETTINGS_KEY));
    assert.equal('playing' in saved, false);
    assert.equal('status' in saved, false);
    assert.equal('autoplay' in saved, false);
  });

  test('privacy or quota errors do not prevent the settings screen from working', () => {
    Object.defineProperty(global, 'localStorage', {configurable: true, get() {throw new Error('SecurityError');}});
    assert.deepEqual(readGameSettings('high'), {...defaults, quality: 'high'});
    assert.doesNotThrow(() => saveGameSettings({...defaults, masterVolume: 0}));
    Object.defineProperty(global, 'localStorage', {configurable: true, value: {
      getItem() {return null;}, setItem() {throw new Error('QuotaExceededError');},
    }});
    assert.doesNotThrow(() => saveGameSettings(defaults));
    delete global.localStorage;
    assert.deepEqual(readGameSettings(), defaults);
    assert.doesNotThrow(() => saveGameSettings(defaults));
  });

  console.log(JSON.stringify({status: 'passed', scenarios: checks.length, checks}, null, 2));
} finally {
  if (originalStorage) Object.defineProperty(global, 'localStorage', originalStorage);
  else delete global.localStorage;
}
