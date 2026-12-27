import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/relics.json' with { type: 'json' };
import { inOrder, KINDS, relicSign, unpack } from '../src/relics.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import * as store from '../src/store.js';

const relics = list.map(unpack), named = (n) => relics.filter((d) => d.name === n);

test('every old tramway and mine has a name, a kind and its own id, and is on a map', () => {
  for (const kind of Object.keys(KINDS)) assert.ok(relics.filter((d) => d.kind === kind).length > 30, kind);
  assert.equal(new Set(relics.map((d) => d.key)).size, relics.length);
  for (const d of relics) {
    assert.match(d.key, /^\d{6}-\d{7,9}$/);
    assert.ok(d.name && KINDS[d.kind], d.key);
    assert.ok(d.region === null || (MAPS.some((r) => r.id === d.region) && onMap(d.region, d.lat, d.lon)), d.name);
    assert.ok((d.region ? d.alt >= 0 && d.alt < 3000 : d.alt === null) && (!d.track || d.track.m <= 2000), d.name);
  }
});
test('nearly all have a story, and it says where it came from', () => {
  assert.ok(relics.filter((d) => d.about).length > 120);
  for (const d of relics) for (const [who, link] of d.sources) assert.ok(who && link.startsWith('https://'), d.name);
  for (const d of relics.filter((x) => x.about && !x.sources.length)) assert.match(d.about, /map|sign/i, d.name);
});
test('well-known ones are where they should be, once each', () => {
  for (const [name, lat, lon] of [['Waiotauru mill and Sheridan Creek tramway', -40.888, 175.214], ['Ongarue Spiral', -38.707, 175.365], ['Victoria battery', -37.412, 175.774], ['Denniston Incline', -41.738, 171.796], ['Port Craig mill', -46.219, 167.362]]) {
    const [d, more] = named(name);
    assert.ok(d && !more, name);
    assert.ok(distance(d.lat, d.lon, lat, lon) < 500, `${name} is at ${d.lat}, ${d.lon}`);
  }
});
test('places closed as poisoned, and Pike River, are not offered', () => {
  assert.ok(!relics.some((d) => /pike river|snowy|puhipuhi|asbestos/i.test(d.name)));
});
test('ones with a story come first, by name', () => {
  assert.deepEqual([{ name: 'A', about: '' }, { name: 'C', about: 'x' }, { name: 'B', about: 'x' }].sort(inOrder).map((d) => d.name), ['B', 'C', 'A']);
});
test('visits and photos are backed up, restored and synced, and show on the sign', () => {
  const d = relics[0], key = d.key;
  assert.ok(!relicSign(d).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', relics: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).relics, 1);
  assert.deepEqual(store.state.relics, { [key]: { date: '2026-12-27' } });
  assert.ok(relicSign(d).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`relic/${key}`]);
  assert.equal(store.applyItem({ kind: 'relic', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.relics, {});
  assert.equal(store.applyItem({ kind: 'relic', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.relics, { [key]: { date: '' } });
  const photo = (relic) => ({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', relic }, edited: 20 });
  for (const [given, kept] of [[key, true], ['<b>', false]]) {
    store.state.sync = {}; store.state.photos = [];
    store.applyItem(photo(given), new Set());
    assert.equal('relic' in store.state.photos[0], kept);
  }
});
