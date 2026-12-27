import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { KINDS, ageWords, createRock, kindOf, mapFor, paintRock, periodAt, readRock, rockAt, rockBy, shares, timeStrip } from '../src/rock.js';
import { MAPS, onMap } from '../src/geo.js';
import { areaOf } from '../src/areas.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const huts = read('src/data/huts.json'), files = new Map();
const rock = (id) => files.get(id) ?? files.set(id, readRock(id, read(`public/rock/${id}.json`))).get(id);
const under = (name) => { const h = huts.find((x) => x.name === name); return rockAt(rock(h.region), h.lat, h.lon); };

test('every map has its rock, and the site has words for all of it', () => {
  for (const { id } of MAPS) {
    const strange = rock(id).rocks.filter((r) => !kindOf(r)).map((r) => `${r.main} / ${r.group}`);
    assert.deepEqual(strange, [], id);
    assert.ok(rock(id).rocks.every((r) => r.unit && r.max > 0 && r.min <= r.max), id);
  }
  assert.equal(areaOf('/rock/te-urewera.json'), 'te-urewera');
});

test('nearly every hut in the country stands on rock the map knows', () => {
  const none = huts.filter((h) => !rockBy(rock(h.region), h));
  assert.ok(none.length <= 3, none.map((h) => h.name).join());
});

test('well-known places have the rock they are known for', () => {
  assert.equal(kindOf(under('Maungahuka Hut')).key, 'greywacke');
  assert.equal(kindOf(under('Syme Hut')).key, 'andesite');
  assert.equal(kindOf(rockAt(rock(mapFor(-45.03, 168.72)), -45.03, 168.72)).key, 'schist', 'Coronet Peak way');
  assert.equal(kindOf(rockAt(rock(mapFor(-41.25, 172.55, 'kahurangi')), -41.25, 172.55)) !== null, true);
});

test('where maps overlap, both give the same rock', () => {
  let same = 0, all = 0;
  for (const h of huts) for (const m of MAPS) if (m.id !== h.region && onMap(m.id, h.lat, h.lon)) { all++; same += rockAt(rock(m.id), h.lat, h.lon)?.unit === rockAt(rock(h.region), h.lat, h.lon)?.unit; }
  assert.ok(all > 50 && same >= all * 0.97, `${same} of ${all}`);
});

test('neighbouring rocks neither overlap nor leave gaps', () => {
  const m = rock('tararua'), [x0, y0, x1, y1] = m.edge;
  const lat = (y) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / (256 * 4096)))) * 180 / Math.PI;
  let twice = 0, none = 0;
  for (let i = 1; i < 60; i++) for (let j = 1; j < 60; j++) {
    const at = [lat(y0 + (y1 - y0) * j / 60), (x0 + (x1 - x0) * i / 60) / (256 * 4096) * 360 - 180], n = m.rocks.filter((r) => rockAt({ rocks: [r] }, ...at)).length;
    twice += n > 1; none += n === 0 && at[1] > 175.35;
  }
  assert.ok(twice <= 3 && none <= 10, `${twice} twice, ${none} none`);
});

test('ages read as words, from river gravel to the oldest rock', () => {
  assert.equal(ageWords(0, 0.014), 'less than 14,000 years old');
  assert.equal(ageWords(0.012, 0.024), 'between 12,000 and 24,000 years old');
  assert.equal(ageWords(0.128, 0.128), 'about 130,000 years old');
  assert.equal(ageWords(0.05, 1.8), 'between 50,000 and 1.8 million years old');
  assert.equal(ageWords(142, 248), 'between 142 and 248 million years old');
  assert.equal(ageWords(0, 0), '');
  assert.deepEqual([0.005, 66, 230].map(periodAt), ['Holocene', 'Paleocene', 'Triassic']);
  assert.doesNotMatch(timeStrip(0, 0.014) + timeStrip(411, 513), /NaN|width="-/);
});

test('shares add up, and each kind has a colour of its own', () => {
  const sum = shares(rock('tararua'));
  assert.ok(Math.abs(sum.reduce((n, s) => n + s.share, 0) - 1) < 1e-9);
  assert.equal(sum[0].kind.key, 'greywacke');
  const all = Object.values(KINDS);
  assert.equal(new Set(all.map((k) => k.color)).size, all.length);
});

test('a tap waits for its area, says what is there, and copes with no reception', async () => {
  const look = { rock: true, rockmap: false }, ui = {}, h = huts.find((x) => x.name === 'Maungahuka Hut');
  const make = () => createRock({ esc: String, ui, look, huts, areaName: String, here: () => 'tararua', go: (o) => { ui.open = o; }, redraw() {}, goTo() {}, show() {} });
  globalThis.fetch = async () => { throw new Error('offline'); };
  const rocks = make();
  assert.match(await rocks.spot(h.lat, h.lon), /not saved for this area/);
  globalThis.fetch = async (f) => ({ ok: true, json: async () => read(`public${f}`) });
  assert.match(await rocks.spot(h.lat, h.lon), /Greywacke.*million years old.*data-rockmore/s);
  rocks.more();
  const page = rocks.view(ui.open.rock);
  assert.match(page, /How it formed.*What to look for.*Rakaia Terrane.*CC BY 4\.0/s);
  assert.doesNotMatch(page, /undefined|NaN|OIS/);
  assert.match(rocks.atHut(h), /The rock here/);
  assert.match(rocks.listView(), /Greywacke.*% of the land/s);
  look.rock = false;
  assert.equal(rocks.atHut(h) + rocks.button(), '');
});

test('painting colours the land and says when there is none', () => {
  const calls = [], ctx = new Proxy({ canvas: { width: 64, height: 64 } }, { get: (t, k) => t[k] ?? (() => calls.push(k)), set: () => true });
  const m = rock('taranaki');
  assert.equal(paintRock(ctx, [m], { x: m.edge[0], y: m.edge[1], scale: 0.04 }), true);
  assert.ok(calls.includes('fill'));
  assert.equal(paintRock(ctx, [m], { x: 0, y: 0, scale: 1 }), false);
});
