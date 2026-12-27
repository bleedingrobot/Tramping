import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/trees.json' with { type: 'json' };
import plants from '../src/data/plants.json' with { type: 'json' };
import { around, heightPicture, treeSign, trunkPicture, unpack } from '../src/trees.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import * as store from '../src/store.js';

const trees = list.map(unpack), named = (n) => trees.filter((t) => t.name === n);

test('every tree is on a map, with its own id, a way there, a story and where that comes from', () => {
  assert.ok(trees.length >= 50);
  assert.equal(new Set(trees.map((t) => t.key)).size, trees.length);
  const guide = new Set(plants.map((p) => p.id));
  for (const t of trees) {
    assert.match(t.key, /^[a-z0-9-]{2,40}$/);
    assert.ok(MAPS.some((r) => r.id === t.region) && onMap(t.region, t.lat, t.lon) && t.alt >= 0 && t.alt < 1500, t.key);
    assert.ok(t.name && t.kind && t.way && t.story.length && t.sources.length, t.key);
    assert.ok(t.sources.every(([name, url]) => name && url.startsWith('https://')), t.key);
    assert.ok(['open', 'closed', 'private', 'rough'].includes(t.access) && ['register', 'osm', 'overture', 'track', 'near'].includes(t.place), t.key);
    assert.ok(!t.plant || guide.has(t.plant), t.key);
    assert.ok((!t.height || (t.height > 5 && t.height < 90)) && (!t.girth || (t.girth > 1 && t.girth < 25)), t.key);
    assert.ok(!/[—–]/.test([t.way, ...t.story].join('')), t.key);
  }
});
test('well-known trees are where they should be, once each', () => {
  for (const [name, lat, lon] of [['Tāne Mahuta', -35.601, 173.527], ['Moko', -41.266, 174.752], ['Pouakani', -38.467, 175.619]]) {
    const [t, more] = named(name);
    assert.ok(t && !more, name);
    assert.ok(distance(t.lat, t.lon, lat, lon) < 200, name);
  }
});
test('trees that can\'t be reached say so', () => {
  assert.equal(named('Yakas')[0].access, 'closed');
  for (const n of ['The Walking Tree', 'The Chook Tree']) assert.equal(named(n)[0].access, 'private');
});
test('the pictures show the size of the tree and the people around it', () => {
  assert.equal(around(15.4), 10);
  assert.equal(trunkPicture(8).split('<circle cx').length - 1, 5);
  for (const t of trees.filter((x) => x.height)) assert.ok(!/NaN|undefined/.test(heightPicture(t)), t.key);
});
test('visits and photos are backed up, restored and synced, and show on the sign', () => {
  const t = trees[0], key = t.key;
  assert.ok(!treeSign(t).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', trees: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).trees, 1);
  assert.deepEqual(store.state.trees, { [key]: { date: '2026-12-27' } });
  assert.ok(treeSign(t).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`tree/${key}`]);
  assert.equal(store.applyItem({ kind: 'tree', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.trees, {});
  assert.equal(store.applyItem({ kind: 'tree', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.trees, { [key]: { date: '' } });
  const photo = (tree) => ({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', tree }, edited: 20 });
  for (const [given, kept] of [[key, key], ['<b>', undefined]]) {
    store.state.sync = {}; store.state.photos = [];
    store.applyItem(photo(given), new Set());
    assert.equal(store.state.photos[0].tree, kept);
  }
});
