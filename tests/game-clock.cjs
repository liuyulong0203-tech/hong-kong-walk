const fs = require('fs');
const path = require('path');
const assert = require('assert/strict');
const root = path.resolve(__dirname, '..');
const ts = require(path.join(root, 'node_modules/typescript'));
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
  compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
}).outputText, filename);
const {createGameClock, dayNightAt, REAL_MS_PER_GAME_MINUTE} = require('../app/game-clock.ts');
const checks = [];
function test(name, run) {run(); checks.push(name);}
const close = (actual, expected) => assert(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`);

test('60 FPS, 30 FPS and irregular callbacks have identical elapsed time', () => {
  const start = 123456.75, duration = 123456;
  const expected = createGameClock({hour: 13, now: start}).advance(start + duration);
  for (const fps of [60, 30]) {
    const clock = createGameClock({hour: 13, now: start});
    for (let i = 1; i * 1000 / fps < duration; i++) clock.advance(start + i * 1000 / fps);
    assert.deepEqual(clock.advance(start + duration), expected);
  }
  const clock = createGameClock({hour: 13, now: start});
  const gaps = [1, 16.7, 9, 82, 4000, 27.3, 300, 33];
  for (let elapsed = 0, i = 0; elapsed < duration; i++) {
    elapsed = Math.min(duration, elapsed + gaps[i % gaps.length]);
    clock.advance(start + elapsed);
  }
  assert.deepEqual(clock.snapshot(), expected);
  close(expected.minutes, 13 * 60 + duration / 1000);
});

test('a five-second stalled frame advances five game minutes without a delta cap', () => {
  const clock = createGameClock({hour: 13, now: 30});
  assert.equal(clock.advance(1030).time, '13:01');
  assert.equal(clock.advance(6030).time, '13:06');
  assert.equal(REAL_MS_PER_GAME_MINUTE, 1000);
});

test('pause captures elapsed fractions and resume discards all paused wall time', () => {
  const clock = createGameClock({hour: 13, now: 0});
  close(clock.setPaused(true, 1500).minutes, 781.5);
  assert.equal(clock.snapshot().paused, true);
  const paused = clock.snapshot();
  assert.deepEqual(clock.advance(500000), paused);
  close(clock.setPaused(true, 700000).minutes, 781.5);
  close(clock.setPaused(false, 900000).minutes, 781.5);
  assert.equal(clock.advance(900500).time, '13:02');
  assert.equal(clock.setPaused(false, 901500).time, '13:03');
  assert.equal(clock.snapshot().paused, false);
});

test('24 real minutes make a whole day and long gaps can cross multiple midnights', () => {
  const clock = createGameClock({hour: 23 + 59 / 60, now: 0, day: 8});
  assert.equal(clock.advance(999).time, '23:59');
  assert.equal(clock.snapshot().day, 8);
  assert.equal(clock.advance(1000).time, '00:00');
  assert.equal(clock.snapshot().day, 9);
  assert.equal(clock.advance(24 * 60 * 1000).time, '23:59');
  assert.equal(clock.snapshot().day, 9);
  assert.equal(clock.advance(3 * 24 * 60 * 1000 + 1000).time, '00:00');
  assert.equal(clock.snapshot().day, 12);
});

test('time selection rebases immediately and preserves date and pause state', () => {
  const clock = createGameClock({hour: 23.5, now: 0});
  assert.equal(clock.setHour(6.25, 60000).day, 2);
  assert.equal(clock.snapshot().time, '06:15');
  assert.equal(clock.advance(61000).time, '06:16');
  clock.setPaused(true, 61000);
  assert.equal(clock.setHour(18.5, 1000000).time, '18:30');
  assert.equal(clock.snapshot().paused, true);
  assert.equal(clock.snapshot().day, 2);
  clock.setPaused(false, 2000000);
  assert.equal(clock.advance(2001000).time, '18:31');
  assert.equal(clock.setHour(24, 2001000).time, '00:00');
  assert.equal(clock.snapshot().day, 2);
  assert.equal(clock.setHour(-.5, 2001000).time, '23:30');
});

test('rebase changes timestamp origin without advancing or resetting game time', () => {
  const clock = createGameClock({hour: 13, now: 100000});
  clock.advance(101250);
  const previous = clock.snapshot();
  assert.deepEqual(clock.rebase(0), previous);
  close(clock.advance(750).minutes, 782);
  const latest = clock.snapshot();
  assert.deepEqual(clock.advance(250), latest);
  close(clock.advance(1000).minutes, 782.25);
});

test('minute formatting handles binary rounding without displaying the next minute early', () => {
  assert.equal(createGameClock({hour: 13 + 1 / 60, now: 0}).snapshot().time, '13:01');
  assert.equal(createGameClock({hour: 23 + 59 / 60, now: 0}).snapshot().time, '23:59');
  const clock = createGameClock({hour: 13, now: 0});
  assert.equal(clock.advance(999.9999).time, '13:00');
  assert.equal(clock.advance(1000).time, '13:01');
  assert.equal(clock.advance(1000.0001).time, '13:01');
  const midnight = createGameClock({hour: 23 + 59 / 60, now: 0});
  assert.equal(midnight.advance(999.9999).time, '23:59');
  assert.equal(midnight.snapshot().day, 1);
  assert.equal(midnight.advance(1000).time, '00:00');
  assert.equal(midnight.snapshot().day, 2);
  assert.equal(createGameClock({hour: -0, now: 0}).snapshot().time, '00:00');
});

test('night-light factors match fade boundaries and are smooth and monotonic', () => {
  for (const [hour, expected] of [[0,1],[5.5,1],[6.25,.5],[7,0],[13,0],[18,0],[18.5,.5],[19,1],[23.99,1]]) close(dayNightAt(hour), expected);
  for (const hour of [0, 5.5, 6.25, 7, 18, 18.5, 19]) {
    close(dayNightAt(hour), dayNightAt(hour + 24));
    close(dayNightAt(hour), dayNightAt(hour - 24));
  }
  let dawn = 1, dusk = 0;
  for (let i = 0; i <= 100; i++) {
    const nextDawn = dayNightAt(5.5 + 1.5 * i / 100), nextDusk = dayNightAt(18 + i / 100);
    assert(nextDawn >= 0 && nextDawn <= dawn);
    assert(nextDusk <= 1 && nextDusk >= dusk);
    dawn = nextDawn; dusk = nextDusk;
  }
  for (const edge of [5.5, 7, 18, 19]) assert(Math.abs(dayNightAt(edge + .00001) - dayNightAt(edge - .00001)) < 1e-8, 'fade has no abrupt boundary');
});

test('snapshots are independent and invalid timestamps cannot corrupt a running clock', () => {
  const clock = createGameClock({hour: 13, now: 0});
  clock.snapshot().day = 999;
  assert.equal(clock.snapshot().day, 1);
  for (const value of [NaN, Infinity, -Infinity]) {
    assert.throws(() => clock.advance(value), RangeError);
    assert.throws(() => clock.rebase(value), RangeError);
    assert.throws(() => clock.setHour(value, 0), RangeError);
    assert.throws(() => dayNightAt(value), RangeError);
  }
  assert.equal(clock.advance(1000).time, '13:01');
  assert.throws(() => createGameClock({now: 0, day: 0}), RangeError);
});

console.log(JSON.stringify({status: 'passed', checks: checks.length, cases: checks}));
