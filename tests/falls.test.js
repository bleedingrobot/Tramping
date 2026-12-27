import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/falls.json' with { type: 'json' };
import { byTrack, fallSign, inOrder, past, unpack } from '../src/falls.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import * as store from '../src/store.js';

const falls = list.map(unpack), named = (n) => falls.filter((f) => f.name === n);

test('every waterfall is on a map, with its own id and heights that make sense', () => {
  assert.ok(falls.length > 1500 && falls.filter((f) => !f.region).length < 10);
  assert.equal(new Set(falls.map((f) => f.key)).size, falls.length);
  for (const f of falls) {
    assert.match(f.key, /^\d{6}-\d{7,9}$/);
    assert.ok(f.region === null || (MAPS.some((r) => r.id === f.region) && onMap(f.region, f.lat, f.lon)), f.key);
    assert.ok(!/rapid/i.test(f.name), f.name);
    assert.ok(f.drops.every((d, i) => d > 0 && d < 1000 && (!i || d <= f.drops[i - 1])), f.key);
    assert.ok((f.region ? f.alt >= 0 && f.alt < 3000 : f.alt === null) && (!f.track || f.track.m <= 2000), f.key);
  }
});
test('well-known waterfalls are where they should be, once each', () => {
  for (const [name, lat, lon] of [['Dawson Falls', -39.3243, 174.1022], ['Taranaki Falls', -39.2005, 175.5623], ['Sutherland Falls', -44.8, 167.73]]) {
    const [f, more] = named(name);
    assert.ok(f && !more, name);
    assert.ok(distance(f.lat, f.lon, lat, lon) < 1500, `${name} is at ${f.lat}, ${f.lon}`);
  }
  assert.ok(byTrack(named('Dawson Falls')[0]));
});
test('named ones come first by name, then the highest', () => {
  const some = [{ name: '', drops: [10] }, { name: 'B', drops: [] }, { name: '', drops: [90] }, { name: 'A', drops: [1] }].sort(inOrder);
  assert.deepEqual(some.map((f) => f.name || f.drops[0]), ['A', 'B', 90, 10]);
});
test('a recorded tramp goes past a waterfall within 100 m of it, the earliest first', () => {
  const f = { lat: -41, lon: 175 }, line = (off, date) => ({ date, points: [[-41 + off, 174.99], [-41 + off, 175.01]] });
  const got = past(f, [line(0.0005, '2026-02-01'), line(0.0012, '2025-01-01'), line(-0.0005, '2025-06-01')]);
  assert.deepEqual(got.map((x) => x.t.date), ['2025-06-01', '2026-02-01']);
  assert.ok(Math.abs(got[0].m - 55.7) < 1);
});
test('visits are backed up, restored and synced, and show on the sign', () => {
  const f = falls[0], key = f.key;
  assert.ok(!fallSign(f).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', falls: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).falls, 1);
  assert.deepEqual(store.state.falls, { [key]: { date: '2026-12-27' } });
  assert.ok(fallSign(f).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`fall/${key}`]);
  assert.equal(store.applyItem({ kind: 'fall', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.falls, {});
  assert.equal(store.applyItem({ kind: 'fall', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.falls, { [key]: { date: '' } });
});
test('a photo keeps the waterfall it is of when it syncs, and nothing that is not one', () => {
  const photo = (fall) => ({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', fall }, edited: 20 });
  store.state.sync = {}; store.state.photos = [];
  store.applyItem(photo(falls[0].key), new Set());
  assert.equal(store.state.photos[0].fall, falls[0].key);
  store.state.sync = {}; store.state.photos = [];
  store.applyItem(photo('<b>'), new Set());
  assert.equal('fall' in store.state.photos[0], false);
});
