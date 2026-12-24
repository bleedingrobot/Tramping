import test from 'node:test';
import assert from 'node:assert/strict';
import { planFlight } from '../src/look/flight.js';

// A straight walk of 10 km over a hill 1,200 m high: up for 5 km, then down. The walker heads towards -z.
const ground = (x, z) => Math.max(0, 1200 - Math.abs(z + 5000) * 0.24);
const at = (km) => ({ x: 0, z: -km * 1000, y: ground(0, -km * 1000) + 35 });
const started = performance.now();
const plan = planFlight({ at, total: 10, secs: 60, far: 4300, ground });
const took = performance.now() - started;

test('the camera is behind the walker on the way up and in front on the way down', () => {
  assert.ok(plan(0.25).front > 0.5, `up: ${plan(0.25).front}`);
  assert.ok(plan(0.8).front < -0.3, `down: ${plan(0.8).front}`);
});

test('the camera turns slowly and never jumps', () => {
  let most = 0;
  for (let s = 0; s < 60; s += 0.5) most = Math.max(most, Math.abs(plan((s + 0.5) / 60).turn - plan(s / 60).turn) / 0.5);
  assert.ok(most < 0.6, `${most} radians a second`);
});

test('the camera stays above the hill, and short or still walks work', () => {
  for (let f = 0; f <= 1; f += 0.05) {
    const { turn, up } = plan(f), me = at(f * 10), x = Math.sin(turn) * 4300, z = me.z + Math.cos(turn) * 4300;
    assert.ok(me.y + Math.tan(up) * 4300 > ground(x, z), `at ${f}`);
  }
  const still = planFlight({ at: () => ({ x: 0, y: 0, z: 0 }), total: 0, secs: 30, far: 4300, ground: () => 0 });
  assert.ok([0, 0.5, 1].every((f) => Object.values(still(f)).every(Number.isFinite)));
  assert.ok(took < 1500, `${took} ms`);
});
