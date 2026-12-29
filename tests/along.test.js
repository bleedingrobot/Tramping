import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork, findWay, onward, turned, trackAt, tellTrack, sameTrack } from '../src/network.js';
import { against } from '../src/pins.js';
import { legForTrack, addStop } from '../src/picker.js';

const net = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url))));
const huts = JSON.parse(readFileSync(new URL('../src/data/huts.json', import.meta.url)));
const id = (name) => huts.find((h) => h.region === 'tararua' && h.name === name).id;
const tap = (lat, lon, mpp = 5) => ({ lat, lon, reach: 10 * mpp, gap: (points) => against(points, lat, lon).m / mpp });
const middle = (points) => points[points.length >> 1];
const near = (p, q) => Math.hypot((p[0] - q[0]) * 111320, (p[1] - q[1]) * 85000);

const from = id('Alpha Hut'), usual = findWay(net, from, id('Kime Hut')), piece = usual.parts.reduce((a, b) => (b.edge.km > a.edge.km ? b : a));
const step = trackAt(net, tap(...middle(piece.points))).step;

test('a tap finds the track under the finger, and it is walked on from the last stop', () => {
  assert.equal(step.e, piece.edge);
  const v = onward(net, from, [], step), t = tellTrack(net, v);
  assert.ok(near(t.points[0], piece.points[0]) < 1, 'the way the quickest route goes');
  assert.ok(sameTrack(net, v, step));
  const way = findWay(net, from, id('Kime Hut'), [v]);
  assert.ok(Math.abs(way.km - usual.km) < 0.01, 'choosing a track already on the way changes nothing');
  assert.equal(way.twiceKm, 0);
});
test('turning a track round swaps its climb and descent, and the plan goes to its other end first', () => {
  const v = onward(net, from, [], step), a = tellTrack(net, v), b = tellTrack(net, turned(v));
  assert.equal(a.up, b.down); assert.equal(a.down, b.up); assert.notEqual(a.up, a.down);
  assert.notEqual(a.heading, b.heading);
  assert.deepEqual(a.points[0], b.points.at(-1));
  const way = findWay(net, from, id('Kime Hut'), [turned(v)]), on = way.parts.find((p) => p.edge === step.e && p.turned === !piece.turned);
  assert.ok(on, 'it is walked the way asked');
  assert.ok(way.km > usual.km);
  for (let i = 1; i < way.parts.length; i++) assert.ok(near(way.parts[i - 1].points.at(-1), way.parts[i].points[0]) < 60, 'the way has no gaps');
});
test('a plan goes along a chosen track that is not on its quickest way', () => {
  const on = new Set(usual.parts.map((p) => p.edge)), spots = [...net.steps.values()].flat().filter((s) => !s.back && !on.has(s.e) && s.e.km > 1 && near(middle(s.e.points), piece.points[0]) < 6000);
  assert.ok(spots.length);
  for (const s of spots) {
    const v = onward(net, from, [], s);
    if (!v) continue;
    const way = findWay(net, from, id('Kime Hut'), [v]);
    assert.ok(way.parts.some((p) => p.edge === s.e)); assert.ok(way.hours >= usual.hours - 1e-6);
  }
});
test('a way can stop where its last track does, and a round trip can end where it began', () => {
  const v = onward(net, from, [], step);
  assert.ok(near(findWay(net, from, null, [v]).parts.at(-1).points.at(-1), tellTrack(net, v).points.at(-1)) < 1);
  assert.ok(findWay(net, from, from, [v]).km > 0);
  assert.equal(findWay(net, from, from), null);
  assert.equal(findWay(net, from, null), null);
});
test('a track that has gone from the maps is passed over', () => {
  assert.equal(tellTrack(net, [-30, 170, -30.1, 170]), null);
  assert.equal(findWay(net, from, id('Kime Hut'), [[-30, 170, -30.1, 170]]).km, usual.km);
});
test('closed tracks are told apart', () => {
  const shut = net.lines.filter((l) => l.kind === 'closed').map((l) => trackAt(net, tap(...middle(l.points), 0.1))).filter((x) => x?.closed);
  assert.ok(shut.length);
});
test('tracks go in the leg after the last stop, and the next hut ends it', () => {
  const p = { days: [{ legs: [{ from: 'A', to: 'B', hours: 1 }] }] };
  legForTrack(p).via = [[1, 2, 3, 4]];
  assert.equal(legForTrack(p), p.days[0].legs[1]);
  addStop(p, 'B');
  assert.deepEqual(p.days[0].legs[1], { from: 'B', to: 'B', hours: '', via: [[1, 2, 3, 4]] });
});
test('every track is found again from the two points kept for it, the same way round', () => {
  const all = [...net.steps.values()].flat().filter((s) => !s.e.cut && s.e.km > 0.05), some = all.filter((_, i) => i % 23 === 0);
  let wrong = 0;
  for (const s of some) { const v = onward(net, from, [], s); if (v && (!sameTrack(net, v, s) || tellTrack(net, turned(v)).points[0] !== tellTrack(net, v).points.at(-1))) wrong++; }
  assert.equal(wrong, 0);
});
test('chosen tracks are kept in a backup, and odd ones are dropped', async () => {
  const { restore, state } = await import('../src/store.js');
  restore(JSON.stringify({ kind: 'tramping-record', visits: {}, plans: [{ id: 'viaplan', name: 'x', region: 'tararua', days: [{ legs: [{ from: 'A', to: 'B', via: [[1, 2, 3, 4], ['x', 2, 3, 4], [1]] }, { from: 'B', to: 'C' }] }] }] }), new Set());
  assert.deepEqual(state.plans.find((p) => p.id === 'viaplan').days[0].legs, [{ from: 'A', to: 'B', hours: '', via: [[1, 2, 3, 4]] }, { from: 'B', to: 'C', hours: '' }]);
});
