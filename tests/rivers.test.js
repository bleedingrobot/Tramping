import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { unpack, bend } = await import('../src/look/rivers.js');
const { REGIONS } = await import('../src/geo.js');

test('river lines unpack to places in New Zealand', () => {
  for (const { id } of REGIONS) {
    const { streams } = JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url)));
    assert.ok(streams.length, id);
    for (const l of streams) for (const [lat, lon] of unpack(l)) assert.ok(lat < -34 && lat > -47.5 && lon > 166 && lon < 179, `${id} ${lat} ${lon}`);
  }
});
test('bending a line keeps its ends', () => {
  const l = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }], b = bend(l);
  assert.deepEqual([b[0], b.at(-1)], [l[0], l[2]]);
  assert.ok(b.length > 3);
});
