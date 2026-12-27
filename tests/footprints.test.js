import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRADES, createFootprints, routesAlong, searchRoutes } from '../src/footprints.js';
import { decode } from '../src/network.js';
import huts from '../src/data/huts.json' with { type: 'json' };

const text = readFileSync(new URL('../public/footprints/tararua.json', import.meta.url), 'utf8'), book = JSON.parse(text);
const get = (id) => book.routes.find((r) => r.id === id), ids = new Set(book.routes.map((r) => r.id)), hutIds = new Set(huts.map((h) => h.id));

test('every route has its words, a chapter, its page at the club and real huts', () => {
  assert.equal(ids.size, book.routes.length);
  assert.ok(book.routes.filter((r) => r.no).length > 180);
  for (const r of book.routes) {
    assert.ok(r.name && r.words.length && r.words.every((w) => (typeof w === 'string' ? w : w[1]).trim()), r.id);
    assert.ok(book.chapters.some((c) => c.id === r.chapter), r.id);
    assert.ok(r.url.startsWith('https://www.ttc.org.nz/TararuaFootprints/'), r.id);
    assert.ok(r.grades.every((g) => GRADES[g]), r.id);
    assert.ok([...r.on, ...r.huts].every((h) => hutIds.has(h)) && !r.on.some((h) => r.huts.includes(h)), r.id);
    if (r.line) assert.ok(decode(r.line).every(([lat, lon]) => lat < -40.5 && lat > -41.2 && lon > 175 && lon < 175.7), r.id);
  }
});

test('links inside the guide go to routes that are here, and nothing of the page around them is left', () => {
  for (const r of book.routes) for (const [, to] of r.words.flat().join(' ').matchAll(/\[\[([^|\]]*)\|/g)) assert.ok(to.startsWith('http') || ids.has(to), to);
  assert.doesNotMatch(text, /⟦|⟧|cURL|Creative Commons|Search the Tararua|\{(FG|OT|BN)\}/);
});

test('no phone numbers are copied', () => {
  for (const r of book.routes) assert.doesNotMatch(r.words.map((w) => (typeof w === 'string' ? w : w[1])).join(' ').replace(/\[\[http[^|]*\|/g, ''), /\(?\b0\d\)? \d{3} \d{4}/, r.id);
});

test('a search takes every word, without macrons, and puts names first', () => {
  const found = searchRoutes(book.routes, 'otaki waitewaewae');
  assert.equal(found[0].id, '14.2');
  assert.deepEqual(searchRoutes(book.routes, 'zebra crossing'), []);
});

test('a plan along a route finds it, and one elsewhere does not', () => {
  const field = decode(get('14.5').line);
  const on = routesAlong(book.routes, field).map((r) => r.id);
  assert.ok(on.includes('14.5') && !on.includes('14.6'));
  assert.ok(routesAlong(book.routes, [...field].reverse()).some((r) => r.id === '14.5'), 'the other way round too');
  assert.deepEqual(routesAlong(book.routes, [[-39.3, 174.1], [-39.31, 174.12]]), []);
  assert.deepEqual(routesAlong(book.routes, [field[0], null, field.at(-1)]), [], 'a gap between legs is not walked');
});

test('a hut page lists its routes, and the page of a route credits the club', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => ({ ok: true, json: async () => book }));
  let drawn;
  const ready = new Promise((ok) => { drawn = ok; });
  const f = createFootprints({ esc: (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), when: String, plural: (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, huts, ui: {}, look: { footprints: true }, go() {}, redraw: () => drawn(), planPath: () => [] });
  const hut = (id) => huts.find((h) => h.id === id);
  assert.match(f.atHut(hut('tararua/field-hut')), /Fetching/);
  await ready;
  assert.match(f.atHut(hut('tararua/field-hut')), /data-footprint="14.5"/);
  assert.equal(f.atHut(huts.find((h) => h.region === 'ruahine')), '');
  const page = f.view('14.5');
  assert.match(page, /Tararua Tramping Club/);
  assert.match(page, /creativecommons\.org\/licenses\/by-nc-nd\/4\.0/);
  assert.doesNotMatch(page, /\[\[|undefined/);
  for (const r of book.routes) assert.doesNotMatch(f.view(r.id), /\[\[|undefined|\]\]/, r.id);
});
