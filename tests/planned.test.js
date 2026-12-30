import test from 'node:test';
import assert from 'node:assert/strict';
import { COLOURS, soonestFirst, pieces, planRank, plansAt, toCome, WALKING, picked, notDone, unfinished } from '../src/planned.js';
import { underWay } from '../src/today.js';
import * as store from '../src/store.js';

const plan = (id, start, n = 1, region = 'tararua') => ({ id, start, region, days: Array.from({ length: n }, () => ({ legs: [] })) });
const today = '2026-12-30', ids = (list) => list.map((p) => p.id);

test('a tramp is planned until its last day is over, and with no date yet', () => {
  assert.deepEqual([plan('a', '2026-12-28', 3), plan('b', '2026-12-28', 2), plan('c', ''), plan('d', '2027-01-04')].map((p) => planRank(p, today)), [0, 2, 1, 0]);
});
test('the soonest comes first and the ones that are over last', () => {
  const list = [plan('old', '2026-11-01'), plan('none', ''), plan('late', '2027-02-01'), plan('soon', '2027-01-01'), plan('older', '2026-10-01')];
  assert.deepEqual(ids(soonestFirst(list, today)), ['soon', 'late', 'none', 'old', 'older']);
  assert.deepEqual(ids(toCome(list, today).map((x) => x.p)), ['soon', 'late', 'none']);
});
test('plans in one area have colours of their own', () => {
  const list = toCome([plan('a', '2027-01-01'), plan('b', '2027-01-02', 1, 'ruahine'), plan('c', '2027-01-03')], today);
  assert.deepEqual(list.map((x) => x.tint), [COLOURS[0], COLOURS[0], COLOURS[1]]);
  assert.equal(new Set(COLOURS).size, COLOURS.length);
});
test('a tap finds every plan along the same track, and none far from it', () => {
  const from = { lat: 0, lon: 0 }, to = { lat: 1, lon: 1 }, way = (y) => ({ parts: [{ points: [[y, 0], [y, 1]] }] }), gap = (at) => (pts) => Math.abs(pts[0][0] - at);
  const shown = [{ p: plan('a'), legs: [{ from, to, way: way(0) }] }, { p: plan('b'), legs: [{ from, to, way: way(100) }, { from, to, way: way(3) }] }, { p: plan('c'), legs: [{ from, to, way: way(50) }] }];
  assert.deepEqual(ids(plansAt(shown, gap(1))), ['a', 'b']);
  assert.deepEqual(ids(plansAt(shown, gap(50))), ['c']);
  assert.deepEqual(plansAt(shown, gap(75)), []);
});
test('a leg with no mapped track is a straight line', () => {
  assert.deepEqual(pieces([{ from: { lat: 1, lon: 2 }, to: { lat: 3, lon: 4 }, way: null }]), [[[1, 2], [3, 4]]]);
});

test('plans are filtered by days, walking, new huts and dates, all at once', () => {
  const of = { days: 3, hours: 10.5, fresh: 2, dated: false };
  assert.ok(picked({}, of));
  assert.ok(picked({ days: '3', walking: '15', only: 'new' }, of));
  assert.ok(!picked({ days: '2' }, of));
  assert.ok(!picked({ days: '3', walking: '10' }, of));
  assert.ok(picked({ only: 'undated' }, of) && !picked({ only: 'dated' }, of));
  assert.ok(!picked({ only: 'new' }, { ...of, fresh: 0 }));
  for (const hours of [0.75, 5, 5.25, 10, 15, 40]) assert.equal(WALKING.filter(([v]) => picked({ walking: v }, { ...of, hours })).length, 1); // each plan with hours is in one band
});

test('a plan marked completed leaves the plans, whatever its date', () => {
  const list = [{ ...plan('a', '2027-01-01'), done: today }, { ...plan('b', ''), done: today }, plan('c', '2027-01-01')];
  assert.deepEqual(ids(notDone(list)), ['c']);
  assert.deepEqual(ids(toCome(list, today).map((x) => x.p)), ['c']);
  assert.deepEqual(ids(underWay([{ ...plan('a', today), done: today }, plan('b', today)], today)), ['b']);
});
test('a plan is unfinished until its last day comes', () => {
  assert.deepEqual([plan('a', '2026-12-29', 2), plan('b', '2026-12-30', 2), plan('c', '')].map((p) => unfinished(p, today)), [false, true, false]);
});
test('completed is kept by a backup and by syncing, and can be undone', () => {
  const p = { ...plan('abc123', '2026-12-28', 2), done: today };
  store.begin();
  store.restore(JSON.stringify({ kind: 'tramping-record', plans: [p, { ...plan('bad123', ''), done: 'yes' }] }), new Set());
  assert.equal(store.state.plans[0].done, today);
  assert.ok(!('done' in store.state.plans[1]));
  assert.equal(JSON.parse(store.backup()).plans[0].done, today);
  const { done, ...open } = store.state.plans[0], held = store.state.plans[0];
  assert.ok(store.applyItem({ kind: 'plan', id: 'abc123', data: open, edited: Date.now() + 1e6 }, new Set()));
  assert.ok(!('done' in held));
  assert.ok(store.applyItem({ kind: 'plan', id: 'abc123', data: { ...open, done }, edited: Date.now() + 2e6 }, new Set()));
  assert.equal(held.done, today);
});
