import test, { mock } from 'node:test';
import assert from 'node:assert/strict';

const box = new Map();
globalThis.localStorage = { getItem: (k) => box.get(k) ?? null, setItem: (k, v) => box.set(k, v) };
const { advise, low, setLow, still, watchBattery } = await import('../src/low.js');
const { createGps } = await import('../src/gps.js');

test('the mode is offered at 20%, never while charging or already on, and not again until the battery has been charged', () => {
  assert.equal(advise({ level: 0.21, charging: false }, { on: false, asked: false }), '');
  assert.equal(advise({ level: 0.2, charging: false }, { on: false, asked: false }), 'offer');
  assert.equal(advise({ level: 0.1, charging: true }, { on: false, asked: false }), '');
  assert.equal(advise({ level: 0.1, charging: false }, { on: true, asked: false }), '');
  assert.equal(advise({ level: 0.1, charging: false }, { on: false, asked: true }), '');
  assert.equal(advise({ level: 0.5, charging: true }, { on: false, asked: true }), 'forget');
});
test('an offer made at a bad time is made again, and the mode never turns itself on', async () => {
  const battery = Object.assign(new EventTarget(), { level: 0.5, charging: false }), asked = [];
  let busy = true;
  await watchBattery((level) => { asked.push(level); return !busy; }, { getBattery: async () => battery });
  const drop = (level) => { battery.level = level; battery.dispatchEvent(new Event('levelchange')); };
  drop(0.2); busy = false; drop(0.19); drop(0.18);
  assert.deepEqual(asked, [0.2, 0.19]);
  assert.equal(low.on, false);
  await watchBattery(() => assert.fail(), {}); // browsers that say nothing about the battery
});
test('the choice is kept on the device', () => {
  setLow({ on: true });
  assert.equal(still(), true);
  assert.deepEqual(JSON.parse(box.get('lowbattery')), { on: true, dark: true });
  setLow({ on: false });
  assert.equal(still(), false);
});

function setUp() {
  mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1e12 });
  const log = { open: 0, looks: 0, seen: true, fixes: [] };
  const geo = { watchPosition(ok) { log.open++; log.looks++; log.ok = (accuracy) => ok({ coords: { latitude: -41.29, longitude: 174.78, accuracy, speed: null, heading: null }, timestamp: Date.now() }); return log.looks; }, clearWatch() { log.open--; } };
  const gps = createGps({ geo, inView: () => log.seen, onFix: (f) => log.fixes.push(f), onState() {} });
  gps.save(true); gps.press();
  return { log, gps };
}
test('saving power, the receiver rests between looks and waits while the map is out of sight', (t) => {
  t.after(() => mock.timers.reset());
  const { log, gps } = setUp();
  log.ok(400); // a rough first position shows, and it keeps looking
  assert.deepEqual([log.open, log.fixes.length], [1, 1]);
  log.ok(12);
  assert.equal(log.open, 0);
  mock.timers.tick(119000); assert.equal(log.looks, 1);
  mock.timers.tick(1000); assert.equal(log.looks, 2);
  log.ok(12); log.seen = false;
  mock.timers.tick(600000); assert.equal(log.looks, 2);
  log.seen = true; gps.wake(); assert.equal(log.looks, 3);
  gps.hide(); assert.equal(log.open, 0); // the phone was put away in the middle of a look
  gps.wake(); assert.equal(log.looks, 4);
  log.ok(12); gps.now(); assert.equal(log.looks, 5);
  gps.press(); assert.equal(log.open, 0);
  mock.timers.tick(600000); assert.equal(log.looks, 5);
});
test('under trees a look settles for the best it can get, or gives up until the next one', (t) => {
  t.after(() => mock.timers.reset());
  const { log, gps } = setUp();
  log.ok(80); mock.timers.tick(20000);
  assert.equal(log.open, 0);
  mock.timers.tick(100000); assert.equal(log.looks, 2);
  mock.timers.tick(90000); assert.equal(log.open, 0);
  gps.save(false); // back to following all the time
  log.ok(5); mock.timers.tick(600000);
  assert.deepEqual([log.open, log.looks], [1, 3]);
});
