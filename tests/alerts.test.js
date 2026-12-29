import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closedNow, createAlerts, follows, gather, isClosure, isHazard } from '../src/alerts.js';
import { camps } from '../src/camps.js';
import huts from '../src/data/huts.json' with { type: 'json' };
import { createDocHandler, plainText, readAlerts, readLines } from '../supabase/functions/doc-alerts/handler.js';

const HOUR = 3600e3, esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const powell = huts.find((h) => h.name === 'Powell Hut'), jumbo = huts.find((h) => h.name === 'Jumbo Hut');
const camp = camps.find((c) => c.name === 'Holdsworth Campsite');
const hutAlerts = [{ assetId: powell.doc, name: 'Powell Hut', alerts: [{ displayDate: '1 December 2026', heading: 'Hut closed', detail: '<p>1 December 2026</p><p>The hut is <b>closed</b> &amp; locked.</p><ul><li>Use another hut</li></ul>' }] }, { assetId: 'x', name: 'Quiet', alerts: [] }];
const campAlerts = [{ assetId: camp.doc, name: camp.name, alerts: [{ displayDate: '3 December 2026', heading: 'Campsite closed', detail: 'Flood damage' }] }];
const trackAlerts = [{ assetId: 'aaa-1', name: 'Ridge Track', alerts: [{ displayDate: '2 December 2026', heading: 'Slip', detail: 'Take care' }] }];
const allTracks = [{ assetId: 'aaa-1', line: [[[powell.lon, powell.lat], [jumbo.lon, jumbo.lat]]] }, { assetId: 'other', line: [] }];

/** DOC, the kept row and the clock, all standing in. */
function world({ key = 'k', fail = () => false } = {}) {
  const w = { now: 1e12, row: { data: null, at: 0 }, tried: 0, asked: [], fail, key };
  w.call = createDocHandler({
    now: () => w.now, key: () => w.key, get: async () => w.row,
    claim: async (now, wait) => w.tried < now - wait && !!(w.tried = now),
    put: async (data, at) => { w.row = JSON.parse(JSON.stringify({ data, at })); },
    fetch: async (url, { headers }) => {
      const path = url.replace('https://api.doc.govt.nz/', '').split('?')[0];
      w.asked.push(path);
      assert.equal(headers['x-api-key'], 'k');
      return w.fail(path) ? new Response('{"message":"Forbidden"}', { status: 403 }) : Response.json({ 'v2/huts/alerts': hutAlerts, 'v1/tracks/alerts': trackAlerts, 'v2/campsites/alerts': campAlerts, 'v1/tracks': allTracks }[path]);
    },
  });
  w.read = async () => { const r = await w.call(new Request('https://x/')); return [r.status, await r.json()]; };
  return w;
}

test('DOC\'s HTML becomes plain lines, without the date it repeats', () => {
  const [a] = readAlerts(hutAlerts);
  assert.deepEqual(a.alerts, [{ title: 'Hut closed', date: '1 December 2026', text: 'The hut is closed & locked.\n• Use another hut' }]);
  assert.equal(plainText('T&#257;ne&nbsp;M&#x101;huta<script>bad()</script><br/>next'), 'Tāne Māhuta\nnext');
  assert.throws(() => readAlerts({ message: 'no' }));
});
test('track lines are read however deep they are, either way round', () => {
  assert.deepEqual(readLines([[175.1, -40.1], [175.2, -40.2]]), [[[-40.1, 175.1], [-40.2, 175.2]]]);
  assert.equal(readLines([[[[-40.1, 175.1], [-40.2, 175.2]]], [[[-41, 175], [-41.1, 175]]]]).length, 2);
  assert.deepEqual(readLines(undefined), []);
});
test('DOC is asked at most once an hour, and for every track only when one is new', async () => {
  const w = world(), [status, first] = await w.read();
  assert.equal(status, 200);
  assert.equal(first.tracks.list[0].lines[0].length, 2);
  await w.read();
  assert.equal(w.asked.length, 4);
  w.now += HOUR + 1;
  await w.read();
  assert.deepEqual(w.asked.slice(4), ['v2/huts/alerts', 'v1/tracks/alerts', 'v2/campsites/alerts']);
});
test('when DOC does not answer, the old alerts are served with their own time', async () => {
  const w = world();
  await w.read();
  const then = w.now;
  w.now += 5 * HOUR; w.fail = (p) => p === 'v1/tracks/alerts';
  let [, d] = await w.read();
  assert.equal(d.huts.at, w.now); assert.equal(d.tracks.at, then);
  w.now += 5 * HOUR; w.fail = () => true;
  let status; [status, d] = await w.read();
  assert.equal(status, 200); assert.equal(d.tracks.at, then);
});
test('with no key, or one DOC refuses, it says so and never gives an empty list', async () => {
  const none = world({ key: '' });
  assert.deepEqual(await none.read(), [503, { error: 'no-key' }]);
  assert.equal(none.asked.length, 0);
  const bad = world({ fail: () => true });
  assert.deepEqual(await bad.read(), [503, { error: 'doc' }]);
  await bad.read();
  assert.equal(bad.asked.length, 3, 'waits a minute before asking again');
});
test('closures are told from other alerts', () => {
  assert.deepEqual(['Track closed until May', 'Hut closure', 'Bridge now open, was closed', 'Enclosed toilet out of order', 'Track reopened', 'Tarn Ridge Hut unsafe', 'Jervois Hut fireplace closed'].map((title) => isClosure({ title })), [true, true, false, false, false, true, false]);
  const [a, b] = gather([{ name: 'A', alerts: [{ title: 'Slip', text: '' }] }, { name: 'A', alerts: [{ title: 'Closed', text: 'x' }] }, { name: 'B', alerts: [{ title: 'Closed', text: 'x' }] }]);
  assert.deepEqual([a.title, a.on, b.title], ['Closed', ['A', 'B'], 'Slip']);
});
test('trips skip only huts that are closed now', () => {
  const now = (title) => closedNow({ title });
  for (const t of ['Tauanui Hut closed', 'Jam Hut temporary closure', 'Hut closed until 5 May', 'Pouri Hut destroyed by fire', 'Evangeline Bivvy temporarily removed', 'Old Hut has been demolished']) assert.ok(now(t), t);
  for (const t of ['Tarn Ridge Hut unsafe', 'Kelly Knight Hut Track closed', 'Access from Cape Palliser Road to Washpool Hut closed', 'Kahutara Bivvy closed for repairs 11-17 January', 'Hope Arm Hut closed for repairs 15 to 18 January 2027', 'Jervois Hut fireplace closed', 'Glaisnock Hut fireplace removed', 'Rakeahua Hut fireplace being removed', 'Bridge destroyed near Top Hut', 'Upper Nina Bivvy relocated', 'Otutu Hut unavailable in February']) assert.ok(!now(t), t);
});
test('a track alert is for a plan that walks the track, not one that crosses it', () => {
  const along = [[-40.8, 175.4], [-40.8, 175.42]], across = [[-40.79, 175.41], [-40.81, 175.41]];
  assert.ok(follows(along, [[[-40.8005, 175.405], [-40.8005, 175.415]]]));
  assert.ok(!follows(along, [across]));
  assert.ok(!follows(along, [[[-40.9, 175.4], [-40.9, 175.42]]]));
});
test('alerts reach the hut, the plan and the area, and nothing in them can put code on the page', async () => {
  const [, data] = await world().read(), alerts = createAlerts({ esc, plural, huts, redraw() {} });
  assert.equal(alerts.atHut(powell), '');
  data.huts.at = data.tracks.at = Date.now();
  data.huts.list[0].alerts[0].text = '<img src=x>';
  alerts.take(data);
  assert.match(alerts.atHut(powell), /Hut closed[\s\S]*Slip/);
  assert.doesNotMatch(alerts.atHut(powell), /<img/);
  assert.equal(alerts.mark(powell), 'Closed or unsafe'); assert.equal(alerts.mark(jumbo), '');
  const leg = { from: powell, to: jumbo, way: { parts: [{ points: [[powell.lat, powell.lon], [jumbo.lat, jumbo.lon]] }] } };
  assert.deepEqual(alerts.onPlan([leg]).map((a) => a.title), ['Hut closed', 'Slip']);
  assert.deepEqual(alerts.onPlan([{ from: null, to: powell, way: null }]).map((a) => a.title), ['Hut closed'], 'a plan with only its hut filled in');
  assert.ok(alerts.shut(powell) && !alerts.shut(jumbo));
  assert.equal(alerts.count('tararua'), 2);
  alerts.take({ ...data, huts: { at: Date.now(), list: [{ ...data.huts.list[0], alerts: [{ title: 'Jumbo Hut closed', date: '', text: '' }] }] } });
  assert.ok(!alerts.shut(powell), 'an alert about the next hut along');
  alerts.take(data);
  assert.equal(alerts.count('fiordland'), 0);
  const kiwi = huts.find((h) => h.region === 'fiordland');
  assert.match(alerts.atHut(kiwi), /None for this hut/);
  alerts.take({ ...data, tracks: null });
  assert.doesNotMatch(alerts.atHut(kiwi), /None for/, 'no all clear while half is missing');
  assert.match(alerts.atHut(kiwi), /track alerts did not arrive/);
});
test('a campsite shows its own alerts, and never an all clear when they did not come', async () => {
  const [, data] = await world().read(), alerts = createAlerts({ esc, plural, huts, camps, redraw() {} }), other = camps.find((c) => c.region === 'aorangi');
  for (const k of ['huts', 'tracks', 'camps']) data[k].at = Date.now();
  alerts.take(data);
  assert.match(alerts.atCamp(camp), /Campsite closed/);
  assert.equal(alerts.mark(camp), 'Closed or unsafe');
  assert.match(alerts.atCamp(other), /None for this campsite/);
  assert.deepEqual(alerts.onPlan([{ from: camp, to: null, way: null }]).map((a) => a.title), ['Campsite closed']);
  assert.equal(alerts.count('tararua'), 3);
  alerts.take({ ...data, camps: null });
  assert.doesNotMatch(alerts.atCamp(other), /None for/);
  assert.match(alerts.atCamp(other), /campsite alerts did not arrive/);
  assert.doesNotMatch(alerts.planSection([{ from: other, to: null, way: null }]), /None for/);
});
test('an alert that is not a closure still counts if it is about the way', () => {
  for (const title of ['Lower Waiohine Track slip', 'Iron Bark suspension bridge damage', 'Treefall on St James Walkway', 'Bridge damaged on North Borland Track', 'High river levels on Aparima River Track', 'No water taxi for Lake Tarawera', 'Upper Nina Bivvy relocated', 'Track closed', 'Toilet and bridge washed away in floods', 'Something DOC has never said before']) assert.ok(isHazard({ title }), title);
  for (const title of ['Jervois Hut fireplace closed', 'Abel Tasman Coast Track fire pits closed', 'No firewood at Te Puia Hut', 'Zoo Hut toilet damage', 'Empty water tank at Ball Hut', 'No drinking water at Manson Bivvy', 'Car park fees at Blue Pools', 'Predator control for Ulva Island/Te Wharawhara', 'Didymo detected in the Kaipo River', 'Colin Todd Hut radio not working']) assert.ok(!isHazard({ title }), title);
});
test('a plan and a road end say so when DOC\'s alerts are not here', async () => {
  const [, data] = await world().read(), alerts = createAlerts({ esc, plural, huts, redraw() {} }), legs = [{ from: powell, to: jumbo, way: null }], end = { lat: powell.lat, lon: powell.lon };
  assert.match(alerts.planSection(legs), /not on this device yet/); assert.match(alerts.atEnd(end), /not on this device yet/);
  assert.equal(alerts.planSection([{ from: null, to: null, way: null }]), '');
  assert.ok(!alerts.heard(legs));
  alerts.take({ ...data, tracks: null });
  assert.ok(!alerts.heard(legs)); assert.doesNotMatch(alerts.atEnd(end), /None for/);
  alerts.take(data);
  assert.ok(alerts.heard(legs));
  assert.match(alerts.atEnd(end), /Slip/); assert.match(alerts.atEnd({ lat: -45, lon: 168 }), /None for the DOC tracks from here/);
  assert.match(alerts.atEnd({ lat: -45, lon: 168 }, ['Ridge Track']), /Slip/, 'a walk DOC names from there');
});
