import test from 'node:test';
import assert from 'node:assert/strict';
import { alongWay, arrivals, bookLines, dayOf, locate, placeOn, underWay } from '../src/today.js';
import { anniversary, lookingBack } from '../src/back.js';

const plan = (id, start, n) => ({ id, start, days: Array.from({ length: n }, () => ({ legs: [] })) });
test('a plan is under way on its own days only', () => {
  const p = plan('a', '2026-12-30', 4);
  assert.deepEqual(['2026-12-29', '2026-12-30', '2027-01-02', '2027-01-03'].map((d) => dayOf(p, d)), [-1, 0, 3, -1]);
  assert.equal(dayOf(plan('b', '', 2), '2026-12-30'), -1);
  assert.deepEqual(underWay([p, plan('c', '2027-01-01', 1), plan('d', '', 1)], '2027-01-01').map((x) => x.id), ['c', 'a']);
});

const at = (lat, lon) => ({ lat, lon }), a = at(-41, 175), b = at(-41.02, 175), c = at(-41.02, 175.03);
const way = (...parts) => ({ parts: parts.map(([hours, ...points]) => ({ hours, points: points.map((p) => [p.lat, p.lon]) })) });
const mid = at(-41.01, 175), out = { from: a, to: b, way: way([1, a, mid], [3, mid, b]), hours: 4 }, home = { from: b, to: a, way: way([2, b, mid], [1, mid, a]), hours: 3 };

test('time left goes by the hours of each part, not its length', () => {
  assert.ok(Math.abs(alongWay(out.way, -41.01, 175).left - 0.75) < 0.01);
  assert.ok(Math.abs(alongWay(out.way, -41.015, 175).left - 0.375) < 0.01);
  assert.ok(Math.abs(placeOn(out.way, 0.375) - 0.75) < 0.01);
});
test('going out and back, a place counts for the leg not yet finished', () => {
  const legs = [out, home];
  assert.equal(locate(legs, 0, at(-41.015, 175)).done, 0);
  const back = locate(legs, 1, at(-41.015, 175));
  assert.equal(back.done, 1);
  assert.ok(back.left > 0.6 && back.left < 0.7);
  assert.deepEqual(locate(legs, 0, at(-41.0201, 175)), { done: 1, left: 1 });
  assert.ok(locate(legs, 0, at(-41.01, 175.05)).off > 3000);
  assert.equal(locate([{ from: a, to: b, way: null }], 0, mid).off, Infinity);
});
test('a stop passed without looking is caught up with', () => {
  const on = { from: b, to: c, way: way([2, b, c]), hours: 2 };
  assert.equal(locate([out, on], 0, at(-41.02, 175.02)).done, 1);
});
test('arrival times run on from each other, and never lie in the past', () => {
  const H = 3600e3, legs = [out, home];
  assert.deepEqual(arrivals(legs, { done: 0, left: 1, at: 0 }, 10 * H), [14 * H, 17 * H]);
  assert.deepEqual(arrivals(legs, { done: 0, left: 0.5, at: 10 * H }, 11 * H), [12 * H, 15 * H]);
  assert.deepEqual(arrivals(legs, { done: 0, left: 0.5, at: 10 * H }, 13 * H), [13 * H, 16 * H]);
  assert.deepEqual(arrivals([{ hours: 0 }, home], { done: 0, left: 1, at: 0 }, 0), [null, null]);
});
test('the hut book says who, when and the way ahead', () => {
  const lines = bookLines({ names: '', arrived: 'Friday', from: 'A', staying: true, leaving: 'Saturday', ahead: [['Saturday', [{ toName: 'B', way: { names: ['Main Track'] } }, { toName: 'C', way: null }]], ['Sunday', []]], due: 'Sunday' });
  assert.deepEqual(lines.map((l) => l[0]), ['Who', 'Arrived', 'Came from', 'Leaving', 'Saturday', 'Sunday', 'Out by']);
  assert.equal(lines[4][1], 'B by Main Track, then C');
});

test('anniversaries cross new year and leap days', () => {
  assert.deepEqual(anniversary('2026-12-24', '2024-12-24'), { years: 2, off: 0 });
  assert.deepEqual(anniversary('2027-01-01', '2024-12-30', '2025-01-02'), { years: 2, off: 0 });
  assert.deepEqual(anniversary('2027-01-01', '2025-12-30'), { years: 1, off: 2 });
  assert.deepEqual(anniversary('2026-12-31', '2026-01-02'), { years: 1, off: 2 });
  assert.deepEqual(anniversary('2028-02-29', '2027-03-01'), { years: 1, off: 0 });
  assert.equal(anniversary('2026-12-24', '2026-12-24').off, 365);
});
test('looking back prefers the day itself, and tells each thing once', () => {
  const noon = (d) => Date.parse(`${d}T00:00Z`) / 1000, huts = [{ id: 'x' }, { id: 'y' }];
  const tramp = { id: '1', date: '2024-12-23' }, photo = { id: 'p', t: noon('2024-12-24') };
  const d = { tramps: [tramp], photos: [photo, { id: 'q', t: noon('2023-12-26') }], visits: { x: { date: '2024-12-24' }, y: { date: '2022-12-22' } }, huts, lastDay: () => '2024-12-25', onTramp: () => [photo] };
  assert.deepEqual(lookingBack('2026-12-24', d).map((x) => x.id), ['t1']);
  assert.deepEqual(lookingBack('2026-12-24', { ...d, tramps: [], photos: d.photos.slice(1), visits: { y: d.visits.y } }).map((x) => x.id), ['p2023-12-26', 'hy']);
  assert.deepEqual(lookingBack('2026-07-01', d), []);
});
