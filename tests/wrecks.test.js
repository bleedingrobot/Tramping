import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/wrecks.json' with { type: 'json' };
import { inOrder, placed, toll, unpack, wreckSign } from '../src/wrecks.js';
import { MAPS, onMap } from '../src/geo.js';

const wrecks = list.map(unpack);

test('every plane wreck is on a map, with its own id and a plain account of its place', () => {
  assert.ok(wrecks.length >= 20);
  assert.equal(new Set(wrecks.map((w) => w.key)).size, wrecks.length);
  for (const w of wrecks) {
    assert.match(w.key, /^[a-z0-9-]+$/);
    assert.ok(MAPS.some((r) => r.id === w.region) && onMap(w.region, w.lat, w.lon), w.key);
    assert.ok(w.place === 'map' ? w.within === undefined : w.place === 'rough' && w.within >= 100, w.key);
    assert.doesNotMatch(placed(w), /undefined|NaN/, w.key);
  }
});
test('each has its sources, says what is left, and names no more people than were aboard', () => {
  for (const w of wrecks) {
    assert.ok(w.name && w.craft && w.left && w.story.length, w.key);
    assert.ok(w.sources.length && w.sources.every(([name, url]) => name && url.startsWith('https://')), w.key);
    assert.ok(w.died >= 0 && w.died <= w.aboard && w.crew.length <= w.aboard, w.key);
    assert.ok(!w.grave || w.died, w.key);
    assert.doesNotMatch([w.left, ...w.story].join(''), /[—–]/, w.key);
  }
});
test('crashes from the last 50 years are left out', () => {
  for (const w of wrecks) assert.ok(/^\d{4}-\d\d-\d\d$/.test(w.date) && w.date < '1976', w.key);
});
test('the words and order', () => {
  assert.equal(toll({ aboard: 1, died: 1 }), 'The pilot died');
  assert.equal(toll({ aboard: 2, died: 2 }), 'Both aboard died');
  assert.equal(toll({ aboard: 4, died: 4 }), 'All 4 aboard died');
  assert.equal(toll({ aboard: 4, died: 2 }), '2 of the 4 aboard died');
  assert.equal(toll({ aboard: 2, died: 0 }), 'Everyone survived');
  assert.match(placed({ place: 'rough', within: 1500 }), /about 1\.5 km/);
  assert.match(placed({ place: 'rough', within: 300 }), /about 300 m/);
  assert.deepEqual([{ date: '1950-01-01' }, { date: '1941-05-29' }].sort(inOrder).map((w) => w.date.slice(0, 4)), ['1941', '1950']);
  assert.match(wreckSign(), /^<svg/);
});
