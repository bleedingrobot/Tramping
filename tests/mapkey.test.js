import test from 'node:test';
import assert from 'node:assert/strict';
import { markGuides, sortOf, sortsIn } from '../src/mapkey.js';

const find = (id) => ({ theirs: { src: 'https://www.routeguides.co.nz/routes/1' }, mine: {} })[id];
const part = (kind, more = {}) => ({ edge: { kind }, formed: kind === 'track', unofficial: !['track', 'route'].includes(kind), ...more });

test('only lines from Route Guides count as theirs', () => {
  assert.equal(sortOf(part('guide', { guided: 'theirs' }), find), 'guide');
  assert.equal(sortOf(part('guide'), find), 'guide'); // one of the few baked into the tracks
  assert.equal(sortOf({ formed: false, unofficial: true, guided: 'theirs' }, find), 'guide'); // a leg along a whole route has no edge
  assert.equal(sortOf(part('guide', { guided: 'mine' }), find), 'other');
  assert.deepEqual(['track', 'route', 'osm', 'old', 'walked'].map((k) => sortOf(part(k), find)), ['formed', 'route', 'other', 'other', 'other']);
});
test('the key has the sorts that are there, in one order, and leaves out hops', () => {
  const hop = part('guide', { edge: { kind: 'guide', hop: true } });
  assert.deepEqual(sortsIn([{ way: null }, { way: { parts: [part('osm'), hop, part('track')] } }], find), ['formed', 'other', 'none']);
  assert.deepEqual(sortsIn([], find), []);
});
test('a hop looks like the part before it', () => {
  const hop = () => part('guide', { edge: { kind: 'guide', hop: true } }), parts = [part('track'), hop(), part('guide', { guided: 'theirs' }), hop()];
  markGuides([{ way: { parts } }, { way: null }], find);
  assert.deepEqual(parts.map((p) => p.guides), [false, false, true, true]);
});
