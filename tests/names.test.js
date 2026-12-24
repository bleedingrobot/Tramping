import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { nearHut, ofPeak, sort } from '../src/names.js';
import { REGIONS, onMap } from '../src/geo.js';
import { buildNetwork } from '../src/network.js';
import { walkedOf } from '../src/walked.js';

const read = (id) => JSON.parse(readFileSync(new URL(`../public/names/${id}.json`, import.meta.url)));
const place = (name, type, lat, lon) => ({ name, type, lat, lon });

test('every area has its place names, each on its own map with something to read', () => {
  assert.equal(readdirSync(new URL('../public/names/', import.meta.url)).length, REGIONS.length);
  for (const { id } of REGIONS) {
    const { stories, elsewhere } = read(id), refs = [...stories, ...elsewhere].map((s) => s[0]);
    assert.equal(new Set(refs).size, refs.length, id);
    for (const [ref, name, type, lat, lon, alt, story] of stories) {
      assert.ok(Number.isInteger(ref) && name && type && alt >= 0 && onMap(id, lat, lon), `${id} ${name}`);
      assert.ok(story.length > 15 && !/https?:|\]\(/.test(story), `${id} ${name}: ${story}`);
    }
  }
});
test('nothing the register quotes from Reed and Dowling is copied', () => {
  for (const { id } of REGIONS) for (const s of read(id).stories) assert.doesNotMatch(s[6], /\bReeds?\b(?!s? ?bed)|Dowling|Source:/, s[1]);
});
test('kinds of place get the right sign', () => {
  assert.deepEqual(['Hill', 'Ridge', 'Pass', 'Stream', 'Lake', 'Locality', 'Forest'].map(sort), ['top', 'top', 'top', 'water', 'water', 'land', 'land']);
});
test('a hut leads with the place it is named after, then the nearest', () => {
  const list = [place('Near Stream', 'Stream', -40.801, 175.4), place('Mount Carkeek', 'Hill', -40.85, 175.4), place('Far Peak', 'Hill', -41.2, 175.4)];
  assert.deepEqual(nearHut(list, { name: 'Carkeek Hut', lat: -40.8, lon: 175.4 }).map((x) => x.s.name), ['Mount Carkeek', 'Near Stream']);
});
test('a summit on the skyline finds its story under either of its names, and not that of a stream', () => {
  const list = [place('Mitre Stream', 'Stream', -40.798, 175.457), place('Pukeamoamo / Mitre', 'Hill', -40.798, 175.457)];
  assert.equal(ofPeak(list, { name: 'Mitre', lat: -40.7981, lon: 175.4577 }), list[1]);
  assert.equal(ofPeak(list, { name: 'Girdlestone', lat: -40.7981, lon: 175.4577 }), undefined);
});
test('the tracks of an area show for someone with no recorded tramps', () => {
  const net = buildNetwork(JSON.parse(readFileSync(new URL('../public/range/aorangi.json', import.meta.url))));
  const w = walkedOf(net, []);
  assert.equal(w.done, 0);
  assert.ok(w.km > 10 && w.lines.every((l) => !l.done.length));
});
