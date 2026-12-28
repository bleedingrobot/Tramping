import test from 'node:test';
import assert from 'node:assert/strict';
import { around, fit, near, roomy } from '../src/angles.js';

const close = (a, b, within = 1e-6) => assert.ok(Math.abs(a - b) <= within, `${a} is not ${b}`);

test('a turned box still fills the screen', () => {
  for (const [w, h] of [[412, 915], [1440, 900]]) for (let by = -Math.PI; by < Math.PI; by += 0.17) for (const [x, y] of [roomy(w, h, by), roomy(w, h)]) {
    for (const [cx, cy] of [[w / 2, h / 2], [-w / 2, h / 2]]) {
      const [a, b] = around(cx, cy, -by); // a corner of the screen, as the box has it
      assert.ok(Math.abs(a) <= w / 2 + x && Math.abs(b) <= h / 2 + y);
    }
  }
  assert.deepEqual(roomy(412, 915, 0), [0, 0]);
});

test('angles take the short way round', () => {
  close(near(Math.PI * 1.5), -Math.PI / 2);
  assert.equal(near(Math.PI * 2), 0);
  close(near(-Math.PI * 1.25), Math.PI * 0.75);
});

test('places fit the clear part of the screen, whichever way the map is turned', () => {
  const points = [[230, 160], [231, 160], [231, 162], [230, 162]], room = [30, 40, 342, 400], screen = [412, 915];
  for (const by of [0, 0.4, Math.PI / 2, -2]) {
    const { zoom, middle } = fit(points, room, screen, by, { most: 18, least: 6, step: 0.5 }), k = 2 ** zoom;
    const seen = points.map(([x, y]) => { const [a, b] = around((x - middle[0]) * k, (y - middle[1]) * k, by); return [a + 206, b + 457.5]; });
    for (const [x, y] of seen) assert.ok(x >= 29.9 && x <= 342.1 && y >= 39.9 && y <= 400.1, `${x}, ${y} at ${by}`);
    const xs = seen.map((p) => p[0]), ys = seen.map((p) => p[1]), grow = Math.min(312 / (Math.max(...xs) - Math.min(...xs)), 360 / (Math.max(...ys) - Math.min(...ys)));
    assert.ok(grow < Math.SQRT2, 'and no further out than it has to be');
    assert.equal(zoom % 0.5, 0);
  }
  assert.equal(fit([[230, 160]], room, screen, 1, { most: 15, least: 6, step: 0.5 }).zoom, 15); // one place alone
});
