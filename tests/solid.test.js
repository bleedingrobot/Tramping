import test from 'node:test';
import assert from 'node:assert/strict';
import { solid, stl } from '../src/look/solid.js';
import { REGIONS } from '../src/geo.js';

const region = REGIONS.find((r) => r.id === 'aorangi'), w = 60, h = 70;
const grid = { w, h, data: Float32Array.from({ length: w * h }, (_, i) => 400 + 380 * Math.sin(i % w / 7) * Math.cos((i / w | 0) / 9)) };
const { triangles: t } = solid(region, grid, [{ lat: region.lat, lon: region.lon ?? 175.37 }]);

test('the block and its houses are watertight, with every face outwards', () => {
  const edges = new Map(), key = (i) => [0, 1, 2].map((k) => t[i + k].toFixed(4)).join();
  let volume = 0;
  for (let i = 0; i < t.length; i += 9) {
    const p = [key(i), key(i + 3), key(i + 6)];
    for (let k = 0; k < 3; k++) { const e = `${p[k]}|${p[(k + 1) % 3]}`; edges.set(e, (edges.get(e) ?? 0) + 1); }
    const [a, b, c, d, e, f, g, m, n] = t.subarray(i, i + 9);
    volume += (a * (e * n - f * m) - b * (d * n - f * g) + c * (d * m - e * g)) / 6;
  }
  for (const [e, n] of edges) assert.equal(edges.get(e.split('|').reverse().join('|')), n, `open edge ${e}`);
  assert.ok(volume > 0);
});
test('the file holds every triangle and fits a common printer', () => {
  const f = stl(t, 'Aorangi');
  assert.equal(f.byteLength, 84 + t.length / 9 * 50);
  assert.equal(new DataView(f).getUint32(80, true), t.length / 9);
  assert.ok(Math.max(...t) <= 180.001 && Math.min(...t) >= 0);
});
