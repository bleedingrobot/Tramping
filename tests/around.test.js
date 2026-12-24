import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
// Vite reads .json without being told what it is; node wants telling.
registerHooks({ load: (url, ctx, next) => next(url, url.endsWith('.json') ? { ...ctx, importAttributes: { type: 'json' } } : ctx) });
const { rows } = await import('../src/look/around.js');
const { pointing, bearingOf } = await import('../src/look/compass.js');

const near = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
test('an upright phone looks the way its back points', () => {
  for (const [alpha, want] of [[0, 0], [90, 270], [180, 180], [270, 90]]) assert.ok(near(bearingOf(pointing(alpha, 90, 0)), want) < 0.01, `${alpha}`);
  assert.ok(Math.abs(pointing(0, 110, 0).out[2] - Math.sin(20 * Math.PI / 180)) < 1e-9); // tipped back 20 degrees looks up
});
test('a phone lying flat leads with its top edge', () => {
  for (const [alpha, want] of [[0, 0], [90, 270], [45, 315]]) assert.ok(near(bearingOf(pointing(alpha, 5, 0)), want) < 0.01, `${alpha}`);
});
test('names never cover each other, even across north', () => {
  const seen = Array.from({ length: 120 }, (_, i) => ({ bearing: (i * 37.3) % 360, angle: i % 7, d: 1000 + i * 150, hut: { name: `Peak ${i}`, alt: 900 + i, peak: i % 3 > 0 } }));
  const out = rows(seen, 6, () => 110), w = 110 / 6;
  assert.ok(out.length > 40);
  for (const a of out) for (const b of out) if (a !== b && a.row === b.row) assert.ok((b.bearing - a.bearing + 360) % 360 >= w, `${a.hut.name} ${b.hut.name}`);
});
