import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { flightOf, sketch, stopAt, unpack, waitFor } = await import('../src/explorers.js');
const { MAPS, distance, onMap } = await import('../src/geo.js');
const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const raw = read('../src/data/explorers.json'), told = read('../scripts/explorers.json'), all = raw.map(unpack);

test('every journey lies on the map it opens, from its first stop to its last', () => {
  assert.equal(new Set(all.map((j) => j.id)).size, all.length);
  for (const j of all) {
    assert.ok(MAPS.some((r) => r.id === j.region), j.id);
    assert.ok(j.points.every((p) => onMap(j.region, p[0], p[1])), j.id);
    assert.ok(distance(...j.points[0], ...j.stops[0].at) < 5 && distance(...j.points.at(-1), ...j.stops.at(-1).at) < 5, j.id);
    assert.equal(j.points.length, j.along.length);
  }
});
test('the stops come in order along the line, and each is beside it', () => {
  for (const j of all) j.stops.forEach((s, i) => {
    assert.ok(!i || s.km > j.stops[i - 1].km, `${j.id} ${s.name}`);
    const k = j.along.findIndex((km) => km >= s.km - 1e-6);
    assert.ok(distance(...j.points[k], ...s.at) < 80, `${j.id} ${s.name}`);
    assert.equal(stopAt(j.stops, s.km), i);
  });
});
test('the stories on the site are the ones kept by hand, with where they come from', () => {
  assert.deepEqual(raw.map((j) => j.stops.map((s) => [s.name, s.text, s.quote])), told.map((j) => j.stops.map((s) => [s.name, s.text, s.quote])), 'run scripts/explorers.py');
  for (const j of told) {
    assert.ok(j.about && j.line && j.sources.length, j.id);
    assert.ok(j.sources.every(([name, url]) => name && url.startsWith('https://')), j.id);
    assert.ok(j.stops.every((s) => !s.quote || s.quote.length === 2), j.id);
    assert.ok(!/[—–]/.test(JSON.stringify(j)), j.id);
  }
});
test('a flight waits long enough to read, and does not go on for ever', () => {
  for (const j of all) {
    const { secs, far } = flightOf(j.km), whole = secs + j.stops.reduce((n, s) => n + waitFor(s), 0);
    assert.ok(whole > 40 && whole < 260 && far >= 4300, `${j.id} ${whole}`);
    assert.ok(!sketch(j).includes('NaN'), j.id);
  }
});
