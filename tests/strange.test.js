import test from 'node:test';
import assert from 'node:assert/strict';
import raw from '../src/data/strange.json' with { type: 'json' };
import { after, inOrder, KINDS, strangeSign, told, unpack } from '../src/strange.js';
import { ART, tale } from '../src/look/tales.js';
import { MAPS, onMap } from '../src/geo.js';

const list = raw.map(unpack);

test('every tale is on a map, of a known kind, with a picture of its own sort', () => {
  assert.equal(new Set(list.map((s) => s.key)).size, list.length);
  for (const s of list) {
    assert.match(s.key, /^[a-z0-9-]+$/);
    assert.ok(MAPS.some((r) => r.id === s.region) && onMap(s.region, s.lat, s.lon), s.key);
    assert.ok(KINDS.some(([k]) => k === s.kind), s.key);
    assert.ok(ART.includes(s.art), s.key);
    assert.ok(['spot', 'near', 'rough'].includes(s.place), s.key);
    assert.ok(strangeSign(s).includes('class="b"') && told(s).startsWith(s.name));
  }
  assert.deepEqual(ART.filter((a) => !list.some((s) => s.art === a) || !tale(a).startsWith('<svg')), []);
});
test('every tale has a story, a likely answer and a source, in plain words', () => {
  for (const s of list) {
    assert.ok(s.story.length && s.when && s.line && s.maybe && s.sources.length, s.key);
    assert.ok(s.sources.every(([name, url]) => name && url.startsWith('https://')), s.key);
    assert.ok(!/[—–]/.test([s.name, s.when, s.line, s.maybe, ...s.story].join('')), s.key);
  }
});
test('reading on goes through every tale once and comes back to the first', () => {
  const seen = new Set();
  let s = inOrder(list)[0];
  for (let i = 0; i < list.length; i++) { seen.add(s.key); s = after(list, s); }
  assert.equal(seen.size, list.length);
  assert.equal(s, inOrder(list)[0]);
});
