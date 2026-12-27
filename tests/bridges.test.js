import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/bridges.json' with { type: 'json' };
import { bridgeSign, crossedBy, ends, KINDS, title, unpack } from '../src/bridges.js';
import { badges, fresh } from '../src/badges.js';
import { distance } from '../src/geo.js';
import * as store from '../src/store.js';

const bridges = list.map(unpack), gorge = bridges.find((b) => b.name === 'Waiohine Gorge Suspension Bridge');

test('the list has the crossings of the tracks, each with what its page needs', () => {
  assert.ok(bridges.length > 800 && bridges.filter((b) => b.region === 'tararua').length > 30);
  assert.equal(new Set(bridges.map((b) => b.key)).size, bridges.length);
  for (const b of bridges) {
    assert.ok(KINDS[b.kind] && b.long > 0 && b.bearing >= 0 && b.bearing < 180 && title(b), b.key);
    assert.match(b.key, /^\d{6}-\d{7}/);
    assert.ok(b.kind !== 'foot' || b.long >= 20 || b.name, `${b.key} is too short to list`);
    assert.ok(!b.note || b.link.startsWith('https://www.doc.govt.nz/'), `${b.key} has a note with no source`);
    assert.ok(!b.shut || b.note, `${b.key} is shut and does not say why`);
  }
  assert.equal(gorge.kind, 'swing');
  assert.equal(bridges.filter((b) => b.shut).length, 4);
});
test('one with no name is called by its river or its track', () => {
  assert.equal(title({ kind: 'foot', river: 'Ōtaki River', name: '' }), 'Ōtaki River footbridge');
  assert.equal(title({ kind: 'wire', river: '', name: '', track: { name: 'Dusky Track' } }), 'Walkwire on Dusky Track');
  assert.equal(title(unpack(['1', '', 'cable', -43, 171, 95, 0, 1, 'x', [40, '(route only - unmarked)', 'osm'], ''])), 'Cableway with no name');
});
test('a tramp has crossed only when it went from one end to the other', () => {
  const [a, b] = ends(gorge), on = (t, side = 0) => [a[0] + (b[0] - a[0]) * t + side, a[1] + (b[1] - a[1]) * t];
  assert.ok(Math.abs(distance(...a, ...b) - gorge.long) < 1);
  assert.deepEqual(crossedBy(bridges, [on(-2), on(3)]), [gorge]);
  assert.deepEqual(crossedBy(bridges, [on(3, 0.00005), on(-2, 0.00005)]), [gorge], 'the other way, with the GPS a few metres off');
  const along = [a[0] + (b[1] - a[1]), a[1] - (b[0] - a[0])], back = [a[0] - (b[1] - a[1]), a[1] + (b[0] - a[0])]; // along the bank
  assert.deepEqual(crossedBy(bridges, [along, a, back]), []);
  assert.deepEqual(crossedBy(bridges, [on(-2), a]), []);
  assert.deepEqual(crossedBy(bridges, [a]), []);
});
test('crossings are backed up, restored and synced, and show on the sign', () => {
  const { key } = gorge;
  assert.ok(!bridgeSign(gorge).includes('class="k"'));
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', bridges: { [key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).bridges, 1);
  assert.deepEqual(store.state.bridges, { [key]: { date: '2026-12-27' } });
  assert.ok(bridgeSign(gorge).includes('class="k"') && store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`bridge/${key}`]);
  assert.equal(store.applyItem({ kind: 'bridge', id: key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.bridges, {});
  assert.equal(store.applyItem({ kind: 'bridge', id: key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.bridges, { [key]: { date: '' } });
  store.applyItem({ kind: 'photo', id: 'photo01', data: { id: 'photo01', t: 5, lat: -41, lon: 175, note: '', file: 'a.jpg', bridge: key }, edited: 20 }, new Set());
  assert.equal(store.state.photos[0].bridge, key);
});
test('badges count crossings, and none are won just because the list has loaded', () => {
  const none = { huts: [], visits: {}, crossed: { [gorge.key]: { date: '' } } }, before = badges(none), now = badges({ ...none, bridges, here: 'tararua' });
  const at = (id) => now.find((b) => b.id === id);
  assert.equal(at('bridge-1').have, 1);
  assert.equal(at('bridge-tararua').have, 1);
  assert.equal(at('bridge-tararua').need, bridges.filter((b) => b.region === 'tararua' && !b.shut).length);
  assert.ok(!fresh(before, now).some((b) => b.family === 'bridge'));
  assert.ok(fresh(badges({ ...none, crossed: {}, bridges }), now).some((b) => b.id === 'bridge-1'));
});
