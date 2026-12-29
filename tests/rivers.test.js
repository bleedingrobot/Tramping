import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { unpack, unpackCreek, bend } = await import('../src/look/rivers.js');
const { MAPS, REGIONS, distance } = await import('../src/geo.js');

test('river lines unpack to places in New Zealand', () => {
  for (const { id } of REGIONS) {
    const { streams } = JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url)));
    assert.ok(streams.length, id);
    for (const l of streams) for (const [lat, lon] of unpack(l)) assert.ok(lat < -34 && lat > -47.5 && lon > 166 && lon < 179, `${id} ${lat} ${lon}`);
  }
});
test('every area has its creeks and its road names', () => {
  for (const { id } of MAPS) {
    const { creeks, access } = JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url)));
    assert.ok(Array.isArray(creeks), id); // run scripts/creeks.py
    for (const l of creeks) for (const [lat, lon] of unpackCreek(l)) assert.ok(l.length >= 4 && lat < -34 && lat > -47.5 && lon > 166 && lon < 179, `${id} ${lat} ${lon}`);
    if (access?.lines.length) assert.ok(Array.isArray(access.names), id); // run scripts/roadnames.py
  }
});
test('a stream whose name shows has a line under it', () => {
  const { creeks } = JSON.parse(readFileSync(new URL('../public/range/ruahine.json', import.meta.url)));
  for (const [name, lat, lon] of [['Sentry Box Stream', -39.6657, 176.292], ['Jumped Up Stream', -39.6551, 176.286]]) assert.ok(creeks.some((l) => unpackCreek(l).some((p) => distance(...p, lat, lon) < 400)), name);
});
test('bending a line keeps its ends', () => {
  const l = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }], b = bend(l);
  assert.deepEqual([b[0], b.at(-1)], [l[0], l[2]]);
  assert.ok(b.length > 3);
});
