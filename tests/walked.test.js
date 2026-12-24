import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork } from '../src/network.js';
import { newKm, percent, walkedOf } from '../src/walked.js';

// Places in metres east and north of a spot in the Tararuas.
const at = (x, y) => [-40.8 + y / 111320, 175.4 + x / (111320 * Math.cos(40.8 * Math.PI / 180))];
const path = (...ps) => ps.map(([x, y]) => at(x, y));
function encode(points) {
  let out = '', lat = 0, lon = 0;
  const put = (n) => { let v = n < 0 ? ~(n << 1) : n << 1; while (v >= 32) { out += String.fromCharCode((32 | (v & 31)) + 63); v >>= 5; } out += String.fromCharCode(v + 63); };
  for (const p of points) { const a = Math.round(p[0] * 1e5), b = Math.round(p[1] * 1e5); put(a - lat); put(b - lon); lat = a; lon = b; }
  return out;
}
const edge = (a, b, ps, more = {}) => ({ a, b, kind: 'track', name: '', km: ps.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - ps[i][0], p[1] - ps[i][1]), 0) / 1000, up: 0, down: 0, line: encode(path(...ps)), ...more });
const net = (...edges) => buildNetwork({ places: {}, edges });
/** A recording along some corners, with a point every 12 m that wanders up to `off` metres to each side. */
function record(corners, off = 0) {
  const out = [];
  for (let i = 1; i < corners.length; i++) {
    const [a, b] = [corners[i - 1], corners[i]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 12);
    for (let k = 0; k <= n; k++) { const w = off * Math.sin((k * 12) / 90); out.push(at(a[0] + (b[0] - a[0]) * k / n - (b[1] - a[1]) / d * w, a[1] + (b[1] - a[1]) * k / n + (b[0] - a[0]) / d * w)); }
  }
  return out;
}
const near = (a, b, by = 0.08) => assert.ok(Math.abs(a - b) <= by, `${a} is not about ${b}`);

test('a walked track counts in full, though the recording wanders 45 m off it', () => {
  const w = walkedOf(net(edge(0, 1, [[0, 0], [3000, 0]], { name: 'Long Track' })), [record([[0, 0], [3000, 0]], 45)]);
  assert.equal(percent(w.done, w.km), 100);
  assert.equal(w.lines[0].todo.length, 0);
  assert.equal(w.names[0].name, 'Long Track');
});

test('turning back part way leaves the rest to do', () => {
  const w = walkedOf(net(edge(0, 1, [[0, 0], [1000, 0], [3000, 0]])), [record([[0, 0], [1800, 0], [0, 0]], 15)]);
  near(w.done, 1.8);
  assert.equal(w.lines[0].done.length, 1);
  assert.equal(w.lines[0].todo.length, 1);
  assert.deepEqual(w.lines[0].done[0].at(-1), w.lines[0].todo[0][0]);
});

test('tracks that cross or leave the one walked are not coloured', () => {
  const n = net(edge(0, 1, [[0, 0], [1500, 0]]), edge(1, 2, [[1500, 0], [3000, 0]]), edge(1, 3, [[1500, 0], [2700, 500]]), edge(4, 5, [[700, -900], [700, 900]]));
  const w = walkedOf(n, [record([[0, 0], [3000, 0]], 20)]);
  near(w.done, 3);
  assert.equal(w.lines[2].done.length + w.lines[3].done.length, 0);
});

test('two tramps add up, and only new ground counts as new', () => {
  const n = net(edge(0, 1, [[0, 0], [3000, 0]])), a = record([[0, 0], [2000, 0]]), b = record([[1500, 0], [3000, 0]]);
  assert.equal(percent(walkedOf(n, [a, b]).done, 3), 100);
  near(newKm(n, b, [a]), 1);
  near(newKm(n, a, [a]), 0);
});

test('a hole in a recording is not filled in', () => {
  const w = walkedOf(net(edge(0, 1, [[0, 0], [4000, 0]])), [[...record([[0, 0], [1000, 0]]), ...record([[3000, 0], [4000, 0]])]]);
  near(w.done, 2, 0.15);
});

test('closed tracks and unofficial routes are extra', () => {
  const w = walkedOf(net(edge(0, 1, [[0, 0], [1000, 0]]), edge(1, 2, [[1000, 0], [2000, 0]], { kind: 'osm' }), edge(2, 3, [[2000, 0], [3000, 0]], { kind: 'closed' })), [record([[0, 0], [3000, 0]])]);
  near(w.km, 1, 0.01); near(w.done, 1); near(w.extra, 2);
});

test('percentages do not round up to finished or down to nothing', () => {
  assert.deepEqual([percent(0, 500), percent(0.4, 500), percent(499, 500), percent(500, 500), percent(0, 0)], [0, 1, 99, 100, 0]);
});

test('walking one real track end to end colours that track and little else', () => {
  const n = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/tararua.json', import.meta.url))));
  const i = n.lines.reduce((best, l, k) => (l.kind === 'track' && l.name && l.km > (n.lines[best]?.km ?? 0) ? k : best), -1), w = walkedOf(n, [n.lines[i].points]);
  assert.equal(w.lines[i].todo.length, 0);
  assert.ok(w.done >= n.lines[i].km * 0.99 && w.done < n.lines[i].km + 1.5, `${w.done} km for a ${n.lines[i].km} km track`);
  assert.equal(walkedOf(n, []).done, 0);
});

test('with no recordings at all, nothing is walked and nothing breaks', () => {
  const w = walkedOf(net(edge(0, 1, [[0, 0], [3000, 0]], { name: 'Long Track' })), []);
  assert.equal(w.done, 0);
  assert.equal(w.lines[0].todo.length, 1);
});
