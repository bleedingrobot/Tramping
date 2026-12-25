import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { badges, closest, earned, FAMILIES, fresh } = await import('../src/badges.js');
const { patchSvg } = await import('../src/look/patches.js');
const { KINDS, pinSign, pinsAlong } = await import('../src/pins.js');
const store = await import('../src/store.js');
const huts = JSON.parse(readFileSync(new URL('../src/data/huts.json', import.meta.url)));
const visit = (list, date = '') => Object.fromEntries(list.map((h) => [h.id, { date, note: '' }]));
const find = (opt, id) => badges({ huts, visits: {}, ...opt }).find((b) => b.id === id);
const A = huts[0];

test('every badge has a drawing on the site, a family and its own id', () => {
  const list = badges({ huts, visits: visit(huts) });
  assert.equal(new Set(list.map((b) => b.id)).size, list.length);
  for (const b of list) {
    assert.ok(b.scene || existsSync(new URL(`../public/art/${b.art}.webp`, import.meta.url)), `${b.id}: ${b.art}`);
    assert.ok(FAMILIES.some(([f]) => f === b.family));
    assert.doesNotMatch(patchSvg(b) + patchSvg({ ...b, have: 0 }) + b.say, /NaN|undefined|Infinity/);
  }
});
test('nothing is earned by an empty record, and all the hut ones by a full one', () => {
  assert.deepEqual(badges({ huts, visits: {}, here: 'tararua' }).filter(earned), []);
  for (const b of badges({ huts, visits: visit(huts) })) if (['count', 'area', 'high'].includes(b.family)) assert.ok(earned(b), b.id);
});
test('an area is finished only with its last hut', () => {
  const all = huts.filter((h) => h.region === 'aorangi'), most = visit(all.slice(1));
  assert.deepEqual(find({ visits: most }, 'all-aorangi').left, [all[0]]);
  const won = fresh(badges({ huts, visits: most }), badges({ huts, visits: visit(all) }));
  assert.ok(won.some((b) => b.id === 'all-aorangi'));
});
test('seasons count dated visits only, from the hut page and from tramps', () => {
  assert.equal(find({ visits: visit([A]) }, 'winter').have, 0);
  assert.equal(find({ visits: visit([A], '2025-07-02') }, 'winter').have, 1);
  const passes = [{ id: A.id, date: '2026-01-10' }, { id: huts[1].id, date: '2026-01-10' }];
  assert.ok(earned(find({ visits: visit([A], '2025-07-02'), passes }, 'both')));
  assert.equal(find({ visits: visit([A], '2025-07-02') }, 'both').have, 1);
  assert.equal(find({ visits: {}, passes }, 'seasons').have, 0, 'a hut taken off the list does not count');
  assert.equal(find({ visits: visit([A], '2025-12-05') }, 'seasons').still, 'autumn, winter and spring');
});
test('nights in a row at a hut are one trip', () => {
  const at = (...dates) => find({ visits: visit([A]), passes: dates.map((date) => ({ id: A.id, date })) }, 'friend').have;
  assert.equal(at('2025-01-01', '2025-01-02', '2025-01-03'), 1);
  assert.equal(at('2025-01-01', '2025-02-01', '2025-03-01', '2025-04-01', '2025-05-01'), 5);
});
test('the closest badges are started, unfinished and mixed', () => {
  const next = closest(badges({ huts, visits: visit(huts.slice(0, 41)) }));
  assert.equal(next.length, 3);
  assert.ok(next.every((b) => b.have > 0 && !earned(b)));
  assert.ok(new Set(next.map((b) => b.family)).size > 1);
});

const from = { lat: -40.9, lon: 175.4 }, to = { lat: -40.9, lon: 175.5 }, way = { parts: [{ points: [[-40.9, 175.4], [-40.9, 175.5]] }] };
const pin = (id, lat, lon) => ({ id, kind: 'slip', lat, lon, note: '', seen: '' });
test('a plan finds the notes on its way, in walking order, once each', () => {
  const pins = [pin('far', -40.95, 175.45), pin('late', -40.9005, 175.48), pin('early', -40.9, 175.41), pin('camp', -40.903, 175.5)];
  const out = { day: 0, leg: 'out', from, to, way }, back = { day: 1, leg: 'back', from: to, to: from, way: { parts: [{ points: [[-40.9, 175.5], [-40.9, 175.4]] }] } };
  assert.deepEqual(pinsAlong(pins, [out, back]).map((x) => [x.pin.id, x.day]), [['early', 0], ['late', 0], ['camp', 0]]);
  assert.deepEqual(pinsAlong(pins, [back]).map((x) => x.pin.id), ['camp', 'late', 'early']);
  assert.deepEqual(pinsAlong(pins, [{ ...out, way: null }]).map((x) => x.pin.id), ['camp'], 'with no mapped track, only what is at the stops');
});
test('track notes are kept, backed up, checked and synced', () => {
  const p = { id: 'abc123', kind: 'river', lat: -40.9, lon: 175.4, note: 'Knee deep', seen: '2026-12-01' };
  store.state.sync = {};
  assert.ok(store.applyItem({ kind: 'pin', id: p.id, data: p, edited: 5 }, new Set()));
  assert.deepEqual(store.itemsOf(store.state)[`pin/${p.id}`], p);
  assert.ok(!store.applyItem({ kind: 'pin', id: 'bad456', data: { ...p, id: 'bad456', lat: 'x' }, edited: 5 }, new Set()));
  const saved = store.backup();
  assert.ok(store.applyItem({ kind: 'pin', id: p.id, deleted: true, edited: 6 }, new Set()));
  assert.equal(store.state.pins.length, 0);
  assert.equal(store.restore(saved, new Set()).pins, 1);
  assert.deepEqual(store.state.pins, [p]);
});
test('each kind of note has a sign', () => { for (const [kind] of KINDS) assert.match(pinSign({ kind }), /<svg/); });
