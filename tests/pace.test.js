import test from 'node:test';
import assert from 'node:assert/strict';
import { createPace } from '../src/pace.js';

/** Moves the map for some pictures, `gap` ms apart, and gives the sharpness of the last. */
const move = (pace, from, n, gap) => { let out; for (let i = 0; i < n; i++) out = pace.step(from + i * gap, true); return out; };

test('a phone that keeps up always gets the sharpest map', () => {
  const pace = createPace();
  assert.equal(move(pace, 5000, 200, 16.7), 1);
});
test('a slow phone gets a coarser map while it moves, and a sharp one at rest', () => {
  const pace = createPace();
  assert.ok(move(pace, 5000, 15, 40) < 1);
  assert.equal(pace.step(5000 + 14 * 40 + 100, false) < 1, true); // still settling
  assert.equal(pace.step(6000, false), 1);
  assert.ok(pace.step(6500, true) < 1); // the next gesture remembers
  assert.equal(pace.step(6500 + 61000, true), 1); // but not for ever
});
test('loading and single stumbles do not count', () => {
  const pace = createPace();
  pace.pause(1e9);
  assert.equal(move(pace, 5000, 60, 40), 1);
  const other = createPace();
  for (let i = 0, t = 5000; i < 100; i++) { t += i % 9 ? 16 : 140; assert.equal(other.step(t, true), 1); }
});
