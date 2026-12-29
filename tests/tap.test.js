import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { pixelsTo, trackUnder, trampsAt } = await import('../src/tap.js');
const { against } = await import('../src/pins.js');

const M = 1 / 111320; // a metre of latitude
const line = (north) => [[-41 + north * M, 175], [-41 + north * M, 175.05]];
const tramp = (id, north, date) => ({ id, date, points: line(north) });
/** A tap so many metres north of the first line, with the map at `mpp` metres a pixel. */
const tap = (north, mpp = 5) => { const lat = -41 + north * M, lon = 175.02; return { lat, lon, reach: 10 * mpp, gap: (points) => against(points, lat, lon).m / mpp }; };
const ids = (list) => list.map((t) => t.id);

test('a tap picks the tramp under the finger and not one further off', () => {
  const list = [tramp('a', 0, '2026-01-01'), tramp('b', 400, '2026-02-01')];
  assert.deepEqual(ids(trampsAt(list, tap(30))), ['a']);
  assert.deepEqual(ids(trampsAt(list, tap(380))), ['b']);
  assert.deepEqual(ids(trampsAt(list, tap(200))), []);
});
test('tramps that share a track are all found, the latest first', () => {
  assert.deepEqual(ids(trampsAt([tramp('a', 0, '2025-01-01'), tramp('b', 12, '2026-01-01')], tap(0))), ['b', 'a']);
});
test('a coloured track opens the tramp that walked it, though the recording is a little way off', () => {
  const list = [tramp('a', 55, '2026-01-01'), tramp('b', 900, '2026-01-01')];
  assert.deepEqual(ids(trampsAt(list, tap(0, 1))), []);
  assert.deepEqual(ids(trampsAt(list, tap(0, 1), [line(0)])), ['a']);
  assert.deepEqual(ids(trampsAt(list, tap(0, 1), [line(300)])), []);
});
test('pixels to a line stop at its ends and at its breaks', () => {
  assert.equal(pixelsTo([{ x: 0, y: 0 }, { x: 10, y: 0 }], 5, 3), 3);
  assert.equal(pixelsTo([{ x: 0, y: 0 }, { x: 10, y: 0 }], 14, 3), 5);
  assert.equal(pixelsTo([{ x: 0, y: 0 }, null, { x: 10, y: 0 }], 5, 0), 5);
  assert.equal(pixelsTo([null, null], 5, 0), Infinity);
});
test('a tap finds the guided route or track under it, the guided route first where they run together', () => {
  const route = { points: line(20) }, track = { points: line(0) }, far = { points: line(400) };
  const at = (north) => trackUnder([route], [far, track], tap(north).gap);
  assert.equal(at(0), route);
  assert.equal(at(400), far);
  assert.equal(at(200), undefined);
  assert.equal(trackUnder([], [track], tap(10).gap), track);
  assert.equal(trackUnder([{ points: line(60) }], [track], tap(0).gap), track, 'a track right under the finger beats a route further off');
});
