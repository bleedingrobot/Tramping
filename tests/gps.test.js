import test from 'node:test';
import assert from 'node:assert/strict';
import { createGps } from '../src/gps.js';

function setUp() {
  const log = { fixes: [], state: null, cleared: 0 };
  const geo = { watchPosition(ok, bad) { log.ok = (lat, lon, more) => ok({ coords: { latitude: lat, longitude: lon, accuracy: 10, speed: null, heading: null, ...more } }); log.bad = (code) => bad({ code }); return 7; }, clearWatch() { log.cleared++; } };
  return { log, gps: createGps({ geo, onFix: (fix, go) => log.fixes.push([fix, go]), onState: (s) => { log.state = s; } }) };
}

test('the location button finds you, lets go when the map is moved, comes back, then stops', () => {
  const { log, gps } = setUp();
  gps.press();
  assert.deepEqual(log.state, { on: true, follow: true, error: '' });
  log.ok(-40.8, 175.4); log.ok(-40.81, 175.4, { speed: 1.2, heading: 90 });
  assert.deepEqual(log.fixes.map((f) => f[1]), [true, false]); // travels there once, then keeps up
  assert.equal(log.fixes[1][0].heading, 90);
  gps.loose();
  assert.deepEqual(log.state, { on: true, follow: false, error: '' });
  gps.press();
  assert.equal(log.fixes.at(-1)[1], true);
  gps.press();
  assert.equal(log.state.on, false);
  assert.equal(log.cleared, 1);
  assert.equal(log.fixes.at(-1)[0], null);
});

test('the location button says why there is no position', () => {
  const a = setUp();
  a.gps.press(); a.log.bad(3);
  assert.match(a.log.state.error, /few minutes/);
  assert.equal(a.log.state.on, true); // still trying
  a.log.bad(1);
  assert.equal(a.log.state.on, false);
  assert.match(a.log.state.error, /Allow location/);
  const b = setUp();
  b.gps.press(); b.log.ok(51.5, -0.1);
  assert.match(b.log.state.error, /outside New Zealand/);
  assert.equal(b.log.fixes[0][1], false); // the map stays where it is
});
