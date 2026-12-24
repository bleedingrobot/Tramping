import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { yearsOf, tally, cardsFor, daysOf } from '../src/look/year.js';

const huts = JSON.parse(readFileSync(new URL('../src/data/huts.json', import.meta.url)));
const [a, b, c] = huts.filter((h) => h.region === 'aorangi');
const noon = Date.UTC(2025, 10, 1, 0) / 1000; // 1 pm on 1 November in New Zealand
const points = Array.from({ length: 30 }, (_, i) => [-41.4 + i * 0.001, 175.4, 100 + i * 20, noon + i * 3600]);
const record = { visits: { [a.id]: { date: '2025-11-01' }, [b.id]: { date: '2026-02-03' }, [c.id]: { date: '' } }, tramps: [{ id: 't', name: 'Up', date: '2025-11-01', points }] };

test('a year holds only what is dated in it', () => {
  assert.deepEqual(yearsOf(record), ['2026', '2025']);
  assert.deepEqual(tally(record, huts, '2026').bagged, [b]);
  const all = tally(record, huts);
  assert.equal(all.bagged.length, 3);
  assert.equal(all.undated, 1);
  assert.equal(all.climb, 580);
  assert.equal(all.closest.region.id, 'aorangi');
});
test('a track is split at midnight in New Zealand', () => {
  const days = daysOf(record.tramps[0]);
  assert.deepEqual(days.map((d) => [d.date, d.points.length]), [['2025-11-01', 11], ['2025-11-02', 19]]);
  assert.equal(tally(record, huts, '2025').best.date, '2025-11-02');
});
test('cards appear only when there is something to say', () => {
  assert.deepEqual(cardsFor(tally({ visits: {}, tramps: [] }, huts)), []);
  assert.deepEqual(cardsFor(tally(record, huts, '2026')).map(([k]) => k), ['huts', 'high']);
  assert.deepEqual(cardsFor(tally(record, huts)).map(([k]) => k), ['huts', 'stamps', 'high', 'climb', 'day', 'next']);
});
