import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/korero.json' with { type: 'json' };
import { koreroSign, nearHut, tellers, unpack } from '../src/korero.js';
import { MAPS, onMap } from '../src/geo.js';

const stories = list.map(unpack);

test('every story is on a map, with its own id', () => {
  assert.equal(new Set(stories.map((s) => s.key)).size, stories.length);
  for (const s of stories) {
    assert.match(s.key, /^[a-z-]+$/);
    assert.ok(MAPS.some((r) => onMap(r.id, s.lat, s.lon)), s.key);
    assert.ok(s.name && s.place, s.key);
  }
});
test('every telling names the iwi and leads to where they published it', () => {
  for (const s of stories) {
    assert.ok(s.tellings.length, s.key);
    for (const t of s.tellings) {
      assert.ok(t.iwi && t.brief && t.source[0], s.key);
      assert.match(t.source[1], /^https:\/\/(whakatau\.govt\.nz|[a-z]+\.iwi\.nz)\//, s.key); // a settlement deed, or the iwi's own site
      assert.ok(!t.source[1].includes('.pdf') || t.source[1].endsWith(`#page=${t.page}`), s.key);
      assert.ok(t.brief.split(' ').length <= 100, `${s.key} is longer than a summary`);
      assert.ok(!/[—–]/.test(t.brief), s.key);
    }
  }
});
test('two iwi who tell of one place are both named', () => {
  assert.equal(tellers({ tellings: [{ iwi: 'A' }, { iwi: 'B' }] }), 'A and B');
  assert.equal(tellers({ tellings: [{ iwi: 'A' }, { iwi: 'A' }] }), 'A');
});
test('a hut is offered the closest stories, and none from far away', () => {
  const at = { lat: -40.8, lon: 175.45 }, near = nearHut(stories, at);
  assert.equal(near[0].s.key, 'mitre-jumbo');
  assert.ok(near.length <= 3 && near.every((x, i) => x.m < 10000 && (!i || x.m >= near[i - 1].m)));
  assert.deepEqual(nearHut(stories, { lat: -36, lon: 174 }), []);
  assert.match(koreroSign(), /korerosign/);
});
