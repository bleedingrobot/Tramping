import test from 'node:test';
import assert from 'node:assert/strict';
import { gridRef, sheetAt, toNztm, wayTo } from '../src/gridref.js';
import { better, checked, helpText, placeWords, sources, topics } from '../src/sos.js';
import { plans, scene } from '../src/look/rescue.js';
import huts from '../src/data/huts.json' with { type: 'json' };

// The same huts in both systems, as the Department of Conservation's map server gives them.
const PAIRS = [
  ['Cape Brett Hut', -35.17268948, 174.331011765, 1721205, 6106995], ['Middle Hill Hut', -39.227480738, 176.425297084, 1895686, 5652386],
  ['Te Matawai Hut', -40.737541984, 175.398660523, 1802538, 5487610], ['Maungahuka Hut', -40.912270757, 175.333966149, 1796558, 5468359],
  ['Mcintosh Hut', -44.831660953, 168.456396494, 1240845, 5025699], ['Mason Bay Hut', -46.926519246, 167.780333824, 1202665, 4789763],
];
test('positions turn into the same map numbers as DOC gives', () => {
  for (const [name, lat, lon, e, n] of PAIRS) { const at = toNztm(lat, lon); assert.ok(Math.hypot(at.e - e, at.n - n) < 0.01, `${name}: ${at.e}, ${at.n}`); }
});
test('a grid reference names the Topo50 map and the place on it', () => {
  assert.deepEqual(gridRef(-40.542412234, 175.60718959), { sheet: 'BN34', east: '208', north: '088' }); // North Mangahao Bivvy, as trampers give it
  assert.equal(sheetAt(1564000, 5178001), 'BX24'); // checked against LINZ's own calculator, like the next
  assert.equal(sheetAt(988000 + 24000 * 27, 6234000 - 36000 * 20 - 1), 'BN27');
  for (const h of huts) assert.ok(gridRef(h.lat, h.lon), h.name);
  assert.equal(gridRef(-41, 160), null); // the Tasman Sea
  assert.equal(gridRef(-43.95, -176.55), null); // the Chathams have a grid of their own
  assert.equal(gridRef(51.5, 0), null);
});
test('the place is told from the nearest hut', () => {
  const hut = { name: 'Test Hut', lat: -40.9, lon: 175.4 };
  assert.equal(wayTo(-40.9, 175.4, -40.89, 175.4), 'north');
  assert.equal(wayTo(-40.9, 175.4, -40.91, 175.387), 'south-west');
  assert.match(placeWords({ lat: -40.89, lon: 175.4 }, [hut]).near, /^1\.1 km north of Test Hut/);
  assert.equal(placeWords({ lat: -40.9001, lon: 175.4 }, [hut]).near, 'At Test Hut');
  assert.equal(placeWords({ lat: -36, lon: 175.4 }, [hut]).near, '');
  const text = helpText({ lat: -40.89, lon: 175.4, accuracy: 12, at: Date.now() }, [hut]);
  assert.match(text, /call 111, ask for Police/);
  assert.match(text, /BP33 \d{3} \d{3}|BP34 \d{3} \d{3}/);
  assert.match(text, /-40\.89000, 175\.40000/);
});
test('a wild jump under trees does not replace a good position', () => {
  const good = { accuracy: 12, at: 1000 };
  assert.equal(better(null, { accuracy: 900, at: 1 }), true);
  assert.equal(better(good, { accuracy: 400, at: 11000 }), false);
  assert.equal(better(good, { accuracy: 20, at: 11000 }), true);
  assert.equal(better(good, { accuracy: 400, at: 90000 }), true); // the good one is too old by then
});
test('every piece of advice names where it came from, and every picture exists', () => {
  assert.match(checked, /^\d{4}-\d\d-\d\d$/);
  const used = new Set();
  for (const t of topics) {
    assert.ok(scene(t.id), t.id);
    for (const p of t.parts) {
      assert.ok(p.from.length, `${t.id}: ${p.h}`);
      for (const s of p.from) { assert.ok(sources[s], s); used.add(s); }
      if (p.picture) assert.ok(plans[p.picture], p.picture);
      for (const line of [p.text, p.after, ...(p.steps ?? []), ...(p.points ?? [])].filter(Boolean)) assert.equal(line.split('**').length % 2, 1, line);
    }
  }
  assert.deepEqual(Object.keys(sources).filter((s) => !used.has(s)), []);
});
