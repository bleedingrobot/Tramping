import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/caves.json' with { type: 'json' };
import chosen from '../scripts/caves.json' with { type: 'json' };
import { caveSign, darkFrom, unpack, what } from '../src/caves.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import * as store from '../src/store.js';

const caves = list.map(unpack), named = (n) => caves.filter((c) => c.name.startsWith(n));

test('every place is on a map, with its own id, words and a page to check', () => {
  assert.equal(caves.length, chosen.places.length);
  assert.equal(new Set(caves.map((c) => c.key)).size, caves.length);
  for (const c of caves) {
    assert.match(c.key, /^\d{6}-\d{7,9}$/);
    assert.ok(MAPS.some((r) => r.id === c.region) && onMap(c.region, c.lat, c.lon) && c.alt >= 0, c.name);
    assert.ok(['glow', 'cave', 'tour'].includes(c.kind) && (c.kind !== 'glow' || c.glow), c.name);
    assert.ok(c.name && c.about.length > 40 && c.link.startsWith('https://'), c.name);
  }
});
test('dangerous, closed and fragile caves stay off the map', () => {
  for (const [name, lat, lon] of [['Cave Stream', -43.197, 171.741], ['Abbey Caves', -35.7105, 174.3588], ['Waipū Caves', -35.9343, 174.3493], ['Clifden Caves', -46.0183, 167.7406], ['Okupata Caves', -39.0416, 175.5216],
    ['Harwoods Hole', -40.9505, 172.8693], ['Rāwhiti Cave', -40.8853, 172.8665], ['Fenian Caves', -41.2037, 172.1801]]) assert.ok(caves.every((c) => distance(c.lat, c.lon, lat, lon) > 1000), name);
});
test('well-known ones are where they should be', () => {
  for (const [name, lat, lon] of [['Waitomo Glowworm Caves', -38.261, 175.104], ['Punakaiki Cavern', -42.111, 171.333], ['Cathedral Caves', -46.608, 169.382], ['McLaren Falls', -37.814, 176.046]]) {
    const [c, more] = named(name);
    assert.ok(c && !more && distance(c.lat, c.lon, lat, lon) < 500, name);
  }
  assert.equal(what(named('Punakaiki Cavern')[0]), 'Easy cave, glowworms');
});
test('dark enough comes after sunset, later in summer', () => {
  const at = (day) => new Date(darkFrom(day, -41.28, 174.77)).toLocaleTimeString('en-GB', { timeZone: 'Pacific/Auckland' });
  assert.ok(at('2026-12-27') > '21:30' && at('2026-12-27') < '22:15', at('2026-12-27')); // sunset is about 20:56
  assert.ok(at('2026-06-21') > '17:30' && at('2026-06-21') < '18:05', at('2026-06-21')); // sunset is about 16:58
});
test('visits and photos are backed up, restored and synced, and show on the sign', () => {
  const c = caves[0], key = c.key;
  assert.ok(!caveSign(c).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', caves: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).caves, 1);
  assert.deepEqual(store.state.caves, { [key]: { date: '2026-12-27' } });
  assert.ok(caveSign(c).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`cave/${key}`]);
  assert.equal(store.applyItem({ kind: 'cave', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.caves, {});
  assert.equal(store.applyItem({ kind: 'cave', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.caves, { [key]: { date: '' } });
  const photo = (cave) => ({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', cave }, edited: 20 });
  for (const [cave, kept] of [[key, key], ['<b>', undefined]]) {
    store.state.sync = {}; store.state.photos = [];
    store.applyItem(photo(cave), new Set());
    assert.equal(store.state.photos[0].cave, kept);
  }
});
