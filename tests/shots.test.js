import test from 'node:test';
import assert from 'node:assert/strict';
import { along, beside, flySecs, HOLD, some, timetable } from '../src/look/shots.js';
import { FEW, startWith } from '../src/look/pick.js';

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

test('a photo from another time goes beside the track where it was taken, or at the end', () => {
  const walk = [[-40.9, 175.3], [-40.8, 175.3], [-40.7, 175.3]], got = beside(walk, [0, 11, 22], [{ id: 'near', lat: -40.801, lon: 175.3 }, { id: 'far', lat: -39, lon: 175 }, { id: 'none', lat: null, lon: null }]);
  assert.deepEqual(got.map((x) => [x.p.id, x.at]), [['near', 0.5], ['far', 1], ['none', 1]]);
});

test('a video starts with the photos chosen last time, or a few from the story', () => {
  const list = Array.from({ length: 20 }, (_, i) => ({ p: { id: `p${i}` }, at: i / 20 })), inStory = (p) => p.id !== 'p0';
  const first = startWith(list, { cover: 'p7', inStory });
  assert.equal(first.size, FEW);
  assert.ok(first.has('p7') && !first.has('p0'));
  assert.deepEqual([...startWith(list, { film: ['p0', 'p3', 'deleted'], inStory })], ['p0', 'p3']);
  assert.equal(startWith(list, { film: [], inStory }).size, 0, 'none stays none');
});

test('the photos chosen for a video survive a backup and a sync', async () => {
  const { restore, state } = await import('../src/store.js');
  const tramp = (id, more) => ({ id, name: 'A', region: 'tararua', date: '2026-01-01', points: [[-41, 175, 1, 1], [-41, 175.1, 1, 2]], ...more });
  restore(JSON.stringify({ kind: 'tramping-record', tramps: [tramp('filmed', { film: ['abcdef1', '<bad>', 7] }), tramp('empty', { film: [] }), tramp('never')] }), new Set());
  assert.deepEqual(['filmed', 'empty', 'never'].map((id) => state.tramps.find((t) => t.id === id).film), [['abcdef1'], [], undefined]);
});
