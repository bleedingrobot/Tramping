import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import data from '../src/data/waters.json' with { type: 'json' };
import { AGAIN, boxesOf, choose, linesOf, reach, roadNames, unpack, upright } from '../src/waters.js';
import { distance } from '../src/geo.js';
import { REST, fresh } from '../src/steady.js';

const all = unpack(data), named = (n) => all.filter((w) => w.name === n);
const near = (n, lat, lon, m) => assert.ok(named(n).some((w) => distance(w.lat, w.lon, lat, lon) < m), n);

test('every name is in New Zealand, with a size and a way to lie', () => {
  assert.ok(data.rivers.length > 12000 && data.lakes.length > 700 && data.sea.length > 2000);
  for (const w of all) {
    assert.ok(w.name.trim() && w.km > 0 && w.lat > -48 && w.lat < -34 && w.lon > 166 && w.lon < 179, JSON.stringify(w));
    assert.ok(w.kind === 'river' ? w.turn >= 0 && w.turn < 180 : w.turn === null, w.name);
  }
});
test('well-known water is where it should be', () => {
  near('Lake Taupō / Taupōmoana', -38.8, 175.9, 8000);
  near('Lake Wairarapa', -41.21, 175.25, 4000);
  near('Ōtaki River', -40.84, 175.31, 3000);
  near('Park River', -40.77, 175.4, 3000);
  near('Milford Sound / Piopiotahi', -44.6, 167.85, 9000);
  near('Cook Strait / Te Moana-o-Raukawa', -41.25, 174.5, 1000);
});
test('big water is named from further off', () => {
  assert.ok(reach(named('Whanganui River')[0]) > 5 * reach(named('Park River')[0]));
  assert.ok(reach(named('Lake Taupō / Taupōmoana')[0]) > 100000);
});
test('names are the right way up, and long ones go on to a second line', () => {
  assert.deepEqual([0, 90, 91, 180, -100, 270].map(upright), [0, 90, -89, 0, 80, 90]);
  assert.deepEqual(linesOf({ name: 'Cook Strait / Te Moana-o-Raukawa', kind: 'sea' }), ['Cook Strait /', 'Te Moana-o-Raukawa']);
  assert.deepEqual(linesOf({ name: 'Waiau Toa / Clarence River', kind: 'river' }), ['Waiau Toa / Clarence River']);
});

const inside = [0, 0, 1000, 1000], at = (name, x, y, more = {}) => ({ w: { name, kind: 'river', km: 20, turn: 90 }, x, y, deg: 0, d: 9000, state: fresh(), ...more });
test('names keep off what is there, off each other and off the edges', () => {
  const boxes = [[380, 460, 460, 540, null]];
  const up = choose([at('A River', 420, 500), at('B River', 700, 500), at('C River', 705, 502, { d: 9500 }), at('D River', 5, 500)], boxes, { inside, most: 9, now: 0 });
  assert.deepEqual(up.map((c) => c.w.name), ['B River', 'C River']); // one on each side of the water
  assert.ok(up[0].y < 500 && up[1].y > 502);
  assert.ok(boxes.length > 1);
});
test('a river is named again only further along, and the nearest come first', () => {
  const up = choose([at('A River', 300, 500), at('A River', 300 + AGAIN - 40, 500), at('A River', 300 + AGAIN + 40, 500)], [], { inside, most: 9, now: 0 });
  assert.equal(up.length, 2);
  assert.deepEqual(choose([at('Far', 300, 300, { d: 20000 }), at('Near', 300, 600)], [], { inside, most: 1, now: 0 }).map((c) => c.w.name), ['Near']);
  assert.equal(choose([at('Told', 300, 300)], [], { inside, most: 9, now: 0, taken: new Set(['Told']) }).length, 0);
});
test('a name that was taken down stays down for a moment', () => {
  const c = at('A River', 500, 500), go = (boxes, now) => choose([{ ...c }], boxes, { inside, most: 9, now }).length, block = () => [[300, 300, 700, 700, null]];
  assert.deepEqual([go([], 0), go(block(), 10), go([], 20), go([], 20 + REST)], [1, 0, 0, 1]);
});
test('a slanted name covers a row of small boxes', () => {
  const b = boxesOf({ name: 'Waiohine River', kind: 'river' }, 100, 100, 45);
  assert.ok(b.length > 3 && b.every(([x0, y0, x1, y1]) => Math.abs((x0 + x1) - (y0 + y1)) < 1e-6));
});

const area = (id) => JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url)));
test('roads are named where they are, on their own area only', () => {
  const roads = roadNames('ruahine', area('ruahine').access.names), mangleton = roads.filter((w) => w.name === 'Mangleton Road');
  assert.ok(mangleton.some((w) => distance(w.lat, w.lon, -39.6661, 176.2903) < 5000));
  for (const w of roads) assert.ok(w.region === 'ruahine' && w.kind === 'road' && w.turn >= 0 && w.turn < 180 && w.km > 0, w.name);
  assert.deepEqual(linesOf(mangleton[0]), ['Mangleton Road']);
  assert.ok(reach(mangleton[0]) < 20000);
  assert.deepEqual(roadNames('ruahine'), []);
});
