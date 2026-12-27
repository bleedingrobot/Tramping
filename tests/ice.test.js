import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { ALPS, LOST, SPOTS, against, createIce, hadIce, iceAt, iceOn, isleOf, livedIn, readIce, snowAt, storyOf } from '../src/ice.js';
import { iceOf } from '../src/look/iceage.js';
import { SHAPES } from '../src/look/lostshapes.js';
import { MAPS } from '../src/geo.js';
import { areaOf } from '../src/areas.js';

const file = (f) => new URL(`../${f}`, import.meta.url);
const huts = JSON.parse(readFileSync(file('src/data/huts.json')));
const hut = (name) => huts.find((h) => h.name === name);
/** The dots of a grey picture, as scripts/bake_ice.py saves them. */
function grey(f) {
  const b = readFileSync(file(f)), parts = [];
  let w = 0, h = 0;
  for (let i = 8; i < b.length;) {
    const n = b.readUInt32BE(i), kind = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + n);
    if (kind === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); assert.deepEqual([d[8], d[9], d[12]], [8, 0, 0], f); }
    if (kind === 'IDAT') parts.push(d);
    i += n + 12;
  }
  const raw = inflateSync(Buffer.concat(parts)), out = new Uint8Array(w * h);
  for (let r = 0; r < h; r++) {
    const how = raw[r * (w + 1)];
    for (let c = 0; c < w; c++) {
      const i = r * w + c, a = c ? out[i - 1] : 0, u = r ? out[i - w] : 0, k = c && r ? out[i - w - 1] : 0, p = a + u - k;
      const near = [a, u, k].reduce((m, v) => (Math.abs(p - v) < Math.abs(p - m) ? v : m));
      out[i] = raw[r * (w + 1) + 1 + c] + [0, a, u, (a + u) >> 1, near][how];
    }
  }
  return { dots: out, w, h };
}
const ice = (id) => { const g = grey(`public/ice/${id}.png`); return readIce(id, g.dots, g.w, g.h); };

test('every area with ice has its file, which is kept with that area', () => {
  assert.equal(MAPS.filter((m) => hadIce(m.id)).length >= 5, true);
  for (const { id } of MAPS) assert.equal(existsSync(file(`public/ice/${id}.png`)), hadIce(id), id);
  assert.equal(areaOf('/ice/tararua.png'), 'tararua');
  assert.equal(areaOf('/ice/nz.png'), null, 'the whole country is kept with the site');
  assert.ok(existsSync(file('public/art/ice-age.webp')));
});

test('the ice is where the geologists found it, and nowhere silly', () => {
  const t = ice('tongariro'), r = ice('tararua');
  for (const [name, lat, lon] of SPOTS.tararua) assert.ok(iceAt(r, lat, lon) > 15, name);
  assert.ok(iceAt(t, -39.27, 175.58) > 10, 'Ruapehu');
  assert.ok(iceAt(t, hut('Rangipo Hut').lat, hut('Rangipo Hut').lon) > 10);
  assert.ok(iceAt(t, -39.1569, 175.6321) < 4, 'Ngāuruhoe was not there yet');
  assert.equal(iceAt(r, hut('Totara Flats Hut').lat, hut('Totara Flats Hut').lon), 0);
  assert.equal(iceAt(r, -36, 175), 0, 'off the map');
  const most = Math.max(...iceOn(t, 200, 300));
  assert.ok(most > 150 && most < 400, `${most} m`);
});

test('the snow came lower the further south you went', () => {
  const line = [-36, -39.3, -40.8, -43.6, -45, -47].map(snowAt);
  assert.deepEqual(line, [...line].sort((a, b) => b - a));
  assert.ok(Math.abs(snowAt(-40.77) - 1270) < 40);
  assert.match(against(330), /Sky Tower/);
  assert.equal(against(20), '');
});

test('the lost birds are complete, and live on the right island', () => {
  assert.equal(LOST.size, 23);
  const ids = new Set(MAPS.map((m) => m.id));
  for (const b of LOST.values()) {
    assert.ok(SHAPES[b.shape] && b.tall > 0 && b.home && b.look && b.gone && b.page && b.size, b.id);
    for (const k of ['south', 'north', 'not']) for (const id of b[k] ?? []) assert.ok(ids.has(id), `${b.id}: ${id}`);
  }
  const names = (id, alt) => livedIn(id, alt).map((b) => b.id);
  assert.ok(names('tararua').includes('huia') && !names('tararua').includes('south-island-giant-moa'));
  assert.ok(names('fiordland').includes('south-island-giant-moa') && !names('fiordland').includes('huia'));
  for (const { id } of MAPS) { assert.ok(livedIn(id).length > 2, id); assert.ok(storyOf(id).length > 40, id); }
  assert.deepEqual([isleOf('tararua'), isleOf('fiordland')], ['N', 'S']);
});

test('the ice lifts the ground it lies on', () => {
  const n = 9, flat = { data: new Float32Array(n * n), w: n, h: n };
  assert.equal(iceOf(new Float32Array(n * n), flat, 30, 0, 0, n - 1, 1), null, 'ground with none costs nothing');
  const some = new Float32Array(n * n); some[4 * n + 4] = 120;
  const a = iceOf(some, flat, 30, 0, 0, n - 1, 1);
  assert.equal(Math.max(...Array.from({ length: a.count }, (_, i) => a.getX(i))), 1200);
});

test('the pages say what they should for a hut and a bird', () => {
  const look = { iceage: false, lostbirds: true }, went = [];
  const bar = { addEventListener() {}, replaceChildren() {} };
  if (ALPS) globalThis.document ??= { querySelector: () => ({}) };
  const it = createIce({ esc: (s) => String(s).replace(/&/g, '&amp;'), ui: { open: null }, look, huts, areaName: (id) => id, here: () => 'aorangi', go: (o) => went.push(o), map: () => null, topo: () => null, tell() {}, fly() {}, redraw() {}, flip() {}, bar });
  const page = it.view();
  assert.match(page, /too low for glaciers/);
  assert.doesNotMatch(page + it.birdView({ id: 'huia' }) + it.atHut(huts.find((h) => h.region === 'aorangi')), /undefined|NaN|null/);
  for (const b of LOST.values()) assert.match(it.birdView({ id: b.id }), /nzbirdsonline\.org\.nz\/species\/[a-z-]+"/);
  assert.ok(it.press({ dataset: { lostbird: 'huia' } }) && went[0].lostbird.id === 'huia');
  assert.equal(it.press({ dataset: {} }), false);
  look.lostbirds = false;
  assert.equal(it.atHut(huts[0]) + it.button(), '');
});
