import test from 'node:test';
import assert from 'node:assert/strict';
import { tripsOf, visitsTo } from '../src/visits.js';
import * as store from '../src/store.js';

const n = (v, passed) => visitsTo(v, passed).length;

test('days close together are one trip', () => {
  assert.deepEqual(tripsOf(['2025-02-01', '2024-06-01', '2025-02-03', '2025-02-01', '']), [['2024-06-01'], ['2025-02-01', '2025-02-03']]);
});
test('visits count the bagging, those added by hand and recorded tramps, each trip once', () => {
  assert.equal(n(undefined, ['2025-01-01']), 0, 'not bagged');
  assert.equal(n({ date: '' }), 1);
  assert.equal(n({ date: '2024-01-01' }, ['2024-01-01', '2024-01-02']), 1, 'the tramp that bagged it, out and back');
  assert.equal(n({ date: '2024-01-01' }, ['2024-01-01', '2024-05-01', '2022-05-01']), 3);
  const v = { date: '2024-01-01', again: [{ date: '2024-05-02' }, { date: '' }] };
  assert.equal(n(v, ['2024-05-01']), 3, 'added by hand and then recorded');
  assert.deepEqual(visitsTo(v, ['2023-01-01']).map((x) => x.by), ['hand', 'tramp', 'bagged', 'hand']);
  assert.equal(n({ date: '', again: [] }, ['2024-01-01']), 1, 'an undated bagging is taken to be the first recorded one');
  assert.equal(n({ date: '', again: [] }, ['2024-01-01', '2025-01-01']), 2);
});
test('extra visits survive a backup and a sync, and bad ones are dropped', () => {
  const ids = new Set(['a', 'b']);
  store.seed({}, ids);
  store.restore(JSON.stringify({ kind: 'tramping-record', visits: { a: { date: '2024-01-01', note: '', again: [{ date: '2025-01-01' }, 'x', { date: 'soon' }] } } }), ids);
  assert.deepEqual(store.state.visits.a.again, [{ date: '2025-01-01' }, { date: '' }]);
  assert.deepEqual(JSON.parse(store.backup()).visits.a.again.length, 2);
  assert.ok(store.applyItem({ kind: 'visit', id: 'b', data: { date: '', note: '', again: [{ date: '2025-03-01' }] }, edited: 5 }, ids));
  assert.deepEqual(store.state.visits.b.again, [{ date: '2025-03-01' }]);
  assert.ok(store.applyItem({ kind: 'visit', id: 'b', data: { date: '', note: '' }, edited: 6 }, ids));
  assert.ok(!('again' in store.state.visits.b));
});
