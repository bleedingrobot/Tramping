import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FROM, YEARS, oldPlaces, unpackGaps, yearAt, yearWords } from '../src/old.js';

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url)));
const gaps = unpackGaps(read('../src/data/old-gaps.json')), years = YEARS.map(([y]) => y);

test('a tile is looked for in its own year before any other', () => {
  const places = oldPlaces(1939, '12/4030/2560', ['a', 'b']), order = places.map((p) => p[2]);
  assert.deepEqual(places.slice(0, 4), [['old-a-fill', '1939/12/4030/2560', 1939], ['old-a-1939', '12/4030/2560', 1939], ['old-b-fill', '1939/12/4030/2560', 1939], ['old-b-1939', '12/4030/2560', 1939]]);
  assert.deepEqual([...new Set(order)], [1939, 1969, 1979, 1999]); // 1949 has no packs of its own
  assert.deepEqual(oldPlaces(1969, '7/125/80', ['a']), [['old-nz-fill', '1969/7/125/80', 1969]]);
});
test('every filled part says which year it is from, and its label is inside it', () => {
  assert.deepEqual(Object.keys(gaps).map(Number), years);
  for (const y of years) {
    assert.ok(gaps[y].length);
    for (const { from, at } of gaps[y]) {
      assert.ok(FROM[y].includes(from));
      assert.equal(yearAt(gaps[y], y, ...at), from, `${y}: ${at}`);
    }
  }
});
test('places are from the year they should be', () => {
  assert.equal(yearAt(gaps[1969], 1969, -41.29, 174.78), 1969); // Wellington
  assert.equal(yearAt(gaps[1969], 1969, -45.41, 167.72), 1979); // Te Anau
  assert.equal(yearAt(gaps[1999], 1999, -36.2, 175.08), 1979); // Little Barrier Island
});
test('the note tells when another year stands in', () => {
  assert.equal(yearWords(1969, [1969, 1969]), 'One inch to the mile.');
  assert.equal(yearWords(1969, [1979]), 'There is no 1969 map of this part. It shows 1979 instead.');
  assert.equal(yearWords(1939, [1939, 1969, 1949, 1949]), 'The outlined parts have no 1939 map. They show 1949 or 1969 instead.');
});
test('far out, the whole country has a map from every year', () => {
  const has = read('../public/topo/old-nz-fill.json');
  for (const y of years) for (const key of ['5/31/19', '6/62/39', '7/125/79', '8/251/159']) assert.ok(has[`${y}/${key}`], `${y}/${key}`);
});
