import test from 'node:test';
import assert from 'node:assert/strict';
import { along, flySecs, HOLD, some, timetable } from '../src/look/shots.js';

const points = [[0, 0, 0, 1000], [0, 0, 0, 2000], [0, 0, 0, 3000]], km = [0, 1, 4];

test('photos go where the walker was at the time', () => {
  const got = along(points, km, [{ id: 'late', t: 9000 }, { id: 'b', t: 2500 }, { id: 'a', t: 1500 }, { id: 'early', t: 500 }, { id: 'none', t: 0 }]);
  assert.deepEqual(got.map((x) => [x.p.id, x.at]), [['early', 0], ['a', 0.125], ['b', 0.625], ['late', 1]]);
  assert.deepEqual(along([[0, 0, 0, null], [0, 0, 0, null]], [0, 1], [{ t: 5 }]), []);
});

test('photos in a flight are shown one at a time and all fit', () => {
  const list = [0, 0.5, 0.5, 0.51, 1, 1].map((at) => ({ at })), secs = flySecs(4, list.length), got = timetable(list, secs);
  assert.equal(got.length, 6);
  got.forEach((x, i) => assert.ok(x.from >= -1e-9 && x.from + HOLD <= (got[i + 1]?.from ?? secs) + 1e-9, `${i}: ${x.from}`));
  assert.ok(timetable(Array.from({ length: 300 }, (_, i) => ({ at: i / 299 })), 150).length <= 150 / HOLD);
});

test('a video takes a spread of the photos, with the chosen one among them', () => {
  const list = Array.from({ length: 40 }, (_, i) => i), got = some(list, 8, (x) => x === 7);
  assert.equal(got.length, 8);
  assert.ok(got.includes(7) && got.includes(0) && got.includes(39));
  assert.deepEqual(some([1, 2], 8), [1, 2]);
});
