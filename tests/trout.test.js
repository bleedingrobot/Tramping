import test from 'node:test';
import assert from 'node:assert/strict';
import list from '../src/data/trout.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };
import { distance, onMap } from '../src/geo.js';
import { createTrout, EXTRA, kinds, unpack } from '../src/trout.js';

const waters = list.map(unpack), named = (n) => waters.find((t) => t.name === n);

test('every trout water is on its map near a hut we have, with a source', () => {
  assert.ok(waters.length > 60);
  assert.equal(new Set(waters.map((t) => t.key)).size, waters.length);
  for (const t of waters) {
    assert.match(t.key, /^[a-z-]+$/);
    assert.ok(onMap(t.region, t.lat, t.lon), t.name);
    assert.ok(t.huts.length && t.huts.every((id) => huts.some((h) => h.id === id)), t.name);
    const h = huts.find((x) => x.id === t.huts[0]);
    assert.ok(distance(t.lat, t.lon, h.lat, h.lon) < 5000, t.name);
    assert.ok(t.about && t.sources.length && t.sources.every(([name, url]) => name && url.startsWith('https://')), t.name);
    assert.ok(t.extra.every((x) => EXTRA[x]), t.name);
  }
});

test('no page gives season dates or bag limits, which change each year', () => {
  for (const t of waters) assert.doesNotMatch(t.about, /January|February|March|April|\bMay\b|June|July|August|September|October|November|December|bag limit|\d+ (trout|fish)\b/, t.name);
});

test('trout pages, hut pages and plans say what is needed', () => {
  const shown = [], ui = { open: null }, look = { trout: true };
  const t = createTrout({ esc: (s) => s, plural: (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, huts, ui, look, here: () => 'tararua', areaName: (id) => id, go() {}, goTo() {}, redraw() {}, redrawHere() {}, show: (...a) => shown.push(a) });
  const karamea = named('Upper Karamea River'), hut = huts.find((h) => h.name === 'Mitre Flats Hut');
  assert.equal(t.atHut(hut), '', 'nothing before the list has loaded');
  return t.load().then(() => {
    assert.equal(shown.at(-1)[1].length, waters.length);
    const page = t.troutView(karamea);
    assert.match(page, /Brown trout\./); assert.match(page, /Designated Waters Licence/); assert.match(page, /fishing-regulations/); assert.match(page, /Venus Hut/);
    assert.match(t.troutView(named('Clinton River')), /controlled-period[\s\S]*Clean Gear Certificate/);
    assert.match(t.atHut(hut), /Upper Waingawa River/);
    assert.match(t.onPlan([{ from: null, to: hut }, { from: hut, to: null }]), /Worth carrying a rod/);
    assert.equal(t.onPlan([{ from: null, to: null }]), '');
    ui.open = { trouts: true };
    assert.match(t.view(), /5 places/); assert.doesNotMatch(t.view(), /Karamea/);
    ui.open.all = true; ui.open.find = 'venus';
    assert.match(t.view(), /Karamea/);
    look.trout = false; t.drawMarks();
    assert.deepEqual(shown.at(-1), ['setTrout', []]);
    assert.equal(t.atHut(hut), '');
  });
});

test('the kind of trout is only named where a source does', () => {
  assert.equal(kinds(named('Makaroro River')), 'Trout');
  assert.equal(kinds(named('Upukerora River')), 'Rainbow trout');
});
