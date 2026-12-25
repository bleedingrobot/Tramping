import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Vite fills in import.meta.glob; Node has no such thing.
registerHooks({ load: (url, ctx, next) => (url.endsWith('/src/look.js') ? { format: 'module', shortCircuit: true, source: readFileSync(new URL(url), 'utf8').replace(/import\.meta\.glob\([^)]*\)/, '{}') } : next(url, ctx)) });
const { MAPS, SWITCHES, look, resetLook } = await import('../src/look.js');
const { GROUPS, settingsView } = await import('../src/settings.js');

const opt = { notes: () => ({}), parts: {} };
test('every switch is on one settings page', () => {
  assert.deepEqual(Object.values(GROUPS).flat().sort(), SWITCHES.map(([k]) => k).sort());
  const pages = Object.keys(GROUPS).map((p) => settingsView(p, opt)).join('');
  for (const [k] of SWITCHES) assert.equal(pages.split(`data-switch="${k}"`).length, 2, k);
});
test('the first page leads to every other page and shows each map style', () => {
  const html = settingsView('first', opt);
  for (const p of [...Object.keys(GROUPS), 'account', 'links', 'backup']) assert.match(html, new RegExp(`data-settings="${p}"`));
  for (const [k] of MAPS) assert.ok(existsSync(new URL(`../public/art/style-${k}.webp`, import.meta.url)), k);
});
test('starting the look again leaves the old maps alone', () => {
  globalThis.document = { documentElement: { dataset: {} } };
  Object.assign(look, { map: 'swiss', camps: false, land: true, old: false });
  assert.deepEqual(resetLook().sort(), ['camps', 'land']);
  assert.deepEqual([look.map, look.camps, look.land, look.old], ['dawn', true, false, false]);
});
