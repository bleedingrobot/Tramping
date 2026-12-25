import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { covers, isLength, kindOfWalk, nearestWalks, unpack } = await import('../src/walks.js');
const { placeAt, placeWords } = await import('../src/whereabouts.js');
const { against } = await import('../src/pins.js');
const { measure } = await import('../src/analyse.js');
const { fromWorld, regionById, roomIn, sheetOf, toWorld } = await import('../src/geo.js');
const { badges, earned } = await import('../src/badges.js');
const { patchSvg } = await import('../src/look/patches.js');
const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const names = read('placenames'), raw = read('daywalks'), list = raw.map(unpack);

const LAKE = [-38.195, 176.332]; // the middle of Blue Lake, near Rotorua
test('a lake between the hut areas is called by its own name, with the town it is near', () => {
  assert.deepEqual(placeAt(names, ...LAKE, 5000), { name: 'Tikitapu / Blue Lake', near: 'Rotorua' });
  assert.equal(placeWords(placeAt(names, ...LAKE)), 'Tikitapu / Blue Lake, near Rotorua');
});
test('further out it is named after a town, and then not at all', () => {
  assert.equal(placeAt(names, ...LAKE, 50000).name, 'Rotorua');
  assert.equal(placeAt(names, ...LAKE, 400000), null);
  assert.equal(placeAt(null, ...LAKE), null);
});
test('places that are not on the map any more are left out', () => {
  const all = Object.values(names).flat().map((p) => p[0]);
  assert.ok(!all.includes('Lake Tikitapu (Blue Lake)'));
  assert.ok(all.length > 5000);
});
test('every day walk has what its page needs, and starts on its own line', () => {
  assert.ok(list.length > 1000);
  assert.equal(new Set(list.map((w) => w.link)).size, list.length);
  for (const w of list) {
    assert.ok(w.name && w.km > 0 && w.lines.length && w.lines.every((l) => l.length > 1), w.name);
    assert.ok(!w.h || w.h <= 12, w.name);
    assert.doesNotMatch(w.time ?? '', /[2-9] ?days/, w.name);
    assert.ok(w.lines.some((l) => against(l, w.lat, w.lon).m < 25), w.name);
  }
});
test('the walks nearest Blue Lake are the ones round it', () => {
  const near = nearestWalks(list, { lat: LAKE[0], lon: LAKE[1] }).slice(0, 4).map((x) => x.w.name);
  assert.ok(near.includes('Blue Lake Track') && near.includes('Tikitapu Nature Walk'), near.join());
  assert.ok(nearestWalks(list, { lat: LAKE[0], lon: LAKE[1] }, 'long').every((x) => isLength(x.w, 'long')));
});

const track = (pts, start = 1766700000, step = 60) => pts.map(([lat, lon], i) => [lat, lon, 300, start + i * step]);
const ring = Array.from({ length: 61 }, (_, i) => [-38.2 + 0.008 * Math.cos(i / 60 * 2 * Math.PI), 176.33 + 0.01 * Math.sin(i / 60 * 2 * Math.PI)]);
const day = (s) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(new Date(s * 1000));
const kind = (points, passes = []) => kindOfWalk(points, measure(points).km, passes, day);
test('a day walk is there and home in a day with no hut on the way', () => {
  assert.deepEqual(kind(track(ring)), { day: true, loop: true });
  assert.equal(kind(track(ring), [{ id: 'a' }]).day, false);
  assert.equal(kind(track(ring, 1766700000, 3600)).day, false, 'two and a half days');
  assert.equal(kind(track(ring.slice(0, 3))).day, false, 'a few steps');
  assert.equal(kind(ring.map((p) => [...p, null, null])).day, true, 'no times in the file');
});
test('there and back the same way is not a loop', () => {
  const out = Array.from({ length: 30 }, (_, i) => [-38.2 + i * 0.001, 176.33]);
  assert.equal(kind(track([...out, ...out.slice().reverse()])).loop, false);
});
test('a walk is walked once most of it is covered', () => {
  const walk = { lines: [ring] };
  assert.ok(covers(track(ring), walk));
  assert.ok(covers(track(ring.slice(0, 46)), walk));
  assert.ok(!covers(track(ring.slice(0, 30)), walk));
  assert.ok(!covers(track(ring.map(([a, b]) => [a + 0.05, b])), walk));
});
test('day walk badges count day walks only', () => {
  const stroll = { km: 6, climb: 100, date: '2026-01-05', area: 'near-rotorua', day: true, loop: true }, opt = { huts: [], visits: {} };
  const find = (tramps, id) => badges({ ...opt, tramps }).find((b) => b.id === id);
  assert.ok(earned(find([stroll], 'day-1')) && earned(find([stroll], 'day-loop')));
  assert.equal(find([{ ...stroll, day: false }], 'day-1').have, 0);
  assert.equal(find([{ ...stroll, day: false }], 'day-loop').have, 0);
  assert.equal(find([stroll], 'day-seasons').still, 'autumn, winter and spring');
  for (const b of badges(opt).filter((x) => x.family === 'day')) assert.doesNotMatch(patchSvg({ ...b, have: b.need }), /undefined|NaN/, b.id);
});
test('a place on a map goes there and back', () => {
  const r = regionById(sheetOf([LAKE])), { x, z } = toWorld(r, ...LAKE), p = fromWorld(r, x, z);
  assert.ok(Math.abs(p.lat - LAKE[0]) < 1e-6 && Math.abs(p.lon - LAKE[1]) < 1e-6);
  assert.ok(roomIn(r, p) > 0 && roomIn(r, { lat: -45, lon: 170 }) < 0);
});
