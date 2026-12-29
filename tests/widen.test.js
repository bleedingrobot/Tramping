import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEAST, MAP, USUAL, most, within } from '../src/widen.js';

test('the panel can be widened, but the map always keeps some room', () => {
  assert.equal(within(600, 1440), 600);
  assert.equal(within(5000, 1440), 1440 - MAP);
  assert.equal(within(50, 1440), LEAST);
  assert.ok(most(768) > USUAL); // an iPad held upright
});
test('the style sheet has the same limits, and none of it on a phone', () => {
  const css = readFileSync(new URL('../src/style.css', import.meta.url), 'utf8');
  assert.ok(css.includes(`--sheet:clamp(${LEAST}px,var(--wide,${USUAL}px),calc(100vw - ${MAP}px))`));
  assert.match(css, /@media\(max-width:760px\)\{:root\{--sheet:0px\}/);
});
