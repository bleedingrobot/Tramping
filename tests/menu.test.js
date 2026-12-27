import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Vite fills in import.meta.glob; Node has no such thing.
registerHooks({ load: (url, ctx, next) => (url.endsWith('/src/look.js') ? { format: 'module', shortCircuit: true, source: readFileSync(new URL(url), 'utf8').replace(/import\.meta\.glob\([^)]*\)/, '{}') } : next(url, ctx)) });
const { LAYERS } = await import('../src/menu.js');
const { GROUPS } = await import('../src/settings.js');
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('every layer in the Layers menu is a switch in Settings, and each map switch is in the menu', () => {
  const inMenu = LAYERS.flatMap(([, set]) => set.map(([k]) => k));
  assert.deepEqual([...inMenu].sort(), GROUPS.map.filter((k) => k !== 'rock').sort()); // What rock is this? is a tap on the ground, not something drawn
});

test('the map keeps few buttons on a phone, and SOS is one of them', () => {
  const tools = html.match(/<div id="tools">([\s\S]*?)\n<\/div>/)[1], ids = [...tools.matchAll(/<button id="([^"]+)"/g)].map((m) => m[1]);
  const onPhone = ids.filter((id) => !['zin', 'zout', 'rot'].includes(id)); // hidden there by src/style.css
  assert.ok(onPhone.includes('sos'));
  assert.ok(onPhone.length <= 7, onPhone.join());
});

test('each button is on the page once', () => {
  const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(new Set(ids).size, ids.length);
});
