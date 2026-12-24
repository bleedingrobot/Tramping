import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createLand, KINDS, landAt, offLand, readLand, stretches } from '../src/land.js';
import { REGIONS } from '../src/geo.js';
import { areaOf } from '../src/areas.js';
import { walkedOf } from '../src/walked.js';
import { buildNetwork } from '../src/network.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const tararua = readLand('tararua', read('public/land/tararua.json')), huts = read('src/data/huts.json');
const hut = (name) => huts.find((h) => h.name === name);
const words = createLand({ esc: String, when: String, look: { land: true } });

test('every area has its land, in kinds the site can name', () => {
  for (const r of REGIONS) {
    assert.ok(existsSync(new URL(`../public/land/${r.id}.json`, import.meta.url)), r.id);
    const file = read(`public/land/${r.id}.json`);
    assert.match(file.date, /^20\d\d-\d\d-\d\d$/);
    assert.ok(file.land.length && file.land.every(([k]) => KINDS[k]), r.id);
  }
  assert.equal(areaOf('/land/te-urewera.json'), 'te-urewera');
});

test('a hut in the forest park is on conservation land, and a farm is not', () => {
  const h = hut('Maungahuka Hut'), found = landAt([tararua], h.lat, h.lon, 10);
  assert.equal(found[0].kind, 'c');
  assert.equal(found[0].name, 'Tararua Forest Park');
  assert.deepEqual(landAt([tararua], -40.93, 175.62, 0), []);
  assert.equal(landAt([tararua], -45, 170, 0), null, 'off the map is not the same as private');
});

test('nearly every hut in the four home ranges is on public land', () => {
  for (const id of ['tararua', 'aorangi', 'ruahine', 'taranaki']) {
    const land = readLand(id, read(`public/land/${id}.json`)), mine = huts.filter((h) => h.region === id);
    assert.ok(mine.filter((h) => landAt([land], h.lat, h.lon, 45).length).length >= mine.length * 0.95, id);
  }
});

const square = (kind, s, w, n, e, holes = []) => ({ kind, s, w, n, e, holes });
/** A made-up area of squares, on the Tararua map. */
function made(...squares) {
  const enc = (pts) => { let was = [0, 0], out = ''; for (const p of pts) { const now = p.map((v) => Math.round(v * 1e5)); for (let d of [now[0] - was[0], now[1] - was[1]]) { d = d < 0 ? ~(d << 1) : d << 1; while (d >= 32) { out += String.fromCharCode((32 | (d & 31)) + 63); d >>= 5; } out += String.fromCharCode(d + 63); } was = now; } return out; };
  const ring = (s, w, n, e) => enc([[s, w], [s, e], [n, e], [n, w], [s, w]]);
  return readLand('tararua', { date: '2026-12-02', words: [''], land: squares.map((q) => [q.kind, 0, 0, 0, [[ring(q.s, q.w, q.n, q.e), ...q.holes.map((h) => ring(...h))]]]) });
}
test('a line is off public land only where it leaves it, and short or hairline gaps are let go', () => {
  const land = made(square('c', -40.9, 175.3, -40.8, 175.4, [[-40.86, 175.34, -40.84, 175.36]]), square('c', -40.9, 175.401, -40.8, 175.5));
  assert.deepEqual(offLand(land, [[-40.82, 175.31], [-40.82, 175.49]]), [], 'a gap of 84 m between two parcels');
  const [hole, ...more] = offLand(land, [[-40.85, 175.31], [-40.85, 175.39]]);
  assert.equal(more.length, 0);
  assert.ok(Math.abs(hole.km - 1.6) < 0.12, `${hole.km} km across a hole 1.69 km wide`);
  const [end] = offLand(land, [[-40.85, 175.49], [-40.85, 175.52]]);
  assert.ok(Math.abs(end.km - 1.64) < 0.1, `${end.km}`);
  assert.ok(end.points.every((p) => p[1] > 175.5));
});

test('a plan says how far it leaves public land, and what was not checked', () => {
  const land = made(square('c', -40.9, 175.3, -40.8, 175.4)), way = (a, b) => ({ parts: [{ points: [a, b] }] });
  const leg = (from, to) => ({ from, to }), A = { id: 'a' }, B = { id: 'b' };
  const inside = { day: 0, leg: leg('A', 'B'), from: A, to: B, way: way([-40.85, 175.31], [-40.85, 175.39]) }, out = { day: 1, leg: leg('B', 'C'), from: B, to: A, way: way([-40.85, 175.39], [-40.85, 175.45]) };
  assert.match(words.onPlan(land, [inside], 1), /keep to land recorded as open/);
  const said = words.onPlan(land, [inside, out], 2);
  assert.match(said, /4\.2\s+km is off public access land/);
  assert.match(said, /Day 2, B to C: 4\.2\s+km/);
  assert.doesNotMatch(said, /A to B/);
  assert.match(words.onPlan(land, [inside, { ...out, way: null }], 2), /not checked/);
  assert.match(words.onPlan(null, [inside], 1), /was not checked/);
  assert.equal(words.onPlan(land, [{ ...inside, way: null }], 1), '');
  assert.equal(stretches(land, inside.way), stretches(land, inside.way));
});

test('Te Urewera is not called private, as its own Act opens it', () => {
  const land = readLand('te-urewera', read('public/land/te-urewera.json')), h = hut('Panekire Hut') ?? huts.find((x) => x.region === 'te-urewera');
  assert.match(words.spot([], h.lat, h.lon), /lets the public in/);
  assert.match(words.onPlan(land, [{ day: 0, leg: { from: 'A', to: 'B' }, way: { parts: [{ points: [[h.lat, h.lon], [h.lat + 0.02, h.lon]] }] } }], 1), /not checked for this plan/);
});

test('no colour never reads as an all clear', () => {
  assert.match(words.spot([]), /No public access recorded.*Ask before you cross/s);
  assert.match(words.spot(null), /Not checked here/);
  assert.match(words.view('2026-12-02'), /not a promise.*CC BY 4\.0/s);
});

test('the walked tracks work before there are any recordings', () => {
  const file = read('public/range/tararua.json'), net = buildNetwork(file), w = walkedOf(net, []);
  assert.equal(w.done, 0);
  assert.equal(w.lines.length, net.lines.length);
});
