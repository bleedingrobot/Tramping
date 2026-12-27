import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { COLOURS, FORMS, LEAVES, PLANTS, SIGNS, find, fits, likely } = await import('../src/plants.js');
const { isleOf } = await import('../src/birds.js');
const store = await import('../src/store.js');
const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'));
const table = read('public/plants/huts.json'), huts = read('src/data/huts.json'), sources = read('scripts/plants/sources.json');
const all = [...PLANTS.values()], ids = (q) => fits(all, q).map((p) => p.id);

test('every plant has its photos, credits and clues', () => {
  const keys = (l) => new Set(l.map(([k]) => k)), forms = keys(FORMS), leaves = keys(LEAVES), signs = keys(SIGNS), colours = keys(COLOURS);
  for (const p of all) {
    for (const f of [p.id, ...p.photos.map((_, i) => `${p.id}-${i + 1}`)]) assert.ok(existsSync(new URL(`../public/plants/${f}.webp`, import.meta.url)), f);
    assert.ok(p.photos.length >= 3, p.id);
    assert.deepEqual(p.photos.map((x) => x.src), sources[p.id].map((x) => x.src), `${p.id} credits match its photos`);
    for (const x of p.photos) { assert.match(x.lic, /^CC(0| BY 4\.0)$/); assert.ok(x.by && x.say && /^https:\/\//.test(x.src), p.id); }
    assert.ok(p.tell && p.look && p.bloom && p.latin.length && forms.has(p.form) && p.long >= 1 && p.long <= 4, p.id);
    assert.ok(p.leaf.length && p.leaf.every((x) => leaves.has(x)) && p.signs.every((x) => signs.has(x)) && p.colours.every((x) => colours.has(x)), p.id);
    assert.ok(p.where.length && p.where.every((x) => ['low', 'high', 'tops', 'open', 'wet'].includes(x)), p.id);
    for (const k of Object.keys(p.mix ?? {})) assert.ok(PLANTS.has(k) && k !== p.id, `${p.id} and ${k}`);
    if (p.care) assert.ok(p.warn, p.id);
  }
});
test('likely plants suit the island and the height of the hut', () => {
  assert.ok(Object.keys(table.huts).length > 850);
  for (const h of huts) {
    const got = new Set((likely(table, h.id) ?? []).map((x) => x.plant.id));
    if (isleOf(h) === 'N') assert.ok(!got.has('mount-cook-lily') && !got.has('mountain-ribbonwood'), h.id); else assert.ok(!got.has('kauri') && !got.has('puriri'), h.id);
  }
  const top = likely(table, 'tararua/maungahuka-hut').slice(0, 8).map((x) => x.plant.id);
  assert.ok(top.includes('leatherwood') && top.includes('speargrass') && !top.includes('tawa'));
  assert.equal(likely(table, 'nowhere/hut'), null);
});
test('looking a plant up by what was seen', () => {
  assert.ok(ids({ form: 'fern', signs: ['pale'] }).includes('silver-fern'));
  assert.equal(ids({ leaf: 'smooth', long: 4, signs: ['pale'] })[0], 'rangiora', 'the right size comes first');
  assert.deepEqual(ids({ form: 'tree', signs: ['pairs', 'prickly'] }), ['tree-nettle']);
  assert.ok(ids({ where: 'tops', leaf: 'strap' }).includes('snow-tussock') && !ids({ where: 'tops' }).includes('nikau'));
  assert.equal(ids({}).length, all.length);
});
test('finding a plant, and taking it back', () => {
  const plants = {};
  assert.equal(find('rimu', 'tararua/field-hut', '2026-12-27', plants), true);
  assert.deepEqual(plants, { rimu: { date: '2026-12-27', hut: 'tararua/field-hut' } });
  assert.equal(find('rimu', '', '2026-12-28', plants), false);
  assert.deepEqual(plants, {});
});
test('plants are backed up, restored and synced', () => {
  const hut = 'tararua/field-hut', known = new Set([hut]);
  const text = JSON.stringify({ kind: 'tramping-record', plants: { rimu: { date: '2026-12-27', hut, extra: '<b>' }, tawa: { hut: 'gone/hut' }, 'X y': {}, miro: 1 } });
  assert.equal(store.restore(text, known).plants, 2);
  assert.deepEqual(store.state.plants, { rimu: { date: '2026-12-27', hut }, tawa: { date: '', hut: '' } });
  assert.ok(store.backup().includes('rimu'));
  store.state.sync = {}; store.stampEdits(5);
  assert.equal(store.applyItem({ kind: 'plant', id: 'rimu', data: null, edited: 9, deleted: true }, known), true);
  assert.ok(!store.state.plants.rimu);
  assert.equal(store.applyItem({ kind: 'plant', id: 'rimu', data: { date: '', hut }, edited: 10 }, known), true);
  assert.equal(store.state.plants.rimu.hut, hut);
});
