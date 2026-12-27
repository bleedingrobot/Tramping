import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/lost.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };
import { ending, inOrder, lostSign, onMaps, title, unpack } from '../src/lost.js';
import { distance, MAPS, onMap } from '../src/geo.js';
import { YEARS } from '../src/old.js';

const lost = list.map(unpack), ids = new Set(huts.map((h) => h.id)), years = new Set(YEARS.map(([y]) => y));

test('every lost hut is on a map, with its own id and a known kind of place', () => {
  assert.ok(lost.length > 100);
  assert.equal(new Set(lost.map((h) => h.key)).size, lost.length);
  for (const h of lost) {
    assert.match(h.key, /^[a-z0-9-]+$/);
    assert.ok(h.region === null || (MAPS.some((r) => r.id === h.region) && onMap(h.region, h.lat, h.lon)), h.key);
    assert.ok(['listed', 'mark', 'map', 'rough'].includes(h.place), h.key);
    assert.ok(h.years.every((y, i) => years.has(y) && (!i || y > h.years[i - 1])), h.key);
    assert.ok(!['mark', 'map'].includes(h.place) || h.years.length, `${h.key} was placed off a map, but no map is named`);
    assert.ok(!h.now || ids.has(h.now), `${h.key}: no hut ${h.now}`);
  }
});
test('a story always says where it comes from, and a hut with neither is on an old map', () => {
  for (const h of lost) {
    assert.ok(!h.story.length || h.sources.length, h.key);
    assert.ok(h.story.length || h.years.length, h.key);
    assert.ok(h.sources.every(([name, url]) => name && url.startsWith('https://')), h.key);
    assert.ok(!/[—–]/.test(h.story.join('')), h.key);
  }
});
test('a hut that is still listed is not called lost, unless its page says what it took over from', () => {
  for (const h of lost) for (const x of huts) if (x.name === h.name && distance(h.lat, h.lon, x.lat, x.lon) < 3000) assert.equal(h.now, x.id, h.key);
});
test('how it ended and which maps show it read as plain words', () => {
  const h = unpack({ id: 'a', name: '', lat: 0, lon: 0, why: 'fire', gone: '1975', years: [1969, 1979, 1999] });
  assert.equal(ending(h), 'Burnt, 1975');
  assert.equal(ending({ why: 'ruin', gone: 'by 1945' }), 'Fell into ruin by 1945');
  assert.equal(ending({}), '');
  assert.equal(onMaps(h), 'On the 1969, 1979 and 1999 maps');
  assert.equal(title(h), 'Hut with no name');
  assert.ok(!lostSign(h).includes('told') && lostSign({ story: ['x'] }).includes('told'));
});
test('the ones with a story come first, and the nameless last', () => {
  const some = [{ name: '', story: [], lat: 0 }, { name: 'A', story: [], lat: 0 }, { name: 'B', story: ['x'], lat: 0 }].sort(inOrder);
  assert.deepEqual(some.map((h) => h.name), ['B', 'A', '']);
});
