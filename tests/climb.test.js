import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { gains } from '../src/climb.js';
import { buildNetwork, decode, findWay, joinCamps } from '../src/network.js';

const total = (h) => { const { up, down } = gains(h); return [up.at(-1), down.at(-1)]; };
test('bumps are left out, and the climb less the descent is the rise from start to finish', () => {
  assert.deepEqual(total([100, 104, 99, 103, 200]), [101, 1]);
  assert.deepEqual(total([100, 200, 150, 250]), [200, 50]);
  assert.deepEqual(total([100, 103]), [3, 0]);
  for (const h of [[100, 96, 200, 190, 195, 180, 300], [5, 1, 30, 2, 8, 4]]) { const [up, down] = total(h); assert.equal(up - down, h.at(-1) - h[0]); assert.deepEqual(total([...h].reverse()), [down, up]); }
});
test('every track has the shape of the ground, and its climb and descent agree with it', () => {
  const root = new URL('../public/range/', import.meta.url);
  let tracks = 0;
  for (const f of readdirSync(root).filter((x) => x.endsWith('.json'))) for (const e of JSON.parse(readFileSync(new URL(f, root))).edges ?? []) {
    const h = decode(e.rise).map((p) => Math.round(p[1] * 1e5));
    assert.deepEqual(total(h), [e.up, e.down], `${f} ${e.name}`);
    tracks++;
  }
  assert.ok(tracks > 5000);
});
test('a track cut by a campsite keeps its climb, split where the ground rises and falls', () => {
  const data = JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url))), n = buildNetwork(data);
  const e = n.lines.filter((l) => (n.steps.get(l.a) ?? []).some((s) => s.e === l) && l.a !== l.b).sort((a, b) => Math.min(b.up, b.down) - Math.min(a.up, a.down))[0], mid = e.points[e.points.length >> 1];
  joinCamps(n, [{ id: 'mid', lat: mid[0], lon: mid[1] }]);
  n.places.a = e.a; n.places.b = e.b;
  const [one, two] = [findWay(n, 'a', 'mid'), findWay(n, 'mid', 'b')], back = findWay(n, 'mid', 'a');
  assert.ok(Math.abs(one.up + two.up - e.up) < 1 && Math.abs(one.down + two.down - e.down) < 1);
  assert.ok(Math.abs(back.up - one.down) < 1 && Math.abs(back.down - one.up) < 1);
});
