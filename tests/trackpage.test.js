import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  load(url, ctx, next) {
    return url.endsWith('.json') ? { format: 'module', shortCircuit: true, source: `export default ${readFileSync(new URL(url), 'utf8')}` } : next(url, ctx);
  },
});
const { goesAlong, heading, longTrips, throughWay, wholeTrack } = await import('../src/trackpage.js');
const { along, createAlerts } = await import('../src/alerts.js');
const { buildNetwork } = await import('../src/network.js');
const { unpack } = await import('../src/walks.js');
const read = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url)));
const huts = read('src/data/huts.json'), days = read('src/data/daywalks.json').map(unpack);

const M = 1 / 111320, spot = (m, off = 0) => [-41 + m * M, 175 + off * M];
/** A small network without the baked lines. pieces: [a, b, name, points, kind]. */
function made(pieces) {
  const net = buildNetwork({ places: {}, edges: pieces.map(([a, b, name, , kind = 'track']) => ({ a, b, name, kind, km: 1, up: 100, down: 20, line: '' })) });
  net.lines.forEach((l, i) => { l.points = pieces[i][3]; });
  return net;
}

test('pieces with one name that carry on from each other are one track', () => {
  const net = made([[1, 2, 'Ridge Track', [spot(0), spot(1000)]], [2, 3, 'Ridge Track', [spot(1000), spot(2000)]], [2, 4, 'Side Track', [spot(1000), spot(1000, 900)]],
    [5, 6, 'Ridge Track', [spot(2300), spot(3000)]], [7, 8, 'Ridge Track', [spot(30000), spot(31000)]], [3, 9, '', [spot(2000), spot(2000, 500)]]]);
  assert.deepEqual(wholeTrack(net, 0), [0, 1, 3], 'a gap along a road is bridged, and a far track of the same name is not');
  assert.deepEqual(wholeTrack(net, 4), [4]);
  assert.deepEqual(wholeTrack(net, 5), [5], 'one with no name is only itself');
});
test('climb and hours add up the way walked, whichever way each piece was drawn', () => {
  const net = made([[1, 2, 'A', [spot(0), spot(1000)]], [3, 2, 'A', [spot(2000), spot(1000)]]]), w = throughWay(net, [0, 1]);
  assert.equal(w.km, 2);
  assert.equal(w.up, 120);
  assert.equal(w.down, 120);
  assert.deepEqual([w.from, w.to], [spot(0), spot(2000)]);
  assert.ok(Math.abs(w.there - w.back) < 1e-9);
});
test('each way along is told by where it heads', () => {
  assert.deepEqual(heading(spot(0), spot(1000)), ['north', 'south']);
  assert.deepEqual(heading(spot(0), spot(0, -1000)), ['west', 'east']);
  assert.equal(heading(spot(0), spot(20)), null);
});
test('a track that branches, loops or is closed has no one time', () => {
  assert.equal(throughWay(made([[1, 2, 'A', [spot(0), spot(1)]], [2, 3, 'A', [spot(1), spot(2)]], [2, 4, 'A', [spot(1), spot(3)]]]), [0, 1, 2]), null);
  assert.equal(throughWay(made([[1, 1, 'A', [spot(0), spot(1)]]]), [0]), null);
  assert.equal(throughWay(made([[1, 2, 'A', [spot(0), spot(1)], 'closed']]), [0]), null);
});
test('a walk goes along a track, and one that only crosses it does not', () => {
  const track = [[spot(0), spot(3000)]];
  assert.ok(goesAlong(track, [[spot(500, 30), spot(1500, 30)]]));
  assert.ok(!goesAlong(track, [[spot(1000, -2000), spot(1000, 2000)]]));
  assert.ok(goesAlong([[spot(1000), spot(1200)]], [[spot(0), spot(3000)]]), 'a short piece of a long walk');
});
test('an alert on a long DOC track shows on a short piece of it, and not on a track it crosses', () => {
  const doc = [[spot(0), spot(9000)]];
  assert.ok(along([[spot(1000), spot(1200)]], doc));
  assert.ok(!along([[spot(1000, -3000), spot(1000, 3000)]], doc));
});
test('a real track finds its DOC walk and trips', () => {
  const net = buildNetwork(read('public/range/south-fiordland.json')), i = net.lines.findIndex((l) => l.name === 'Dusky Track');
  const lines = wholeTrack(net, i).map((k) => net.lines[k].points);
  const { named } = longTrips('Dusky Track', lines, huts, [], days);
  assert.deepEqual(named.map((w) => w.name), ['Dusky Track']);
  assert.equal(longTrips('Dusky Track', [[spot(0), spot(1000)]], huts, [], days).named.length, 0, 'not a track of that name somewhere else');
  const tararua = buildNetwork(read('public/range/tararua.json'));
  assert.ok(tararua.lines.some((l) => days.some((w) => Math.abs(w.lat + 40.9) < 0.3 && Math.abs(w.lon - 175.4) < 0.4 && goesAlong([l.points], w.lines))));
});
test('a track\'s page has the alerts of the DOC track along it, and never an all clear without them', () => {
  const alerts = createAlerts({ esc: (s) => s, plural: (n, s) => `${n} ${s}`, huts: [], redraw() {} }), mine = [[spot(1000), spot(2000)]];
  assert.doesNotMatch(alerts.onTrack(mine, ['A']), /None for/);
  const one = (name, title, lines) => ({ id: name, name, lines, alerts: [{ title, date: '', text: '' }] });
  alerts.take({ tracks: { at: Date.now(), list: [one('Long', 'Slip on the track', [[spot(0), spot(9000)]]), one('Across', 'Bridge out', [[spot(1500, -3000), spot(1500, 3000)]]), one('No line', 'Track closed', [])] } });
  const said = alerts.onTrack(mine, ['No line']);
  assert.match(said, /Slip on the track/); assert.match(said, /Track closed/); assert.doesNotMatch(said, /Bridge out/);
  assert.match(alerts.onTrack([[spot(50000), spot(51000)]], []), /None for the DOC tracks along here/);
});
