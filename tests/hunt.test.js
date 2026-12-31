import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHunt, DOGS, huntAt, KINDS, readHunt, TYPES } from '../src/hunt.js';
import { MAPS } from '../src/geo.js';
import { areaOf } from '../src/areas.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const tararua = readHunt('tararua', read('public/hunt/tararua.json')), huts = read('src/data/huts.json');
const words = createHunt({ esc: (s) => String(s).replace(/</g, '&lt;'), when: String, look: { hunting: true } });

test('every map has its hunting areas, in kinds and rules the site can name', () => {
  for (const { id } of MAPS) {
    const file = read(`public/hunt/${id}.json`);
    assert.match(file.read, /^20\d\d-\d\d-\d\d$/);
    for (const a of readHunt(id, file).areas) {
      assert.ok(KINDS[a.kind] && a.name && a.polygons.length, id);
      assert.ok((!a.type || TYPES[a.type]) && (!a.dogs || DOGS[a.dogs]), `${id} ${a.type} ${a.dogs}`);
      assert.ok(!a.page || a.page.startsWith('/'), a.page);
      if (a.kind === 'x') assert.ok(!a.animals && !a.dogs);
    }
  }
  assert.equal(areaOf('/hunt/tararua.json'), 'tararua');
});

test('Tararua Forest Park is open with a permit, and says what DOC says', () => {
  const h = huts.find((x) => x.name === 'Maungahuka Hut'), found = huntAt([tararua], h.lat, h.lon);
  assert.equal(found[0].kind, 'p');
  assert.equal(found[0].animals, 'red deer, goats, pigs');
  assert.equal(found[0].dogs, 'few');
  const says = words.spot(found, tararua.date);
  assert.match(says, /Red deer, goats, pigs/);
  assert.match(says, /open-area-hunting/);
  assert.ok(says.includes(tararua.date), 'the date it was taken is always shown');
});

test('Otaki Forks is closed to hunting, and that comes before anything else there', () => {
  const zone = tararua.areas.find((a) => /Otaki Forks/.test(a.name));
  assert.equal(zone.kind, 'x');
  const found = huntAt([tararua], -40.885, 175.22);
  assert.equal(found[0].kind, 'x');
  const says = words.spot(found, tararua.date);
  assert.match(says, /No hunting/);
  assert.ok(!says.includes('Get a permit'));
});

test('no colour, and no map, are not the same as open', () => {
  assert.deepEqual(huntAt([tararua], -40.93, 175.62), []);
  assert.match(words.spot([], tararua.date), /Not a DOC hunting area/);
  assert.equal(huntAt([tararua], -45, 170), null);
  assert.match(words.spot(null), /Not checked/);
});
