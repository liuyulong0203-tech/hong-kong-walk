const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules/typescript'));
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText, filename);
const T = require('three');
const {createWeather} = require('../app/weather.ts');
const descriptors = Object.fromEntries(['performance', 'document'].map(key => [key, Object.getOwnPropertyDescriptor(global, key)]));
let now = 0;
Object.defineProperty(global, 'performance', {configurable: true, value: {now: () => now}});
Object.defineProperty(global, 'document', {configurable: true, value: {createElement: () => ({style: {}, hidden: false, textContent: '', removed: false, remove() {this.removed = true;}})}});
const results = [];
function test(name, run) {run(); results.push(name);}
function setup() {
  now = 0;
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(), sun = new T.DirectionalLight();
  const ambient = new T.HemisphereLight();
  scene.add(sun, ambient);scene.fog = new T.Fog(0xffffff, 1, 10000);
  const host = {children: [], appendChild(node) {this.children.push(node);}};
  const renderer = {clearColor: new T.Color(), setClearColor(color) {this.clearColor.copy(color);}};
  const weather = createWeather(scene, renderer, camera, sun, host);
  return {weather, scene, camera, sun, ambient, renderer, badge: host.children[0], sky: scene.getObjectByName('Weather_sky')};
}
function close(actual, expected) {assert(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);}

// Execute the actual world entry handlers with only their unrelated scene work
// stubbed out. This covers the UI preset guard and startExperience clock resume
// without constructing a renderer, downloading city data or requiring a GPU.
const worldFile = path.join(root, 'app/world.ts');
const worldSource = fs.readFileSync(worldFile, 'utf8');
const worldAst = ts.createSourceFile(worldFile, worldSource, ts.ScriptTarget.Latest, true);
function worldFunction(name) {
  let found;
  function visit(node) {
    if (ts.isFunctionDeclaration(node) && node.name?.text === name) found = node.getText(worldAst);
    ts.forEachChild(node, visit);
  }
  visit(worldAst);
  assert(found, `world handler ${name} exists`);
  return ts.transpileModule(found, {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;
}
const worldHandlers = ['setOpening', 'setPresentation', 'startExperience'].map(worldFunction).join('\n');
const makeWorldControls = new Function('weather', 'camera', 'sun', `
  let opening=false,interfaceOpen=false,mapOpen=false,shadowX=0;
  const presentation={quality:'auto',time:'dusk',motion:true},gameSettings={};
  const noop=()=>{},architecture={active:false},setArchitectureMode=noop,leaveDistrict=noop,setMode=noop,setMapOpen=noop;
  const waterPlay={stop:noop},pistolPlay={stop:noop},toys={exit:noop},keys=new Set();
  const player={setInputEnabled:noop,resetPose:noop,root:{visible:true}},updateOpeningCamera=noop,setGameSettings=noop,glazing={invalidate:noop};
  const visitHendersonLevel=noop,visit=noop,seedStarterPickup=noop;
  ${worldHandlers}
  return {setOpening,setPresentation,startExperience};
`);

try {
  test('saved night preference survives browser restoration and reaches the world time selector', () => {
    const file = path.join(root, 'app/opening-screen.tsx'), source = fs.readFileSync(file, 'utf8');
    const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const names = new Set(['DEFAULT_OPENING_PREFERENCES', 'OPENING_PREFERENCES_KEY']);
    const declarations = ast.statements.filter(node =>
      ts.isFunctionDeclaration(node) && node.name?.text === 'readOpeningPreferences' ||
      ts.isVariableStatement(node) && node.declarationList.declarations.some(declaration => names.has(declaration.name.getText(ast))));
    assert.equal(declarations.length, 3);
    const plain = declarations.map(node => node.getText(ast).replace(/^export\s+/, '')).join('\n');
    const script = ts.transpileModule(plain, {compilerOptions: {target: ts.ScriptTarget.ES2022}}).outputText;
    const values = new Map(), storage = {getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value)};
    const preferences = new Function('localStorage', 'matchMedia', script + '\nreturn {readOpeningPreferences,DEFAULT_OPENING_PREFERENCES,OPENING_PREFERENCES_KEY};')(storage, () => ({matches:false}));
    storage.setItem(preferences.OPENING_PREFERENCES_KEY, JSON.stringify({...preferences.DEFAULT_OPENING_PREFERENCES, time:'night'}));
    const restored = preferences.readOpeningPreferences();
    assert.equal(restored.time, 'night');
    const {weather, camera, sun} = setup();
    const controls = makeWorldControls(weather, camera, sun);
    controls.setPresentation({time: restored.time});controls.setOpening(true);weather.update();
    assert.equal(weather.snapshot().time, '21:00');
    assert.equal(weather.nightFactor, 1);
    weather.dispose();
  });

  test('opening preview freezes each selected departure time and resumes when the experience starts', () => {
    for (const [choice, hour, time] of [['day',13,'13:00'],['dusk',17.5,'17:30'],['night',21,'21:00']]) {
      const {weather, badge, camera, sun} = setup();
      const controls = makeWorldControls(weather, camera, sun);
      controls.setPresentation({time: choice});
      controls.setOpening(true);
      now = 120000;
      weather.update();
      close(weather.snapshot().hour, hour);
      assert.equal(weather.snapshot().time, time);
      assert(badge.textContent.startsWith(time + ' · '));
      controls.startExperience('henderson');
      now += 5000;
      weather.update();
      close(weather.snapshot().minutes, hour * 60 + 5);
      assert.equal(weather.snapshot().paused, false);
      weather.dispose();
    }
  });

  test('weather updates advance five minutes through a five-second frame gap, independently of climate delta capping', () => {
    const {weather, badge} = setup();
    weather.setDusk(false);
    weather.update();
    now = 5000;
    weather.update();
    assert.equal(weather.snapshot().time, '13:05');
    assert(badge.textContent.startsWith('13:05 · '));
    now = 24 * 60 * 1000;
    weather.update();
    assert.equal(weather.snapshot().time, '13:00');
    assert.equal(weather.snapshot().day, 2);
    weather.dispose();
  });

  test('daylight, sky uniforms, night factor, weather label and displayed time share the selected clock', () => {
    const {weather, sky, sun, ambient, badge} = setup();
    weather.setDusk(false);
    weather.update();
    const noonSun = sun.intensity, noonAmbient = ambient.intensity;
    assert.equal(weather.nightFactor, 0);
    assert(sky.material.uniforms.light.value > .9);
    weather.setHour(21);
    weather.update();
    assert.equal(weather.snapshot().time, '21:00');
    assert.equal(weather.nightFactor, 1);
    assert.equal(weather.snapshot().nightFactor, weather.nightFactor);
    assert.equal(sky.material.uniforms.light.value, 0);
    assert(sun.intensity < noonSun);
    assert(ambient.intensity < noonAmbient);
    assert(ambient.intensity >= .90,'unlit spaces between street lamps must remain readable');
    assert(sun.intensity >= .25,'the existing sun supplies a soft night key without another light');
    assert(ambient.groundColor.r > .04 && ambient.groundColor.b > .1,'night ground bounce must not crush paving into black');
    assert(badge.textContent.startsWith('21:00 · 夜间 · '));
    weather.setHour(18.5);weather.update();
    close(weather.nightFactor, .5);
    weather.setHour(6.25);weather.update();
    close(weather.nightFactor, .5);
    weather.setHour(7);weather.update();
    assert.equal(weather.nightFactor, 0);
    weather.dispose();
  });

  test('switching to an architecture scene freezes weather time until the scene is enabled again', () => {
    const {weather, sky, badge} = setup();
    weather.setDusk(false);
    now = 1000;weather.update();
    weather.setEnabled(false);
    now = 61000;weather.update();
    assert.equal(weather.snapshot().time, '13:01');
    assert.equal(sky.visible, false);
    assert.equal(badge.hidden, true);
    weather.setEnabled(true);
    now = 62000;weather.update();
    assert.equal(weather.snapshot().time, '13:02');
    assert.equal(sky.visible, true);
    assert.equal(badge.hidden, false);
    weather.dispose();
  });

  test('weather clock disposal removes its UI and scene objects', () => {
    const {weather, scene, badge} = setup();
    weather.dispose();
    assert.equal(badge.removed, true);
    for (const name of ['Weather_sky','Weather_rain','Weather_snow']) assert.equal(scene.getObjectByName(name), undefined);
  });
} finally {
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (descriptor) Object.defineProperty(global, key, descriptor);
    else delete global[key];
  }
}
console.log(JSON.stringify({status: 'passed', checks: results.length, cases: results}));
