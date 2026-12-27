import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/dips.json' with { type: 'json' };
import { dipSign, inOrder, title, unpack } from '../src/dips.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import * as store from '../src/store.js';

const dips = list.map(unpack), named = (n) => dips.filter((d) => d.name === n);

test('every hot spring and swimming spot is on a map, with its own id', () => {
  assert.ok(dips.filter((d) => d.hot).length > 70 && dips.filter((d) => !d.hot).length > 90);
  assert.equal(new Set(dips.map((d) => d.key)).size, dips.length);
  for (const d of dips) {
    assert.match(d.key, /^\d{6}-\d{7,9}$/);
    assert.ok(d.region === null || (MAPS.some((r) => r.id === d.region) && onMap(d.region, d.lat, d.lon)), d.key);
    assert.ok((d.region ? d.alt >= 0 && d.alt < 3000 : d.alt === null) && (!d.track || d.track.m <= 2000), d.key);
    assert.ok(!d.link || d.link.startsWith('https://www.doc.govt.nz/'), d.link);
  }
});
test('anywhere people are said to swim or bathe has a name and says why', () => {
  for (const d of dips.filter((x) => !x.hot || x.soak)) assert.ok(d.name && d.about, d.key);
});
test('well-known ones are where they should be, once each', () => {
  for (const [name, lat, lon] of [['Welcome Flat Hot Pools', -43.63, 169.946], ['Mangatainoka Hot Springs', -39.167, 176.396], ["Cleopatra's Pool", -40.956, 173.037], ['Kaitoke Hot Springs', -36.222, 175.432]]) {
    const [d, more] = named(name);
    assert.ok(d && !more, name);
    assert.ok(distance(d.lat, d.lon, lat, lon) < 500, `${name} is at ${d.lat}, ${d.lon}`);
  }
});
test('places that are closed or dangerous are not offered', () => {
  for (const name of ['Ketetahi Hot Springs', 'Awakeri Hot Springs']) assert.equal(named(name)[0].soak, false);
  assert.ok(!dips.some((d) => distance(d.lat, d.lon, -37.52, 177.18) < 3000), 'Whakaari / White Island');
  assert.ok(!dips.some((d) => /wharariki|twilight|spirits bay|rarawa|blue lake hut/i.test(d.name)));
});
test('named ones come first, by name', () => {
  assert.deepEqual([{ name: '', lat: -41, hot: true }, { name: 'B' }, { name: 'A' }].sort(inOrder).map(title), ['A', 'B', 'Hot spring with no name']);
});
test('visits and photos are backed up, restored and synced, and show on the sign', () => {
  const d = dips[0], key = d.key;
  assert.ok(!dipSign(d).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', dips: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).dips, 1);
  assert.deepEqual(store.state.dips, { [key]: { date: '2026-12-27' } });
  assert.ok(dipSign(d).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`dip/${key}`]);
  assert.equal(store.applyItem({ kind: 'dip', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.dips, {});
  assert.equal(store.applyItem({ kind: 'dip', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.dips, { [key]: { date: '' } });
  const photo = (dip) => ({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', dip }, edited: 20 });
  store.state.sync = {}; store.state.photos = [];
  store.applyItem(photo(key), new Set());
  assert.equal(store.state.photos[0].dip, key);
  store.state.sync = {}; store.state.photos = [];
  store.applyItem(photo('<b>'), new Set());
  assert.equal('dip' in store.state.photos[0], false);
});
