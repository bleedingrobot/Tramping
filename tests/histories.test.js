import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hutHistory } from '../src/histories.js';
import histories from '../src/data/histories.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };

const ids = new Set(huts.map((h) => h.id));

test('every history is about a real hut, in order, with its sources', () => {
  for (const [id, past] of Object.entries(histories)) {
    assert.ok(ids.has(id), id);
    assert.ok(past.years.length && past.years.every(([y, what]) => /^(1[89]|20)\d\ds?$/.test(y) && what.trim()), id);
    const order = past.years.map(([y]) => parseInt(y, 10));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), id);
    assert.ok(past.sources.length && past.sources.every((s) => s.name && s.url.startsWith('https://') && !/undefined|None/.test(s.url)), id);
    for (const s of past.sources) assert.equal(!!s.club, s.url.includes('ttc.org.nz'), s.url);
  }
});

test('the club is thanked where its pages were used, and a hut without a history shows nothing', () => {
  const page = (id) => hutHistory({ id }, String);
  assert.match(page('tararua/field-hut'), /thanks to the Tararua Tramping Club/);
  assert.doesNotMatch(page('aorangi/washpool-hut'), /Tararua Tramping Club/);
  assert.equal(page('ruahine/forks-hut'), '');
});
