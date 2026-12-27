import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import list from '../src/data/mystery.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };
import { distance, onMap, REGIONS } from '../src/geo.js';
import { createMystery, KINDS, partOf, passedBy, reached, spotSign, story, title, unpack } from '../src/mystery.js';
import { nearestHut } from '../src/near.js';
import { buildNetwork } from '../src/network.js';
import { against } from '../src/pins.js';
import * as store from '../src/store.js';

const spots = list.map(unpack), of = (id) => spots.filter((s) => s.region === id);

test('every spot is in a hut area, with its own id, words and sign', () => {
  assert.ok(spots.length > 1000);
  assert.equal(new Set(spots.map((s) => s.key)).size, spots.length);
  for (const s of spots) {
    assert.match(s.key, /^\d{6}-\d{7,9}$/);
    assert.ok(onMap(s.region, s.lat, s.lon) && s.alt >= 0 && s.alt < 1900, s.key);
    assert.ok(KINDS[s.kind] && title(s) && spotSign(s).includes('<svg'), s.key);
    for (const text of story(s, 'Tararua')) assert.ok(text && !/undefined|NaN|null/.test(text), `${s.key}: ${text}`);
  }
  for (const r of REGIONS) assert.ok(of(r.id).length >= 5, r.id);
});
test('every spot is on a formed track, clear of the huts', () => {
  for (const { id } of REGIONS) {
    const lines = buildNetwork(JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url)))).lines.filter((l) => l.kind === 'track');
    for (const s of of(id)) {
      assert.ok(lines.some((l) => Math.abs(l.points[0][0] - s.lat) < 0.5 && against(l.points, s.lat, s.lon).m < 5), s.key);
      assert.ok(nearestHut(huts, s.lat, s.lon).m >= 195, s.key);
    }
  }
});
test('the middle of an area is close to the middle of its huts, and a line is on its line', () => {
  for (const s of spots.filter((x) => x.kind === 'line')) assert.ok(Math.abs((s.facts[1] ? -s.lat : s.lon) - s.facts[0]) < 0.0006, s.key);
  const mine = huts.filter((h) => h.region === 'tararua'), mean = (k) => mine.reduce((n, h) => n + h[k], 0) / mine.length, [s] = of('tararua').filter((x) => x.kind === 'middle');
  assert.ok(distance(s.lat, s.lon, mean('lat'), mean('lon')) < 6000);
});
test('days are told no more closely than the sums allow', () => {
  assert.deepEqual([103, 172, 241].map(partOf), ['mid April', 'late June', 'late August']);
});

const s = spots[0], north = (m) => [s.lat + m / 111320, s.lon], fix = (m, more) => ({ lat: north(m)[0], lon: s.lon, accuracy: 10, at: 1e12, ...more });
test('a tramp uncovers what it passed, and nothing further off', () => {
  assert.deepEqual(passedBy(spots, [north(-900), north(900)]), [s]);
  assert.deepEqual(passedBy([s], [north(100), north(900)]), []);
});
test('the phone uncovers a spot from close by, or between two looks, but not when it is unsure', () => {
  assert.deepEqual(reached([s], fix(50), null), [s]);
  assert.deepEqual(reached([s], fix(80), null), []);
  assert.deepEqual(reached([s], fix(0, { accuracy: 200 }), null), []);
  assert.deepEqual(reached([s], fix(0, { accuracy: undefined }), null), []);
  assert.deepEqual(reached([s], fix(120, { at: 1e12 + 120000 }), fix(-120)), [s]);
  assert.deepEqual(reached([s], fix(120, { at: 1e12 + 9e5 }), fix(-120)), []);
  assert.deepEqual(reached([s], fix(900, { at: 1e12 + 60000 }), fix(-900)), []);
});
test('hidden spots never reach the maps, and found ones do', async () => {
  const onMaps = [], ui = { open: null }, tramps = [], look = { secrets: true }, said = [];
  let saved = 0;
  const m = createMystery({ esc: String, plural: (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, metres: String, when: String, isoDay: () => '2026-12-27', huts, ui, look, tramps: () => tramps, here: () => s.region, areaName: String,
    keep: () => saved++, go: (o) => { ui.open = o; }, goTo() {}, redraw() {}, redrawHere() {}, show: (what, got) => onMaps.push(got.map((x) => x.key)), card: () => '', toast: (t) => said.push(t), busy: () => false });
  store.state.finds = {};
  await m.load();
  assert.deepEqual(onMaps.at(-1), []);
  ui.open = { secrets: true };
  assert.ok(!m.view().includes(s.key) && !m.view().includes(String(s.lat)));
  ui.open = null;
  const legs = [{ way: { parts: [{ points: [north(-90), north(90)] }] } }];
  assert.match(m.onPlan(legs), /1 mystery spot you/);
  m.walk(fix(10)); m.walk(fix(12));
  assert.deepEqual([onMaps.at(-1), saved, said, ui.open.secret.key, store.state.finds], [[s.key], 1, ['Mystery spot found'], s.key, { [s.key]: { date: '2026-12-27' } }]);
  assert.equal(m.onPlan(legs), '');
  look.secrets = false; m.drawMarks();
  assert.deepEqual(onMaps.at(-1), []);
  look.secrets = true; store.state.finds = {};
  tramps.push({ date: '2025-01-02', points: [north(-90), north(90)] });
  m.drawMarks();
  assert.deepEqual(onMaps.at(-1), [s.key]);
  assert.equal([...m.found().values()][0], '2025-01-02');
});
test('finds are backed up, restored and synced', () => {
  store.state.finds = {};
  assert.equal(store.restore(JSON.stringify({ kind: 'tramping-record', finds: { [s.key]: { date: '2026-12-27', extra: 1 }, '<b>': { date: '' } } }), new Set()).finds, 1);
  assert.deepEqual(store.state.finds, { [s.key]: { date: '2026-12-27' } });
  assert.ok(store.backup().includes(s.key));
  store.state.sync = {}; store.stampEdits(5);
  assert.ok(store.state.sync[`find/${s.key}`]);
  assert.equal(store.applyItem({ kind: 'find', id: s.key, data: null, edited: 9, deleted: true }, new Set()), true);
  assert.deepEqual(store.state.finds, {});
  assert.equal(store.applyItem({ kind: 'find', id: s.key, data: { date: '' }, edited: 10 }, new Set()), true);
  assert.deepEqual(store.state.finds, { [s.key]: { date: '' } });
});
