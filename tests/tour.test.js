import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STEPS, cardSpot, isNew } from '../src/tour.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const empty = { visits: {}, plans: [], tramps: [] }, fresh = { seen: false, address: '', open: null };

test('the tour opens by itself only for someone new', () => {
  assert.equal(isNew(empty, fresh), true);
  assert.equal(isNew(empty, { ...fresh, seen: true }), false);
  assert.equal(isNew(empty, { ...fresh, address: '#emergency' }), false);
  assert.equal(isNew(empty, { ...fresh, open: { hut: {} } }), false);
  assert.equal(isNew({ ...empty, visits: { a: {} } }, fresh), false);
  assert.equal(isNew({ ...empty, plans: [{}] }, fresh), false);
  assert.equal(isNew({ ...empty, tramps: [{}] }, fresh), false);
});

test('what each step lights up is still in the site', () => {
  const html = read('index.html'), main = read('src/main.js'), country = read('src/country.js');
  assert.match(main, /<ul id="hutlist"/);
  assert.match(main, /<button class="go" data-newplan>/);
  assert.match(country, /class="here"/); assert.match(country, /class="keep"/); assert.match(country, /class="areas"/);
  assert.match(html, /id="tools"/); assert.match(html, /<h1 id="title">/); assert.match(main, /<button data-areas aria-expanded/);
  assert.deepEqual(STEPS.flatMap((s) => s.at ?? []), ['#title button', '#hutlist > li', '[data-newplan]', '.areas .here .keep', '.areas .keep', '#tools > button']);
});

test('the card stays on the screen, clear of what is lit where there is room', () => {
  const phone = { width: 393, height: 851 }, card = { width: 369, height: 230 };
  const row = { left: 0, right: 393, top: 600, bottom: 660 }, over = cardSpot(row, card, phone, true);
  assert.ok(over.top + card.height < row.top);
  const tools = { left: 330, right: 385, top: 8, bottom: 295 }, under = cardSpot(tools, card, phone, true);
  assert.ok(under.top > tools.bottom && under.top + card.height < phone.height);
  const wide = { width: 1280, height: 720 }, desk = { width: 380, height: 230 };
  assert.ok(cardSpot({ left: 10, right: 370, top: 300, bottom: 350 }, desk, wide, false).left > 370);
  assert.ok(cardSpot({ left: 1210, right: 1270, top: 10, bottom: 400 }, desk, wide, false).left + desk.width < 1210);
  assert.ok(cardSpot({ left: 0, right: 393, top: 20, bottom: 340 }, card, { width: 393, height: 380 }, true).top >= 12);
});
