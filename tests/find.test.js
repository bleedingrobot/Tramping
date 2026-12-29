import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('Find a hut is on the map itself, and opens the one search there is', () => {
  const html = read('index.html'), main = read('src/main.js');
  assert.match(html, /<button id="seek">[\s\S]*?Find a hut<\/span><\/button>\n<div id="tools">/); // outside the menus and the panel
  assert.match(main, /\$\('seek'\)\.onclick = findHut/);
  assert.equal(main.match(/id="find"/g).length, 1);
});
