import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { KINDS, levelFor, read } from '../src/look/glyphs.js';
import { REALM, leanOf, offshore } from '../src/look/ink.js';

const art = JSON.parse(readFileSync(new URL('../src/data/treasure.json', import.meta.url)));
const file = readFileSync(new URL('../public/terrain/nz/treasure.bin', import.meta.url));
const places = read(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength));

test('every map style has a picture to choose it by', () => {
  const styles = [...readFileSync(new URL('../src/look.js', import.meta.url), 'utf8').match(/MAPS = (.*);/)[1].matchAll(/\['(\w+)',/g)].map((m) => m[1]);
  assert.ok(styles.includes('treasure'));
  for (const k of styles) assert.ok(existsSync(new URL(`../public/art/style-${k}.webp`, import.meta.url)), k);
});
test('every kind of drawing is on the picture', () => {
  assert.ok(existsSync(new URL('../public/art/treasure.webp', import.meta.url)));
  for (const k of [...KINDS, 'rose']) { assert.ok(art.boxes[k]?.length, k); for (const [x, y, w, h] of art.boxes[k]) assert.ok(x >= 0 && y >= 0 && x + w <= art.size && y + h <= art.size, k); }
});
test('the drawings lie in the country, the ones seen from furthest off first', () => {
  assert.ok(places.n > 50000);
  for (let i = 0; i < places.n; i++) {
    assert.ok(places.x[i] <= REALM.w && places.z[i] <= REALM.h && places.kind[i] < KINDS.length);
    if (i) assert.ok(places.first[i] <= places.first[i - 1]);
  }
});
test('from any height there are enough drawings to fill the map, and few enough to draw', () => {
  const shown = (reach) => { const l = levelFor(reach); let n = 0; while (n < places.n && places.first[n] > l) n++; return n; };
  assert.ok(shown(1500000) > 45, `${shown(1500000)} for the whole country`);
  assert.ok(shown(60000) > 5000); assert.ok(shown(300000) < 3000);
});
test('there are monsters and ships to see from far off', () => {
  const far = new Set();
  for (let i = 0; i < places.n && places.first[i] > levelFor(900000); i++) far.add(KINDS[places.kind[i]]);
  for (const k of ['snowy', 'volcano', 'monster', 'whale', 'ship']) assert.ok(far.has(k), k);
});
test('distance to the coast grows away from land', () => {
  const land = new Uint8Array(49); land[24] = 1;
  const d = offshore(land, 7, 7);
  assert.equal(d[24], 0); assert.equal(d[23], 1); assert.equal(d[21], 3); assert.ok(Math.abs(d[16] - Math.SQRT2) < 1e-5);
});
test('the ground leans the way it climbs', () => {
  const w = 5, data = Float32Array.from({ length: 25 }, (_, i) => (i % w) * 10), l = leanOf({ data, w, h: 5 }, 10, 0, 0, 4).array;
  assert.ok(l[12 * 4] > 80); assert.equal(l[12 * 4 + 1], 0); // 45 degrees up to the east
});
