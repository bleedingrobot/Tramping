import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import crossings from '../src/data/crossings.json' with { type: 'json' };
import data from '../src/data/tides.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };
import daywalks from '../src/data/daywalks.json' with { type: 'json' };
import { crossingDay, isTimed, judge, nextDay, openPorts, ruleOf, startSuits, tidesAround, tidesMet } from '../src/tides.js';
import { buildNetwork, findWay } from '../src/network.js';
import { distance, MAPS, onMap } from '../src/geo.js';

const ports = openPorts(data.ports), portOf = (c) => ports.get(c.port), by = (id) => crossings.find((c) => c.id === id);
const clock = (t) => new Date(t).toLocaleTimeString('en-GB', { timeZone: 'Pacific/Auckland', hour: '2-digit', minute: '2-digit' });
const nets = {}, net = (id) => (nets[id] ??= buildNetwork(JSON.parse(readFileSync(new URL(`../public/range/${id}.json`, import.meta.url)))));
const hut = (id) => huts.find((h) => h.id === id);
const leg = (region, a, b, day = 0, hours = 4) => ({ day, from: hut(a), to: hut(b), way: findWay(net(region), a, b), hours });
const ids = (legs) => tidesMet(crossings, legs).map((x) => x.c.id);

test('every place has its tides, a rule, a source and a spot on a map', () => {
  assert.equal(new Set(crossings.map((c) => c.id)).size, crossings.length);
  for (const c of crossings) {
    assert.ok(portOf(c), c.id);
    assert.ok(distance(c.lat, c.lon, portOf(c).lat, portOf(c).lon) < 105000, `${c.id} is far from ${c.port}`);
    assert.ok(MAPS.some((m) => onMap(m.id, c.lat, c.lon)), c.id);
    assert.ok(['low', 'high'].includes(c.at) && c.src.startsWith('https://') && (!c.before) === (!c.after) && ruleOf(c), c.id);
    for (const w of c.walks ?? []) assert.ok(daywalks.some((x) => x.link === w), `${c.id} ${w}`);
    for (const h of c.only ?? []) assert.ok(hut(h), h);
  }
});
test('tides go up and down in turn, about six hours apart, to the end of the tables', () => {
  for (const p of ports.values()) {
    assert.ok(p.all.length > 2900 && p.all.at(-1).t > Date.parse('2028-12-31T00:00Z'), p.name);
    for (let i = 1; i < p.all.length; i++) assert.ok(p.all[i].low !== p.all[i - 1].low && p.all[i].t > p.all[i - 1].t, `${p.name} ${i}`);
  }
});
test('low tide at Abel Tasman is what DOC\'s own timetable says, through the end of daylight saving', () => {
  const said = { '2026-12-27': ['06:50', '19:15'], '2027-01-02': ['12:14'], '2027-02-24': ['06:49', '19:13'], '2027-04-03': ['02:13', '14:34'], '2027-04-04': ['02:03', '14:13'], '2027-04-16': ['12:00'] };
  const minutes = (hm) => +hm.slice(0, 2) * 60 + +hm.slice(3);
  for (const [day, want] of Object.entries(said)) {
    const got = tidesAround({}, ports.get('kaiteriteri'), day).day.filter((x) => x.low).map((x) => clock(x.t));
    assert.equal(got.length, want.length, day);
    got.forEach((hm, i) => assert.ok(Math.abs(minutes(hm) - minutes(want[i])) <= 2, `${day} ${hm} for ${want[i]}`));
  }
});
test('a crossing opens around low tide, in daylight only', () => {
  const c = by('awaroa-inlet'), d = crossingDay(c, portOf(c), '2027-01-02'); // low at 12:14
  assert.equal(d.open.length, 1);
  assert.deepEqual(d.open[0].map((t) => (t - d.day.find((x) => x.low).t) / 60000), [-90, 120]);
  const early = crossingDay(c, portOf(c), '2026-12-27'); // lows at 06:50 and 19:15
  assert.equal(early.open[0][0], early.sun[0]);
  assert.equal(early.open.at(-1)[1], early.sun[1]);
  assert.equal(crossingDay(c, portOf(c), '2030-01-01'), null);
  assert.equal(crossingDay(by('goat-bay'), portOf(c), '2027-01-02').open, null);
});
test('a place to avoid at high tide is open the rest of the day', () => {
  const c = by('oke-bay'), d = crossingDay(c, portOf(c), '2027-01-02');
  assert.ok(d.open.length >= 1);
  for (const x of d.list.filter((t) => !t.low)) assert.ok(d.open.every(([a, b]) => b <= x.t - 3600e3 || a >= x.t + 3600e3));
});
test('whether someone gets there at the right time', () => {
  const open = [[100, 200], [500, 600]];
  assert.deepEqual([50, 150, 300, 700, null].map((t) => judge(open, t).say), ['early', 'fits', 'early', 'late', '']);
  assert.equal(judge(open, 300).wait, 200);
  assert.equal(judge(open, 150).spare, open[0][1] - 150);
  assert.equal(judge([], 5).say, 'none');
  assert.equal(judge(null, 5).say, '');
});
test('plans meet the places on their way, in order, and no others', () => {
  assert.deepEqual(ids([leg('kahurangi', 'kahurangi/anchorage-hut', 'kahurangi/bark-bay-hut')]), ['torrent-bay']);
  assert.deepEqual(ids([leg('kahurangi', 'kahurangi/bark-bay-hut', 'kahurangi/awaroa-hut')]), ['bark-bay']);
  assert.deepEqual(ids([leg('kahurangi', 'kahurangi/awaroa-hut', 'kahurangi/whariwharangi-hut')]), ['awaroa-inlet', 'goat-bay']);
  assert.deepEqual(ids([leg('kahurangi', 'kahurangi/whariwharangi-hut', 'kahurangi/awaroa-hut')]), ['goat-bay', 'awaroa-inlet']);
  assert.deepEqual(ids([leg('aspiring', 'aspiring/martins-bay-hut', 'aspiring/big-bay-hut')]), ['long-reef']);
  assert.deepEqual(ids([leg('rakiura', 'rakiura/big-hellfire-hut', 'rakiura/mason-bay-hut')].filter((l) => l.from)), hut('rakiura/big-hellfire-hut') ? ['mason-bay-north'] : []);
  assert.deepEqual(ids([{ day: 0, from: { id: 'x' }, to: hut('kahurangi/kahurangi-keepers-house'), way: null, hours: 5 }]), ['anaweka-river', 'big-river-kahurangi']);
  assert.deepEqual(ids([{ day: 0, from: { id: 'x' }, to: hut('kahurangi/awaroa-hut'), way: null, hours: 5 }]), []);
});
test('no plan in the home ranges meets the tide', () => {
  for (const h of huts.filter((x) => ['tararua', 'ruahine', 'taranaki'].includes(x.region))) for (const c of crossings) assert.ok(distance(h.lat, h.lon, c.lat, c.lon) > 5000, `${h.id} ${c.id}`);
});
test('the hours to a place count from the start of its day', () => {
  const met = tidesMet(crossings, [leg('kahurangi', 'kahurangi/bark-bay-hut', 'kahurangi/awaroa-hut', 0, 4), leg('kahurangi', 'kahurangi/awaroa-hut', 'kahurangi/whariwharangi-hut', 1, 6)]);
  const at = met.find((x) => x.c.id === 'awaroa-inlet');
  assert.equal(at.day, 1);
  assert.ok(at.hours > 0 && at.hours < 0.6, String(at.hours));
  const blank = tidesMet(crossings, [leg('kahurangi', 'kahurangi/bark-bay-hut', 'kahurangi/awaroa-hut', 0, 0), leg('kahurangi', 'kahurangi/awaroa-hut', 'kahurangi/whariwharangi-hut', 0, 6)]);
  assert.equal(blank.find((x) => x.c.id === 'awaroa-inlet').hours, null);
});
test('a first day fits only if every crossing with no way round does', () => {
  const met = tidesMet(crossings, [leg('kahurangi', 'kahurangi/awaroa-hut', 'kahurangi/whariwharangi-hut', 0, 6)]);
  const fits = Array.from({ length: 15 }, (_, i) => nextDay('2027-01-01', i)).filter((d) => startSuits(met, portOf, d));
  assert.ok(fits.length > 0 && fits.length < 10, fits.join());
  for (const d of fits) { const low = tidesAround({}, ports.get('kaiteriteri'), d).day.filter((x) => x.low).map((x) => +clock(x.t).slice(0, 2)); assert.ok(low.some((h) => h >= 6 && h <= 10), `${d} ${low}`); }
  assert.equal(startSuits(tidesMet(crossings, [leg('kahurangi', 'kahurangi/anchorage-hut', 'kahurangi/bark-bay-hut')]), portOf, '2027-01-01'), null); // there is a way round
});
