import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { drawing, progress, unpack, within } = await import('../src/araroa.js');
const { distance, onMap, sheetOf } = await import('../src/geo.js');
const { sections } = unpack(JSON.parse(readFileSync(new URL('../src/data/araroa.json', import.meta.url))));
const main = sections.filter((s) => !s.bypass), tararua = sections.find((s) => s.name === 'Tararua Ranges');
const long = (p) => p.slice(1).reduce((n, q, i) => n + distance(p[i][0], p[i][1], q[0], q[1]), 0) / 1000;
/** A recording along a line, with a point at least every 100 m. */
const walk = (points, east = 0) => points.flatMap((p, i) => {
  const q = points[i + 1] ?? p, n = Math.max(1, Math.ceil(distance(...p, ...q) / 100));
  return Array.from({ length: n }, (_, k) => [p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n + east, null, null]);
});

test('the trail runs from Cape Reinga to Bluff in order, each section starting where the last one stopped', () => {
  assert.ok(distance(...main[0].points[0], -34.4267, 172.6776) < 100);
  assert.ok(distance(...main.at(-1).points.at(-1), -46.6137, 168.3582) < 1500);
  const gaps = main.slice(1).filter((s, i) => distance(...main[i].points.at(-1), ...s.points[0]) > 200).map((s) => s.name);
  assert.deepEqual(gaps, ['Queen Charlotte Track', 'Rakaia River to Rangitata River', 'Two Thumb Track', 'Mavora Walkway']); // the ferries, two rivers no one should wade, and Lake Wakatipu
});
test('the lines are as long as the Trust\'s, though simplified', () => {
  for (const s of sections) assert.ok(Math.abs(long(s.points) - s.km) < s.km * 0.04 + 0.1, `${s.name} ${long(s.points)} ${s.km}`);
  const km = main.reduce((n, s) => n + s.km, 0);
  assert.ok(km > 3000 && km < 3150, km);
});
test('every bypass belongs to a section, and every section is on a map', () => {
  for (const s of sections) {
    if (s.bypass) assert.ok(main.some((x) => x.n === s.bypass), s.name);
    const id = sheetOf(s.points) ?? sheetOf(s.points.slice(0, Math.ceil(s.points.length / 2)));
    assert.ok(id && within(id, s.points).length, s.name);
  }
});
test('nothing is walked until a tramp has been on it', () => {
  const w = progress(sections, []);
  assert.equal(w.done, 0);
  assert.equal(w.extra, 0);
});
test('a tramp counts for the stretch it covered, a little off the line or not, and only once', () => {
  const part = tararua.points.slice(100, 300), off = part.map(([lat, lon]) => [lat + 0.0002, lon, null, null]), km = long(part);
  const w = progress(sections, [off]);
  assert.ok(Math.abs(w.done - km) < 0.3, `${w.done} of ${km}`);
  assert.equal(w.of.get(tararua).done, w.done);
  assert.equal(progress(sections, [off, [...off]]).done, w.done);
});
test('it works as well at both ends of the country', () => {
  for (const s of [main[0], main.at(-1)]) assert.ok(progress(sections, [walk(s.points, 0.0003)]).of.get(s).done > s.km * 0.99, s.name);
});
test('crossing the trail is not walking it', () => {
  const [lat, lon] = tararua.points[200], over = Array.from({ length: 41 }, (_, i) => [lat + (i - 20) * 0.0002, lon + (i - 20) * 0.0005, null, null]);
  assert.ok(progress(sections, [over]).done < 0.4);
});
test('bypasses are counted apart from the trail', () => {
  const s = sections.find((x) => x.name === 'Lake Wakatipu Hazard Zone Bypass'), w = progress(sections, [walk(s.points)]);
  assert.ok(w.extra > s.km * 0.95);
  assert.ok(w.done < 1);
});
test('lines are cut at the edge of an area\'s map', () => {
  const id = 'tararua', s = sections.find((x) => within(id, x.points).length && !x.points.every((p) => onMap(id, ...p))), pieces = within(id, s.points);
  for (const [lat, lon] of pieces.flat()) assert.ok(onMap(id, lat - 1e-6, lon - 1e-6) || onMap(id, lat + 1e-6, lon + 1e-6) || onMap(id, lat + 1e-6, lon - 1e-6) || onMap(id, lat - 1e-6, lon + 1e-6));
  assert.ok(pieces.reduce((n, p) => n + long(p), 0) < s.km);
});
test('the drawing shows what is walked', () => {
  const none = drawing(sections, progress(sections, []).of), some = drawing(sections, progress(sections, [tararua.points.map((p) => [...p, null, null])]).of);
  assert.match(none, /class="done" d=""/);
  assert.match(some, /class="done" d="M/);
});
