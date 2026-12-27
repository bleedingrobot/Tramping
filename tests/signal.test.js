import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { alongWay, createSignal, nearestSignal, readSignal, signalAt } from '../src/signal.js';
import { distance, fromWorld, MAPS, regionById } from '../src/geo.js';
import { areaOf } from '../src/areas.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const letters = (list) => list.map((n) => { let out = ''; while (n >= 32) { out += String.fromCharCode((32 | (n & 31)) + 63); n >>= 5; } return out + String.fromCharCode(n + 63); }).join('');
const r = regionById('tararua'), W = Math.ceil(r.w / 2), H = Math.ceil(r.h / 2);
const across = (from, to) => letters([3, from, to - from, W - to, ...Array(H - 1).fill(0)]);
/** Signal in a band over the whole height: likely 100 to 299 squares across, and possible up to 399. */
const band = readSignal('tararua', { date: '2025-06-30', made: '2026-12-27', step: 2, maybe: across(100, 400), rows: across(100, 300) });
/** The middle of a square. */
const at = (x, y = 500) => fromWorld(r, ((x + 0.5) * 2 - r.w / 2) * r.mpp, ((y + 0.5) * 2 - r.h / 2) * r.mpp);
const words = createSignal({ esc: String, when: String, look: { signal: true } });

test('a file unpacks to its squares', () => {
  assert.deepEqual([99, 100, 299, 300, 399, 400].map((x) => signalAt([band], at(x).lat, at(x).lon)), [0, 2, 2, 1, 1, 0]);
  assert.equal(signalAt([band], -45, 170), null, 'off the map is not the same as none');
});

test('the nearest signal is found, and how far', () => {
  const p = at(410), n = nearestSignal(band, p.lat, p.lon);
  assert.ok(Math.abs(n.m - distance(p.lat, p.lon, n.lat, n.lon)) < 20, `${n.m}`);
  assert.equal(Math.round(n.m / (2 * r.mpp)), 11);
  assert.equal(nearestSignal(band, p.lat, p.lon, 300), null);
  assert.equal(nearestSignal(band, at(200).lat, at(200).lon).m, 0);
  assert.match(words.spot([band], at(50).lat, at(50).lon), /No phone signal expected here.*to the east in a straight line/s);
  assert.match(words.spot([band], at(350).lat, at(350).lon), /possible/);
});

const line = (...xs) => xs.map((x) => [at(x).lat, at(x).lon]);
test('a way says where the signal comes and goes', () => {
  const runs = alongWay(band, line(50, 450)), km = 2 * r.mpp / 1000;
  assert.deepEqual(runs.map((x) => x.on), [false, true, false]);
  assert.ok(Math.abs(runs[1].from - 50 * km) < 0.12 && Math.abs(runs[1].to - 350 * km) < 0.12, JSON.stringify(runs));
  assert.ok(Math.abs(alongWay(band, line(50, 450), 2)[1].to - 250 * km) < 0.12);
  assert.equal(alongWay(band, line(150, 101, 98, 101, 150)).length, 1, 'a short gap is let go');
});

test('a plan says what to expect each day', () => {
  const leg = (day, to, ...xs) => ({ day, leg: { to }, way: { parts: [{ points: line(...xs) }] } });
  const text = words.onPlan(band, [leg(0, 'A', 200, 450), leg(1, 'B', 450, 500), leg(2, 'C', 450, 350), leg(3, 'D', 200, 250)], 4);
  assert.match(text, /to A: likely for .*, possible for .* of .* The last chance is .* in\./);
  assert.match(text, /to B: none expected\./);
  assert.match(text, /to C: possible for .* The day ends with some/);
  assert.match(text, /to D: likely all the way\./);
  assert.match(words.onPlan(null, [leg(0, 'A', 1, 2)], 1), /not checked/);
  assert.equal(words.onPlan(undefined, [leg(0, 'A', 1, 2)], 1), '');
});

test('every map has its signal, and it is kept with its area', () => {
  for (const { id } of MAPS) {
    assert.ok(existsSync(new URL(`../public/signal/${id}.json`, import.meta.url)), id);
    const file = read(`public/signal/${id}.json`);
    assert.match(file.date, /^20\d\d-\d\d-\d\d$/);
    assert.ok(readSignal(id, file).cells.every((c) => c < 3), id);
  }
  assert.equal(areaOf('/signal/near-auckland.json'), 'near-auckland');
});

test('it agrees with what trampers have found in the Tararuas', () => { // https://wtmc.org.nz/newsletter/5-bar-tararua-tramping/
  const tararua = readSignal('tararua', read('public/signal/tararua.json')), huts = read('src/data/huts.json');
  const good = (name) => { const h = huts.find((x) => x.name === name); return signalAt([tararua], h.lat, h.lon); };
  for (const name of ['Totara Flats Hut', 'Mitre Flats Hut', 'Waitewaewae Hut', 'Tutuwai Hut']) assert.equal(good(name), 0, name);
  assert.equal(good('Maungahuka Hut'), 1);
  assert.equal(good('Jumbo Hut'), 2);
  assert.equal(good('Powell Hut'), 2);
});
