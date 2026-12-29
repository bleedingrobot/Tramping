import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork, roadPlaces } from '../src/network.js';
import { createRoadends } from '../src/roadends.js';
import { suggestTrips } from '../src/suggest.js';
import { findPlace } from '../src/analyse.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url)));
const huts = read('huts'), listed = read('roadends'), access = read('hut-access');
const RANGES = [...new Set(listed.map((e) => e.region))];
const ranges = Object.fromEntries(RANGES.map((r) => [r, JSON.parse(readFileSync(new URL(`../public/range/${r}.json`, import.meta.url)))]));
const places = [...huts, ...listed], networks = {};
for (const r of RANGES) networks[r] = buildNetwork(ranges[r]);
for (const r of RANGES) places.push(...roadPlaces(networks[r], r, huts.filter((h) => h.region === r), places));
const ends = createRoadends({ places, networks, huts, access, pace: () => null, alerts: () => ({ atEnd: () => "" }), esc: String, hrs: (h) => `${h} h`, own: { form: () => '', foot: () => '', addButton: () => '' } });
for (const r of RANGES) ends.learn(r, ranges[r].access);
const hut = (name) => huts.find((h) => h.name === name);

test('no trip starts at a hut that has no road', () => {
  for (const name of ['Cow Creek Hut', 'Mitre Flats Hut']) {
    const h = hut(name), near = places.filter((p) => !huts.includes(p) && Math.hypot(p.lat - h.lat, p.lon - h.lon) < 0.01);
    assert.deepEqual(near.map((p) => p.name), [], name);
  }
  for (const r of RANGES) {
    const net = networks[r], here = huts.filter((h) => h.region === r);
    for (const t of suggestTrips(net, { huts: here, isBagged: () => false, nights: 1, dayHours: 8 })) {
      assert.ok(places.some((p) => !huts.includes(p) && net.places[p.id] === t.start), `${r} trip starts at a named road end`);
    }
  }
});

test('each listed road end is found by its name, and by names it had before', () => {
  for (const e of listed) {
    const near = places.filter((p) => p.region === e.region);
    assert.equal(findPlace(e.name, near), e, e.name);
    for (const old of e.aka ?? []) assert.equal(findPlace(old, near), e, old);
  }
});

// On islands with no highway, reached only by boat, or across paddocks with no mapped road.
const NO_DRIVE = ['rakiura/lee-bay', 'rakiura/fern-gully', 'coromandel/windy-canyon', 'coromandel/kaitoke-hot-springs', 'south-fiordland/west-arm', 'ruahine/masters-shelter'];

test('listed road ends are complete and lead to real huts', () => {
  const ids = new Set(huts.map((h) => h.id));
  for (const e of listed) {
    assert.ok(e.id.startsWith(`${e.region}/`) && ['any', '4wd', 'permit', 'permission', 'foot'].includes(e.car), e.id);
    for (const h of Object.keys(e.huts ?? {})) assert.ok(ids.has(h), h);
    if (e.go || e.notes || e.huts) assert.match(e.src, /^https:\/\/www\.(doc|kapiticoast)\.govt\.nz\//);
    // For any other, run scripts/bake_roads.py after adding it.
    assert.ok(ranges[e.region].access.ends[e.id] || NO_DRIVE.includes(e.id), `${e.name} has a road to it`);
  }
  for (const h of Object.keys(access)) assert.ok(ids.has(h), h);
});

test('drives go by the roads DOC names', () => {
  const drive = (id) => ranges[id.split('/')[0]].access.ends[id];
  assert.ok(drive('kaweka/makahu-saddle').rough < 15, 'by Puketitiri Road, not unnamed dirt roads');
  assert.ok(drive('te-urewera/hopuruahine').km < 3, 'from the gravel part of State Highway 38');
  assert.equal(drive('coromandel/kauaeranga-road-end').to, 'SH 25');
  assert.match(ends.endView(listed.find((e) => e.id === 'tongariro/waihohonu')), /Under 1 km<\/b><span>from SH 1</);
});

test('a hut shows the road ends DOC names first, with the walk from the map', () => {
  const [first] = ends.forHut(hut('Waiopehu Hut'));
  assert.equal(first.end.name, 'Poads Road');
  assert.equal(first.said, '4 to 5 h');
  assert.ok(first.hours > 4 && first.hours < 6);
  assert.match(ends.hutSection(hut('Purity Hut')), /Ask the landowner first/);
  assert.match(ends.hutSection(hut('Te Ekaou Hut')), /arranging it with the landowner/);
});

test('every track that leaves a road end counts as starting there', () => {
  for (const name of ['Triplex Hut', 'Sunrise Hut', 'Waipawa Forks Hut', 'Smiths Stream Hut']) {
    assert.ok(ends.forHut(hut(name)).some((x) => x.end.name === 'North Block Road' && x.hours), name);
  }
});

test('road ends and huts link to the DOC walks that pass them', () => {
  const walks = JSON.parse(readFileSync(new URL('../src/data/walks.json', import.meta.url))), ids = new Set(huts.map((h) => h.id));
  for (const w of walks) assert.ok(/^[0-9a-f]{32}$/.test(w.link) && w.name && w.huts.every((h) => ids.has(h)) && w.huts.length + w.ends.length, w.name);
  assert.match(ends.hutSection(huts.find((h) => h.id === 'ruahine/rangiwahia-hut')), /Rangiwahia Hut Track/);
  assert.match(ends.endView(places.find((p) => p.id === 'ruahine/renfrew-road')), /Renfrew Road end to Table Flat/);
});

test('a road end shows DOC\'s live alerts, by the names of the walks that start there', () => {
  const end = listed.find((e) => e.id === 'tararua/holdsworth');
  let names;
  const page = createRoadends({ places, networks, huts, access, pace: () => null, alerts: () => ({ atEnd: (e, n) => { names = n; return `[alerts at ${e.id}]`; } }), esc: String, hrs: String }).endView(end);
  assert.match(page, /\[alerts at tararua\/holdsworth\]/); assert.ok(names.length);
});

test('a road end close to another is still shown when it is the only way to a hut', () => {
  const net = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/kahurangi.json', import.meta.url)))), all = huts.filter((h) => h.region === 'kahurangi');
  for (const e of listed) delete net.places[e.id]; // as it was from the map alone
  const near = [...all, ...roadPlaces(net, 'kahurangi', all, all)];
  const page = createRoadends({ places: near, networks: { kahurangi: net }, huts, access, pace: () => null, alerts: () => ({ atEnd: () => '' }), esc: String, hrs: String });
  assert.ok(page.forHut(hut('Kings Creek Hut')).some((x) => x.end.name.startsWith('Wangapeka River Road')));
});
