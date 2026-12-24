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
const REGIONS = JSON.parse(readFileSync(new URL('../src/data/regions.json', import.meta.url)));
const art = (p) => existsSync(new URL(`../public/art/${p}.webp`, import.meta.url));

test('every hut and range has its painting', () => {
  assert.deepEqual(huts.filter((h) => (h.art !== false) !== art(`huts/${h.id}`)).map((h) => h.id), []);
  for (const r of REGIONS) assert.equal(r.poster !== false, art(`posters/${r.id}`), r.id);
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

const { survey } = await import('../src/look/skyline.js');
test('a hut sees over low ground and not through a ridge', () => {
  const region = { id: 'x', x0: 1034209, y0: 653457, w: 1792, h: 2304, mpp: 28.9, sx: 1792 * 28.9, sz: 2304 * 28.9 };
  const w = 897, h = 1153, data = new Float32Array(w * h).fill(100);
  const c = region.sx / (w - 1), mid = { c: 448, r: 576 };
  for (let r = 0; r < h; r++) for (let k = 0; k < 5; k++) data[r * w + mid.c + 40 + k] = 900; // a wall 40 cells to the east
  const place = (id, dc, dr) => {
    const px = region.x0 + (mid.c + dc) * 2, py = region.y0 + (mid.r + dr) * 2, W = 256 * 4096;
    return { id, region: 'x', name: id, alt: 100, lon: px / W * 360 - 180, lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * py / W))) * 180 / Math.PI };
  };
  const here = place('here', 0, 0), list = [here, place('west', -100, 0), place('north', 0, -100), place('east', 100, 0)];
  const { seen, layers } = survey(here, region, { data, w, h }, list);
  assert.deepEqual(seen.map((s) => s.hut.id).sort(), ['north', 'west']);
  assert.ok(Math.abs(seen.find((s) => s.hut.id === 'west').bearing - 270) < 0.5);
  const top = (k) => Math.max(...layers.map((l) => l[k]));
  assert.ok(Math.abs(top(360) - Math.atan(794 / (40 * c)) * 180 / Math.PI) < 1.5, 'the wall stands due east');
  assert.ok(top(1080) < 0, 'flat ground stays below level');
});
