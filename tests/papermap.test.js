import test from 'node:test';
import assert from 'node:assert/strict';
import { fromNztm, toNztm, trueNorth } from '../src/gridref.js';
import { FRONT, SCALES, SHEETS, exits, frontOf, isOn, layOut, onGrid } from '../src/paperpages.js';
import { pdfOf } from '../src/pdf.js';
import huts from '../src/data/huts.json' with { type: 'json' };

/** Points every 100 m along corners given in kilometres. */
const walk = (...at) => at.slice(1).flatMap((b, i) => { const a = at[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 10); return Array.from({ length: n + 1 }, (_, j) => [1800000 + (a[0] + (b[0] - a[0]) * j / n) * 1000, 5400000 + (a[1] + (b[1] - a[1]) * j / n) * 1000]); });
const covered = (points, pages, scale) => points.every((p) => pages.some((q) => isOn(q, p, 10 * scale / 1000)));

test('a place on the grid turns back into the same place', () => {
  for (const h of huts) { const at = toNztm(h.lat, h.lon), back = fromNztm(at.e, at.n); assert.ok(Math.abs(back.lat - h.lat) < 1e-7 && Math.abs(back.lon - h.lon) < 1e-7, h.name); }
});
test('true north leans to the right of the grid east of 173 degrees, and to the left west of it', () => {
  assert.ok(Math.abs(trueNorth(-41, 173)) < 0.001);
  assert.ok(Math.abs(trueNorth(-40.9, 175.4) - 1.57) < 0.05);
  assert.ok(trueNorth(-45, 168) < -3);
});
test('a page is as large on the ground as its scale says', () => {
  const [page] = layOut(walk([0, 0], [1, 1]), 50000);
  assert.equal(Math.round(page.east - page.west), SHEETS[page.kind].map.w * 50);
  assert.equal(Math.round(page.north - page.south), SHEETS[page.kind].map.h * 50);
});
test('a short trip is one page, and a wide one lies on its side', () => {
  assert.deepEqual(layOut(walk([0, 0], [6, 9]), 50000).map((p) => p.kind), ['tall']);
  assert.deepEqual(layOut(walk([0, 0], [11, 5]), 50000).map((p) => p.kind), ['wide']);
});
test('every bit of a long way is on a page, well inside its edge', () => {
  const ways = [walk([0, 0], [40, 0]), walk([0, 0], [0, 45]), walk([0, 0], [30, 30]), walk([0, 0], [12, 3], [14, 20], [2, 22], [0, 0]), walk([0, 0], [20, 10], [0, 0])];
  for (const scale of SCALES) for (const w of ways) assert.ok(covered(w, layOut(w, scale), scale));
});
test('going back the same way takes no more pages', () => {
  assert.equal(layOut(walk([0, 0], [30, 5], [0, 0]), 50000).length, layOut(walk([0, 0], [30, 5]), 50000).length);
});
test('each page says which one carries on', () => {
  const w = walk([0, 0], [0, 25]), pages = layOut(w, 50000);
  assert.ok(pages.length > 1);
  assert.deepEqual(exits(w, pages, 0).map((x) => x.to), [1]);
  assert.ok(exits(w, pages, 1).some((x) => x.to === 0));
});
test('two places far apart with no track between are still laid out', () => {
  const w = [...walk([0, 0], [1, 0]), ...walk([60, 60], [61, 60])];
  assert.ok(covered(w, layOut(w, 50000), 50000));
  assert.ok(onGrid([{ points: [[-41, 175], [-41.1, 175]] }]).length > 100); // a straight leg is filled in
});
test('the overview holds every page', () => {
  const w = walk([0, 0], [30, 30]), pages = layOut(w, 50000), front = frontOf(w, pages);
  assert.ok(pages.every((p) => isOn(front, [p.west, p.south]) && isOn(front, [p.east, p.north])));
  assert.equal(Math.round(front.east - front.west), FRONT.map.w * front.scale / 1000);
});
test('the PDF has A4 pages and points to its parts correctly', () => {
  const bytes = pdfOf([{ jpeg: Uint8Array.of(255, 216, 255, 217), w: 10, h: 14, wide: false }, { jpeg: Uint8Array.of(255, 216, 255, 217), w: 14, h: 10, wide: true }], 'Tūtaekurī');
  const text = Buffer.from(bytes).toString('latin1');
  assert.match(text, /\/Count 2/);
  assert.match(text, /MediaBox \[0 0 595\.276 841\.89\][^]*MediaBox \[0 0 841\.89 595\.276\]/);
  const table = +/startxref\n(\d+)/.exec(text)[1];
  assert.equal(text.slice(table, table + 4), 'xref');
  text.slice(table).split('\n').slice(3, 12).forEach((l, i) => assert.ok(text.slice(+l.slice(0, 10)).startsWith(`${i + 1} 0 obj`)));
});
