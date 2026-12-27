import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { allMaps, everyMap, keepAreas, keepEveryOld, keepOld, keepsAll } from '../src/areas.js';
import { MAPS } from '../src/geo.js';

const root = new URL('../', import.meta.url), names = (d) => readdirSync(new URL(d, root), { withFileTypes: true });

test('download everything leaves no map out', () => {
  const live = Object.keys(JSON.parse(readFileSync(new URL('public/topo/index.json', root))).ranges);
  assert.deepEqual(live.filter((id) => !everyMap().includes(id)), []);
  assert.equal(keepsAll(), false);
  keepAreas(MAPS.map((r) => r.id), true); keepOld(true);
  assert.equal(keepsAll(), false, 'the old maps are part of everything');
  keepEveryOld(true);
  assert.equal(keepsAll(), true);
  assert.deepEqual(live.filter((id) => !allMaps().includes(id)), []);
});

test('every folder of files the site serves is one it saves', () => {
  const saved = /for \(const dir of \[([^\]]+)\]/.exec(readFileSync(new URL('vite.config.js', root), 'utf8'))[1];
  for (const d of names('public').filter((f) => f.isDirectory() && f.name !== 'topo')) assert.ok(saved.includes(`'${d.name}'`), `${d.name} is not in the list in vite.config.js`);
});
