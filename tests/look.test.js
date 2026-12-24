import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';

// Vite reads JSON and ?url imports; give Node the same behaviour.
registerHooks({
  resolve: (s, ctx, next) => (s.endsWith('?url') ? { url: `asset:${s}`, shortCircuit: true } : next(s, ctx)),
  load(url, ctx, next) {
    if (url.startsWith('asset:')) return { format: 'module', shortCircuit: true, source: 'export default ""' };
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { stampSvg, fitName } = await import('../src/look/stamps.js');
const { posterSvg } = await import('../src/look/poster.js');
const huts = JSON.parse(readFileSync(new URL('../src/data/huts.json', import.meta.url)));
const art = (p) => existsSync(new URL(`../public/art/${p}.webp`, import.meta.url));

test('every hut and range has its painting', () => {
  assert.deepEqual(huts.filter((h) => !art(`huts/${h.id}`)).map((h) => h.id), []);
  for (const r of ['tararua', 'aorangi', 'ruahine', 'taranaki']) assert.ok(art(`posters/${r}`), r);
});
test('hut names fit on their stamps', () => {
  for (const h of huts) {
    const { lines, size } = fitName(h.name);
    assert.ok(size >= 15 && lines.every((l) => l.length * 0.435 * size <= 193), h.name);
    assert.equal(lines.join(' '), h.name);
  }
});
test('stamps show the painting and date only once bagged', () => {
  const h = huts.find((x) => x.id === 'tararua/arete-forks-hut');
  const done = stampSvg(h, { date: '2026-02-07' }), todo = stampSvg(h, { bagged: false });
  assert.match(done, /art\/huts\/tararua\/arete-forks-hut\.webp/);
  assert.match(done, />7 Feb</);
  assert.doesNotMatch(todo, /<image/);
  assert.doesNotMatch(stampSvg(h, { date: '"><script>' }), /script/);
  assert.match(stampSvg({ ...h, name: 'A<b>' }), /A&#60;b&#62;/);
});
test('posters count the huts in their range', () => {
  const mine = huts.filter((h) => h.region === 'aorangi');
  const visits = Object.fromEntries(mine.map((h, i) => [h.id, { date: `2026-03-0${i + 1}`, note: '' }]));
  assert.match(posterSvg('aorangi', { visits }), /All 7 huts bagged/);
  assert.match(posterSvg('aorangi', { visits }), /Finished 7 Mar 2026/);
  delete visits[mine[0].id];
  assert.match(posterSvg('aorangi', { visits }), /6 of 7 huts bagged/);
});
