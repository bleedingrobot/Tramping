import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { areaOf } from '../src/areas.js';
import { MAPS } from '../src/geo.js';
import { buildNetwork, findWay, joinCamps } from '../src/network.js';
import { bandOf, climbsOn, descentsOn, hardest, profileOf, readLine, steepAt, strips } from '../src/steep.js';

const at = (f) => new URL(`../${f}`, import.meta.url), read = (f) => JSON.parse(readFileSync(at(f)));
/** A line of heights from the slopes of its stretches: [metres along, metres up]. */
const line = (...runs) => { const out = [{ m: 0, alt: 0, lat: -41, lon: 175 }]; for (const [far, up] of runs) { const a = out.at(-1); for (let k = 1; k <= far / 25; k++) out.push({ m: a.m + 25 * k, alt: a.alt + up * 25 * k / far, lat: -41, lon: 175 }); } return out; };

test('a climb starts where the ground steepens and ends at the top', () => {
  const [c, ...rest] = climbsOn(line([3000, 60], [2000, 600], [1000, 10]));
  assert.equal(rest.length, 0);
  assert.deepEqual([c.from, c.to, Math.round(c.up)], [3000, 5000, 600]);
  assert.ok(Math.abs(c.slope - 16.7) < 0.1 && Math.abs(c.most - 16.7) < 0.1);
});

test('a small dip does not end a climb, and a real descent does', () => {
  assert.equal(climbsOn(line([1000, 300], [200, -30], [1000, 300])).length, 1);
  assert.equal(climbsOn(line([1000, 300], [500, -150], [1000, 300])).length, 2);
});

test('gentle or low ground has no climbs', () => {
  assert.deepEqual(climbsOn(line([5000, 250])), []);
  assert.deepEqual(climbsOn(line([300, 80])), []);
});

test('a way down is a climb the other way', () => {
  const [d] = descentsOn(line([1000, 0], [1000, -400], [1000, 0]));
  assert.deepEqual([d.from, d.to, Math.round(d.up)], [1000, 2000, 400]);
});

test('heights are read the right way round, and through a campsite half way along', () => {
  const pts = [[-41, 175], [-41.01, 175], [-41.02, 175]], enc = (list) => { let out = '', p = [0, 0]; for (const q of list) for (const k of [0, 1]) { const v = Math.round(q[k] * 1e5), d = v - p[k]; p[k] = v; let n = d < 0 ? ~(d << 1) : d << 1; while (n >= 32) { out += String.fromCharCode((32 | (n & 31)) + 63); n >>>= 5; } out += String.fromCharCode(n + 63); } return out; };
  const net = buildNetwork({ places: { a: 1, b: 2 }, edges: [{ a: 1, b: 2, kind: 'track', km: 2.2, up: 1000, down: 0, top: [-41.02, 175, 1000], line: enc(pts) }] });
  const known = Array.from({ length: 91 }, (_, i) => i * 1000 / 90), heights = (e) => (e === net.lines[0] ? known : null), ends = (way) => { const p = profileOf(way.parts, heights).pieces[0]; return [p[0].alt, p.at(-1).alt].map((v) => Math.round(v / 50) * 50); };
  assert.deepEqual(ends(findWay(net, 'a', 'b')), [0, 1000]);
  assert.deepEqual(ends(findWay(net, 'b', 'a')), [1000, 0]);
  joinCamps(net, [{ id: 'camp', lat: -41.01, lon: 175 }]);
  assert.deepEqual(ends(findWay(net, 'camp', 'b')), [500, 1000]);
  assert.deepEqual(ends(findWay(net, 'camp', 'a')), [500, 0]);
});

test('every map has its slopes and the heights along its tracks', () => {
  for (const { id } of [...MAPS, { id: 'nz' }]) for (let n = 0; n < strips(id); n++) assert.ok(existsSync(at(`public/steep/${id}_${n}.webp`)), `${id} ${n}`);
  assert.ok(!existsSync(at(`public/steep/nz_${strips('nz')}.webp`)));
  for (const { id } of MAPS) { // run scripts/bake_steep.py again if the tracks have changed
    const { lines } = read(`public/steep/${id}.json`), { edges } = read(`public/range/${id}.json`);
    assert.equal(lines.length, edges.length, id);
    edges.forEach((e, i) => { const n = readLine(lines[i]).length - 1; assert.ok(Math.abs(n * 0.025 - e.km) < 0.1 + e.km * 0.08, `${id} ${i}: ${n} for ${e.km} km`); });
  }
  assert.equal(areaOf('/steep/near-auckland_1.webp'), 'near-auckland');
  assert.equal(areaOf('/steep/tararua.json'), 'tararua');
  assert.equal(areaOf('/steep/nz_0.webp'), null);
});

test('the climb to Powell Hut is found', () => {
  const net = buildNetwork(read('public/range/tararua.json')), { lines } = read('public/steep/tararua.json'), high = new Map(net.lines.map((e, i) => [e, readLine(lines[i])]));
  const way = findWay(net, 'tararua/holdsworth', 'tararua/powell-hut') ?? assert.fail(Object.keys(net.places).filter((k) => /hold|powell/.test(k)).join());
  const { climbs } = hardest([{ day: 0, leg: { from: 'x', to: 'Powell Hut' }, way }], (e) => high.get(e));
  assert.ok(climbs.reduce((n, c) => n + c.up, 0) > 600, JSON.stringify(climbs.map((c) => [c.from, c.up, c.m, c.slope])));
  assert.ok(climbs.some((c) => c.worst) && climbs.every((c, i) => c.no === i + 1));
  assert.ok(Math.abs(climbs.at(-1).high - 1200) < 60, `${climbs.at(-1).high}`);
});

test('a place takes its slope from the area that has it', () => {
  const area = { id: 't', x0: 0, y0: 0, step: 1, w: 4, h: 4, cells: new Uint8Array(16).fill(10) };
  assert.equal(steepAt([area], -41, 175), null);
  assert.equal(steepAt([{ ...area, x0: 1034209, y0: 653457, w: 1792, h: 2304, cells: new Uint8Array(1792 * 2304).fill(10) }], -40.8, 175.4), 30);
  assert.deepEqual([14.9, 15, 34, 35, 60].map((d) => bandOf(d)?.from ?? 0), [0, 15, 25, 35, 45]);
});
