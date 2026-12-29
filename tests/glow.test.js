import test from 'node:test';
import assert from 'node:assert/strict';
import { oneWalk, pointAt, spacing } from '../src/glow.js';

const leg = (...points) => ({ way: { parts: [{ points }] } });
const A = [-41, 175], B = [-41, 175.01], C = [-41.01, 175.01], D = [-41.01, 175];

test('a loop goes round once and no part of it is walked both ways', () => {
  const w = oneWalk([leg(A, B), leg(B, C, D), leg(D, A)]);
  assert.ok(!w.both.some(Boolean) && !w.again.some(Boolean));
  assert.deepEqual([w.pts[0], w.pts.at(-1)], [A, A]);
  assert.ok(Math.abs(w.long - 3900) < 100, `${w.long}`);
  assert.ok(w.far.every((d, i) => !i || (d > w.far[i - 1] && d - w.far[i - 1] <= 121)));
});
test('there and back along one track is walked both ways, and a side trip off a loop is only so on the side trip', () => {
  assert.ok(oneWalk([leg(A, B, C), leg(C, B, A)]).both.slice(1).every(Boolean));
  const w = oneWalk([leg(A, B), leg(B, C), leg(C, B), leg(B, D)]);
  assert.equal(w.both[pointAt(w.far, 400)], false);
  assert.equal(w.both[pointAt(w.far, 1400)], true);
  assert.equal(w.both[pointAt(w.far, w.long - 100)], false);
});
test('a stretch walked the same way twice has one set of arrows', () => {
  const w = oneWalk([leg(A, B), leg(B, C, D), leg(D, A), leg(A, B)]);
  assert.equal(w.again[pointAt(w.far, 100)], false);
  assert.equal(w.again[pointAt(w.far, w.long - 100)], true);
});
test('stops with no track between them are joined by a straight line, and an empty plan is nothing', () => {
  const w = oneWalk([leg(A, B), { from: { lat: B[0], lon: B[1] }, to: { lat: C[0], lon: C[1] }, way: null }]);
  assert.deepEqual(w.pts.at(-1), C);
  assert.deepEqual([w.none[pointAt(w.far, 400)], w.none[pointAt(w.far, w.long - 100)]], [false, true], 'and has no arrows');
  assert.equal(oneWalk([]).long, 0);
});
test('arrows keep about the same distance apart on the screen at any zoom', () => {
  for (const mpp of [0.7, 3, 10, 41, 130]) assert.ok(spacing(mpp) / mpp > 40 && spacing(mpp) / mpp < 83);
});
