import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { unpack, bend } = await import('../src/look/rivers.js');

test('river lines unpack to places inside the four ranges', () => {
  const all = JSON.parse(readFileSync(new URL('../src/data/streams.json', import.meta.url)));
  assert.deepEqual(Object.keys(all).sort(), ['aorangi', 'ruahine', 'taranaki', 'tararua']);
  for (const lines of Object.values(all)) for (const l of lines) for (const [lat, lon] of unpack(l)) assert.ok(lat < -38.5 && lat > -42 && lon > 173 && lon < 177, `${lat} ${lon}`);
});
test('bending a line keeps its ends', () => {
  const l = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }], b = bend(l);
  assert.deepEqual([b[0], b.at(-1)], [l[0], l[2]]);
  assert.ok(b.length > 3);
});
