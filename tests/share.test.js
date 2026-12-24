import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendar, cleanTrip, homeHtml, nzToMs, nzTime, stageOf, tellTime, tripEnds, usualTimes } from '../src/home.js';
import { cleanStory, inStory, storyHtml, storyOf } from '../src/story.js';
import { measure, hutVisits } from '../src/analyse.js';
import { distance } from '../src/geo.js';
import { pagesOf, rowsOf } from '../src/yearbook.js';
import { state, itemsOf, applyItem } from '../src/store.js';
import huts from '../src/data/huts.json' with { type: 'json' };
import { createShareHandler } from '../supabase/functions/share/handler.js';

const trip = { name: 'Powell', region: 'tararua', start: '2026-12-26', due: '2026-12-27T18:00', alarm: '2026-12-27T21:00', party: '', contact: '', car: '', notes: '', days: [{ way: 'A, then B', facts: '', hut: { id: 'powell-hut', name: 'Powell Hut', alt: 1200 } }, { way: 'B, then A', facts: '', hut: null }], lines: [], stops: [] };

test('a trip moves from leaving, to out, to late, to the time to call, and stops when they are out', () => {
  assert.deepEqual(['2026-12-25T23:59', '2026-12-26T00:00', '2026-12-27T18:00', '2026-12-27T18:01', '2026-12-27T21:00', '2026-12-27T21:01'].map((t) => stageOf(trip, null, t)), ['before', 'out', 'out', 'late', 'late', 'alarm']);
  assert.equal(stageOf(trip, 1, '2026-12-27T22:00'), 'safe');
  assert.match(homeHtml(trip, { now: '2026-12-26T12:00' }), /Day 1 of 2[\s\S]*Tonight: Powell Hut/);
  assert.match(homeHtml(trip, { now: '2026-12-29T12:00' }), /Overdue: call 111/);
});
test('trip times are New Zealand clock times, through daylight saving', () => {
  assert.equal(nzTime(Date.UTC(2026, 11, 27, 5, 0)), '2026-12-27T18:00');
  for (const t of ['2026-12-27T21:00', '2026-07-01T06:30', '2026-04-05T12:00', '2026-09-27T09:00']) assert.equal(nzTime(nzToMs(t)), t);
  assert.match(tellTime('2026-12-27T18:00'), /Sunday,? 27 December at 6 pm/);
  assert.match(calendar(trip), /DTSTART:20261227T080000Z/);
  assert.ok(tripEnds(trip.alarm) > nzToMs(trip.alarm) + 20 * 864e5);
  assert.deepEqual(usualTimes({ start: '2026-12-26', days: [1, 2] }), { due: '2026-12-27T18:00', alarm: '2026-12-27T21:00' });
});
test('nothing from a link can put code on the page', () => {
  const bad = '"><img src=x onerror=alert(1)>', t = cleanTrip({ ...trip, name: bad, notes: bad, days: [{ way: bad, facts: bad, hut: { id: bad, name: bad, alt: bad } }], lines: [{ kind: 'route', points: [[1, bad], [1, 2]] }] });
  assert.doesNotMatch(homeHtml(t), /<img src=x/);
  assert.equal(cleanTrip({ ...trip, start: bad }), null);
  const s = cleanStory({ name: bad, words: bad, region: bad, km: bad, days: [{ date: bad, km: bad, huts: [{ id: bad }, { id: huts[0].id, note: bad, company: bad }], lines: [] }], photos: [{ id: bad }, { id: 'abc123', note: bad, day: 0 }] });
  assert.doesNotMatch(storyHtml(s, { abc123: bad }), /<img src=x/);
});

const hut = huts.find((h) => h.id === 'powell-hut') ?? huts[0], T0 = Date.UTC(2026, 11, 5, 20) / 1000;
const points = Array.from({ length: 401 }, (_, i) => [hut.lat - 0.04 + i * 0.0002, hut.lon, 500 + i, T0 + i * 60, 140]);
const tramp = { id: 'tramp1', name: 'Walk', region: hut.region, date: '2026-12-06', points };
const photos = [{ id: 'photohome', t: T0 + 60, lat: points[1][0], lon: hut.lon, note: '' }, { id: 'photohut1', t: T0 + 12000, lat: hut.lat, lon: hut.lon, note: 'The hut' }, { id: 'photonone', t: T0 + 13000, lat: null, lon: null, note: '' }];
const make = (story) => { const t = { ...tramp, story }; return storyOf(t, { m: measure(points), visits: hutVisits(points, [hut]) }, photos, { [hut.id]: { date: '2026-12-06', note: 'Windy', company: 'Sam' } }); };

test('a story hides both ends of the track, photos taken there, and who came, until told otherwise', () => {
  const d = make(), all = d.days.flatMap((x) => x.lines).flat();
  assert.ok(all.length > 100);
  for (const e of [points[0], points.at(-1)]) for (const p of all) assert.ok(distance(e[0], e[1], p[0], p[1]) >= 500);
  assert.deepEqual(d.photos.map((p) => p.id), ['photohut1']);
  assert.equal(d.days[0].huts[0].note, 'Windy');
  const text = JSON.stringify(d);
  assert.doesNotMatch(text, /Sam/);
  assert.doesNotMatch(text, new RegExp(String(T0).slice(0, 6)));
  assert.ok(all.every((p) => p.length === 3), 'no clock times or heart rates');
  const open = make({ ends: false, company: true, pics: { photonone: true } });
  assert.deepEqual(open.photos.map((p) => p.id), ['photohome', 'photohut1', 'photonone']);
  assert.match(JSON.stringify(open), /Sam/);
});
test('a photo put in by hand near home gives away no place', () => {
  const d = make({ pics: { photohome: true } }), p = d.photos.find((x) => x.id === 'photohome');
  assert.equal(p.lat, null); assert.equal(p.lon, null);
  assert.equal(inStory(tramp, photos[0]), false);
});
test('the story and trip times sync with the record', () => {
  state.sync = {};
  applyItem({ kind: 'tramp', id: 'tramp1', data: { ...tramp, story: { words: 'Hi', pics: { photohut1: false, 'bad id': true }, ends: false } }, edited: 5 }, new Set());
  assert.deepEqual(itemsOf(state)['tramp/tramp1'].story, { words: 'Hi', cover: '', ends: false, notes: true, company: false, pics: { photohut1: false } });
  applyItem({ kind: 'plan', id: 'p1', data: { id: 'p1', days: [], due: trip.due, alarm: 'soon' }, edited: 5 }, new Set());
  assert.equal(state.plans[0].due, trip.due); assert.ok(!state.plans[0].alarm);
});
test('tall photos pair up in the yearbook, wide ones do not', () => {
  const p = (id) => ({ id }), ids = (r) => r.map((x) => x.map((y) => y.id).join('+')).join(' ');
  assert.equal(ids(rowsOf(['a', 'b', 'c', 'd', 'e'].map(p), { a: 0.75, b: 0.75, c: 0.75, d: 1.33, e: 0.75 })), 'a+b c d e');
});
test('long words are split over yearbook pages without losing any', () => {
  const text = Array.from({ length: 900 }, (_, i) => `word${i}`).join(' ') + '\nLast one';
  const got = pagesOf(text, 1000);
  assert.ok(got.length > 5 && got.every((p) => p.length <= 1000));
  assert.equal(got.join(' ').replace(/\s+/g, ' '), text.replace(/\s+/g, ' '));
});
test('the share function gives up one link at a time, and only the owner\'s chosen photos', async () => {
  const id = 'A'.repeat(22), old = 'B'.repeat(22), dropped = [];
  const rows = { [id]: { user_id: 'me', kind: 'story', data: { photos: [{ id: 'abc123' }, { id: '../you/abc123' }, { id: 'lost99' }] }, out_at: null, ends: null, changed: 1 }, [old]: { user_id: 'me', kind: 'trip', data: {}, out_at: null, ends: 5, changed: 1 } };
  const h = createShareHandler({ now: () => 10, find: async (x) => rows[x] ?? null, drop: async (x) => dropped.push(x), sign: async (p) => { assert.deepEqual(p, ['me/abc123.jpg', 'me/lost99.jpg']); return { 'me/abc123.jpg': 'https://x/signed' }; } });
  const ask = (body) => h(new Request('https://x', { method: 'POST', body: JSON.stringify(body) }));
  const res = await ask({ id }), got = await res.json();
  assert.equal(res.status, 200); assert.deepEqual(got.photos, { abc123: 'https://x/signed' }); assert.ok(!('user_id' in got));
  for (const x of [{ id: old }, { id: 'C'.repeat(22) }, { id: '%' }, {}, null]) assert.equal((await ask(x)).status, 404);
  assert.deepEqual(dropped, [old]);
});
