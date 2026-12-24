import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { BIRDS, COLOURS, PLACES, fits, isleOf, likely, met, tick } = await import('../src/birds.js');
const store = await import('../src/store.js');
const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const table = read('public/birds/huts.json'), huts = read('src/data/huts.json');
const file = (f) => existsSync(new URL(`../public/birds/${f}`, import.meta.url));

test('every bird has its photos, calls and credits', () => {
  const colours = new Set(COLOURS.map(([k]) => k)), places = new Set(PLACES.map(([k]) => k));
  for (const b of BIRDS.values()) {
    assert.ok(file(`${b.id}.webp`) && b.photos.length, b.id);
    b.photos.forEach((p, i) => { assert.ok(file(`${b.id}-${i + 1}.webp`), `${b.id} photo ${i + 1}`); assert.match(p.lic, /^CC(0| BY 4\.0)$/); assert.ok(p.by && /^https:\/\//.test(p.src), b.id); });
    for (const c of b.calls) { assert.ok(file(`${c.file}.mp3`) && file(`${c.file}.webp`), c.file); assert.equal(!!c.by, !!c.lic); }
    assert.ok(b.colours.every((c) => colours.has(c)) && b.where.every((w) => places.has(w)) && b.size >= 1 && b.size <= 4, b.id);
  }
});
test('likely birds suit the island and the hut', () => {
  assert.ok(Object.keys(table.huts).length > 900);
  for (const h of huts) {
    const got = new Set((likely(table, h.id) ?? []).map((x) => x.bird.id));
    if (isleOf(h) === 'N') assert.ok(!got.has('kea') && !got.has('rock-wren') && !got.has('brown-creeper'), h.id); else assert.ok(!got.has('whitehead'), h.id);
  }
  const top = likely(table, 'tararua/maungahuka-hut');
  assert.equal(top[0].often, 3);
  assert.ok(top.some((x) => x.bird.id === 'rifleman'));
  assert.equal(likely(table, 'nowhere/hut'), null);
});
test('looking a bird up by what was seen', () => {
  const all = [...BIRDS.values()], ids = (q) => fits(all, q).map((b) => b.id);
  assert.ok(ids({ size: 3, colours: ['green', 'white'], where: 'bush' }).includes('kereru'));
  assert.equal(ids({ size: 4, colours: ['green', 'red'] })[0], 'kea', 'the right size comes first');
  assert.ok(!ids({ size: 1 }).includes('pukeko'));
  assert.equal(ids({}).length, all.length);
});
test('ticking a bird off, and taking it off again', () => {
  const birds = {}, hut = 'tararua/maungahuka-hut';
  assert.equal(tick(hut, 'tui', 'heard', '2026-12-24', birds), true);
  tick(hut, 'tui', 'seen', '2026-12-25', birds);
  assert.deepEqual(met(birds).tui, [{ hut, heard: true, seen: true, date: '2026-12-24' }]);
  tick(hut, 'tui', 'seen', '', birds); tick(hut, 'tui', 'heard', '', birds);
  assert.deepEqual(birds, {});
});
test('birds are backed up, restored and synced', () => {
  const hut = 'tararua/maungahuka-hut', ids = new Set([hut]), key = `${hut}|tui`;
  const text = JSON.stringify({ kind: 'tramping-record', birds: { [key]: { heard: true, date: '2026-12-24', extra: '<b>' }, 'gone/hut|tui': { heard: true }, [`${hut}|kea`]: { heard: false } } });
  assert.equal(store.restore(text, ids).birds, 1);
  assert.deepEqual(store.state.birds, { [key]: { heard: true, seen: false, date: '2026-12-24' } });
  assert.ok(store.backup().includes(key));
  store.state.sync = {}; store.stampEdits(5);
  assert.equal(store.applyItem({ kind: 'bird', id: key, data: null, edited: 9, deleted: true }, ids), true);
  assert.deepEqual(store.state.birds, {});
  assert.equal(store.applyItem({ kind: 'bird', id: key, data: { seen: true, date: '' }, edited: 10 }, ids), true);
  assert.equal(store.state.birds[key].seen, true);
});
