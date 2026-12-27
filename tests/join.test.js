import test from 'node:test';
import assert from 'node:assert/strict';
import { daysOf, inOrder, join, joinable, nameFor, split, trips } from '../src/join.js';
import { measure } from '../src/analyse.js';
import { clipSecs } from '../src/look/film.js';

const H = 3600, DAY = 24 * H, T = Date.parse('2026-01-10T20:00Z') / 1000; // 9 am in New Zealand
const dayOf = (s) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' }).format(s * 1000);
/** A walk along a line of longitude from one latitude to another, six hours long. */
const walk = (id, from, to, start, more) => ({ id, name: id, region: 'x', date: dayOf(start), points: Array.from({ length: 13 }, (_, i) => [from + (to - from) * i / 12, 177, 600, start + i * H / 2, null]), ...more });
const ids = (list) => list.map((r) => r.map((t) => t.id));
const three = () => [walk('a', -38.8, -38.75, T), walk('b', -38.75, -38.7, T + DAY), walk('c', -38.67, -38.6, T + 2 * DAY)];

test('days that carry on from each other are one trip', () => {
  const [a, b, c] = three();
  assert.deepEqual(ids(trips([c, a, b], [])), [['a', 'b', 'c']]);
  assert.deepEqual(ids(trips([a, b, c], [], 1000)), [['a', 'b']], 'only close ones without asking');
  assert.deepEqual(trips([a, c], []), [], 'a day missing between');
  assert.deepEqual(trips([a, walk('far', -39.5, -39.4, T + DAY)], []), []);
  assert.deepEqual(trips([a, { ...b, apart: true }], []), []);
});
test('walks from home on two days are not a trip, but day trips from a hut are', () => {
  const round = (id, start) => { const w = walk(id, -38.8, -38.75, start); w.points.at(-1)[0] = -38.8; return w; }, two = [round('a', T), round('b', T + DAY)];
  assert.deepEqual(trips(two, []), []);
  assert.deepEqual(ids(trips(two, [{ lat: -38.801, lon: 177 }])), [['a', 'b']]);
});
test('any tramp can be joined by hand, the closest in time first, unless it was recorded at the same time', () => {
  const [a, b, c] = three(), later = walk('later', -39, -38.9, T + 30 * DAY), twin = walk('twin', -38.8, -38.7, T + DAY + H);
  assert.deepEqual(joinable(b, [later, a, twin, c, b]).map((t) => t.id), ['a', 'c', 'later']);
  assert.deepEqual(inOrder([later, c, a]).map((t) => t.id), ['a', 'c', 'later']);
});
test('names are put together', () => {
  assert.equal(nameFor(['Lake Waikaremoana Day 1', 'Lake Waikaremoana Day 2']), 'Lake Waikaremoana');
  assert.equal(nameFor(['Wairoa Hiking', 'Wairoa Hiking']), 'Wairoa Hiking');
  assert.equal(nameFor(['Onepoto', 'Marauiti']), 'Onepoto');
  assert.equal(nameFor(['Day 1', 'Day 2']), 'Day 1');
});
test('joined days can be taken apart, and keep what was private private', () => {
  const [a, b, c] = three();
  a.story = { words: 'One', ends: true, notes: true, company: true, cover: '', pics: { aaaaaa: true } };
  b.story = { words: 'Two', ends: false, notes: false, company: true, cover: 'bbbbbb', pics: {} };
  a.film = ['aaaaaa'];
  const all = join([join([a, b], 'ab'), c], 'abc');
  assert.equal(all.points.length, 39);
  assert.deepEqual(all.parts.map((p) => p.name), ['a', 'b', 'c']);
  assert.deepEqual(all.story, { words: 'One\n\nTwo', ends: true, notes: false, company: false, cover: 'bbbbbb', pics: { aaaaaa: true } });
  assert.equal(all.film, undefined);
  let n = 0;
  const back = split(all, { newId: () => `n${n++}`, dayOf, regionOf: () => 'x' });
  assert.deepEqual(back.map(({ name, date, points }) => ({ name, date, points })), [a, b, c].map(({ name, date, points }) => ({ name, date, points })));
  assert.deepEqual(back[0].film, ['aaaaaa']);
  assert.deepEqual(trips(back, []), [], 'not put together again');
});
test('each day starts where its first point is, and a jump overnight is not walked', () => {
  const [, b, c] = three(), all = join([b, c], 'bc'), km = (t) => measure(t.points).km.at(-1);
  assert.deepEqual(daysOf(all.points, dayOf), [{ i: 0, date: '2026-01-12' }, { i: 13, date: '2026-01-13' }]);
  assert.ok(Math.abs(km(all) - km(b) - km(c)) < 0.001);
  assert.equal(measure([...b.points, ...c.points.map((p) => [p[0], p[1], 900, p[3], null])]).climb.at(-1), 0);
  assert.deepEqual(daysOf([[0, 0, 0, null], [0, 0, 0, null]], dayOf), []);
  assert.ok(clipSecs(46, 0, 4) > clipSecs(46, 0, 1));
});
test('a joined tramp survives a backup, and days that do not add up are dropped', async () => {
  const { restore, state } = await import('../src/store.js');
  const good = join(three(), 'good'), bad = { ...join(three(), 'bad'), parts: [{ name: 'a', n: 5 }] };
  restore(JSON.stringify({ kind: 'tramping-record', tramps: [good, bad, walk('alone', 0, 1, T, { apart: true })] }), new Set());
  const get = (id) => state.tramps.find((t) => t.id === id);
  assert.deepEqual(get('good').parts, good.parts);
  assert.equal(get('bad').parts, undefined);
  assert.equal(get('alone').apart, true);
});
