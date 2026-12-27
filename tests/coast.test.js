import test from 'node:test';
import assert from 'node:assert/strict';
import crossings from '../src/data/crossings.json' with { type: 'json' };
import list from '../src/data/coast.json' with { type: 'json' };
import { coastSign, inOrder, SEE, title, unpack } from '../src/coast.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import * as store from '../src/store.js';

const places = list.map(unpack), find = (key) => places.find((c) => c.key === key);

test('every lighthouse and shipwreck has its own id, and is on a map or says it is on none', () => {
  assert.ok(places.filter((c) => c.light).length > 60 && places.filter((c) => !c.light).length > 45);
  assert.equal(new Set(places.map((c) => c.key)).size, places.length);
  for (const c of places) {
    assert.match(c.key, /^[a-z0-9-]{3,60}$/);
    assert.ok(['light', 'wreck'].includes(c.kind), c.key);
    assert.ok(c.region === null || (MAPS.some((r) => r.id === c.region) && onMap(c.region, c.lat, c.lon)), c.key);
    assert.ok(!c.track || c.track.m <= 2000, c.key);
  }
});
test('every story has a name and says where it came from', () => {
  for (const c of places) {
    assert.ok(!c.story.length || (c.name && c.sources.length), c.key);
    for (const [name, url] of c.sources) assert.ok(name && url.startsWith('https://'), c.key);
    assert.ok(!c.see || SEE[c.see], c.key);
    assert.ok(!c.cross || crossings.some((x) => x.id === c.cross), c.key);
    assert.ok(!c.out || !c.lit || parseInt(c.out) > c.lit, c.key);
    assert.ok(!c.alone || c.alone > c.lit, c.key);
  }
});
test('well-known ones are where they should be', () => {
  for (const [key, lat, lon] of [['cape-reinga', -34.4267, 172.6775], ['pencarrow', -41.359, 174.85], ['nugget-point', -46.448, 169.817], ['tararua', -46.667, 168.862], ['hydrabad', -40.5636, 175.1897]]) {
    const c = find(key);
    assert.ok(c && distance(c.lat, c.lon, lat, lon) < 400, key);
  }
});
test('LINZ\'s two wrecks far up hills are left out, as they can\'t be ships', () => {
  assert.ok(!places.some((c) => distance(c.lat, c.lon, -40.84024, 175.39808) < 1000 || distance(c.lat, c.lon, -41.32584, 174.17995) < 1000));
});
test('named ones come first, by name', () => {
  assert.deepEqual([{ name: '', lat: -41 }, { name: 'B' }, { name: 'A' }].sort(inOrder).map(title), ['A', 'B', 'Shipwreck with no name']);
});
test('visits and photos are backed up, restored and synced, and show on the sign', () => {
  const c = find('cape-palliser'), key = c.key;
  assert.ok(!coastSign(c).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', coast: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).coast, 1);
  assert.deepEqual(store.state.coast, { [key]: { date: '2026-12-27' } });
  assert.ok(coastSign(c).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`coast/${key}`]);
  assert.equal(store.applyItem({ kind: 'coast', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.coast, {});
  assert.equal(store.applyItem({ kind: 'coast', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.coast, { [key]: { date: '' } });
  const photo = (coast) => ({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', coast }, edited: 20 });
  store.state.sync = {}; store.state.photos = [];
  store.applyItem(photo(key), new Set());
  assert.equal(store.state.photos[0].coast, key);
  store.state.sync = {}; store.state.photos = [];
  store.applyItem(photo('<b>'), new Set());
  assert.equal('coast' in store.state.photos[0], false);
});
