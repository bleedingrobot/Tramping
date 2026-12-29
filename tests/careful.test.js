import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork, findWay, joinCamps, joinRoutes, routeEnds } from '../src/network.js';
import { cleanRoute, facing, wholeWay } from '../src/routes.js';
import { campsOn } from '../src/camps.js';
import { timeEnds, useTimes } from '../src/guidetimes.js';
import { createCareful, headline, ownPieces, partsOff } from '../src/careful.js';
import { hutLine, hutsPassed } from '../src/analyse.js';
import { sheetText } from '../src/sheet.js';
import { cleanTrip, homeHtml } from '../src/home.js';
import given from '../src/data/guided.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };

const routes = given.map(cleanRoute).map(facing), find = (id) => routes.find((r) => r.id === id), nets = {};
function net(region) {
  if (nets[region]) return nets[region];
  const n = buildNetwork(JSON.parse(readFileSync(new URL(`../public/range/${region}.json`, import.meta.url)))), mine = routes.filter((r) => r.region === region), stops = [...campsOn(region), ...timeEnds(region)];
  joinCamps(n, [...stops, ...routeEnds(mine)]);
  joinRoutes(n, mine, [...huts.filter((h) => h.region === region), ...stops]);
  useTimes(n, region);
  return (nets[region] = n);
}
const leg = (region, from, to, day = 0, way = findWay(net(region), from, to)) => ({ day, from: { name: from }, to: { name: to }, way });
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const careful = (legs, n) => createCareful({ esc, legsOf: () => legs, netOf: () => n, find });
const plan = (days = 1) => ({ region: 'x', days: Array(days).fill({}) });

test('a plan on official tracks alone gets no warning', () => {
  const legs = [leg('tararua', 'tararua/powell-hut', 'tararua/jumbo-hut')];
  assert.ok(legs[0].way);
  assert.deepEqual(partsOff(legs, net('tararua'), find), []);
  assert.equal(careful(legs, net('tararua')).onPlan(plan()), '');
  assert.deepEqual(careful(legs, net('tararua')).words(plan()), []);
});

test('each Route Guides part is named, placed, and told with what its page says', () => {
  const [x, ...more] = partsOff([leg('tararua', 'tararua/waitewaewae-hut', 'tararua/island-forks-hut')], net('tararua'), find).filter((p) => p.kind === 'guide');
  assert.equal(more.length, 0);
  assert.equal(x.name, 'Waitewaewae Hut to Island Forks Hut');
  assert.match(x.say, /Low water only/);
  const [back] = partsOff([leg('tararua', 'tararua/island-forks-hut', 'tararua/waitewaewae-hut')], net('tararua'), find).filter((p) => p.kind === 'guide');
  assert.equal(back.name, 'Island Forks Hut to Waitewaewae Hut');
});

test('only the part of a section that no track covers is counted, and it says which end', () => {
  const parts = partsOff([leg('ruahine', 'rg-492-1/start', 'ruahine/kiritaki-hut')], net('ruahine'), find), x = parts.find((p) => p.id === 'rg-492-1');
  assert.ok(x.km > 1 && x.km < 1.4, `${x.km}`);
  assert.match(x.where, /^the first 1\.\d km, from Kumeti Road$/);
  assert.match(x.say, /Mangapuaka Stream, with no markers/);
  const [home] = partsOff([leg('ruahine', 'ruahine/kiritaki-hut', 'rg-492-1/start')], net('ruahine'), find).filter((p) => p.id === 'rg-492-1');
  assert.match(home.where, /^the last 1\.\d km, to Kumeti Road$/);
});

test('a leg along a whole section does not call its mapped tracks unofficial', () => {
  const r = find('rg-492-6'), end = (p, name) => ({ id: name, lat: p[0], lon: p[1], name }), from = end(r.points[0], 'a'), to = end(r.points.at(-1), 'b');
  const [x] = partsOff([{ day: 0, from, to, way: wholeWay([r], from, to) }], net('ruahine'), find);
  assert.ok(x.km > 2.5 && x.km < 3.2, `${x.km} of ${r.km}`);
  assert.equal(x.km, ownPieces(net('ruahine'), r.id).reduce((s, e) => s + e.km, 0));
});

test('river travel is said where the map shows it and the page has no words, and never ruled out', () => {
  const r = find('rg-191-12'), way = { parts: [{ points: r.points, guided: r.id, back: false }] };
  assert.equal(r.why, '');
  const [x] = partsOff([{ day: 0, from: { name: 'a' }, to: { name: 'b' }, way }], net('tararua'), find);
  assert.match(x.say, /About \d\.\d km of it runs in or beside a river or stream/);
  const ridge = find('rg-650-7'), [y] = partsOff([{ day: 0, from: { name: 'a' }, to: { name: 'b' }, way: { parts: [{ points: ridge.points, guided: ridge.id, back: false }] } }], net('tararua'), find);
  assert.match(y.say, /nothing on its markers, river crossings/);
});

test('every section on the site that plans can follow has something to say', () => {
  for (const region of ['tararua', 'ruahine', 'remutaka']) for (const r of routes.filter((x) => x.region === region && ownPieces(net(region), x.id).reduce((s, e) => s + e.km, 0) >= 0.1)) for (const back of [false, true]) {
    const [x] = partsOff([{ day: 0, from: { name: 'a' }, to: { name: 'b' }, way: { parts: [{ points: r.points, guided: r.id, back }] } }], net(region), find);
    assert.ok(x.say.length > 20 && x.where && !/undefined|NaN|\.\./.test(x.name + x.where + x.say), `${r.id}: ${x.where}. ${x.say}`);
    if (process.env.SHOW && !back) console.log(`${r.id} ${x.name}\n   ${x.where}. ${x.say}`);
  }
});

test('other unofficial lines and legs with no track are told apart from Route Guides', () => {
  const e = (kind, name) => ({ kind, name, km: 2, points: [[-41, 175], [-41, 175.02]] }), way = { parts: [{ points: [], edge: e('track', 'A Track') }, { points: [], edge: e('osm', '') }, { points: [], edge: e('old', 'Old Way') }] };
  const legs = [{ day: 0, from: { name: 'A' }, to: { name: 'B' }, way }, { day: 1, from: { name: 'B' }, to: { name: 'C' }, way: null }, { day: 1, from: { name: 'C' }, to: null, way: null }], parts = partsOff(legs, { beside: new Map() }, find);
  assert.deepEqual(parts.map((p) => p.kind), ['osm', 'old', 'none']);
  assert.equal(headline(parts).join(' '), '4.0 km of this plan is on other unofficial routes. One stretch has no known track.');
});

test('a part walked twice is told once, and names are escaped', () => {
  const legs = [leg('ruahine', 'rg-492-1/start', 'ruahine/kiritaki-hut'), leg('ruahine', 'ruahine/kiritaki-hut', 'rg-492-1/start', 1)], c = careful(legs, net('ruahine'));
  legs[0].from.name = '<b>Kumeti';
  const html = c.onPlan(plan(2));
  assert.equal(html.match(/Mangapuaka Stream, with no markers/g).length, 1);
  assert.match(html, /Same as on day 1/);
  assert.ok(html.includes('&lt;b>Kumeti') && !html.includes('<b>Kumeti'));
  assert.ok(html.includes('data-groute="rg-492-1"') && !c.onPlan(plan(2), false).includes('data-groute'));
});

test('nothing is taken as clear before the tracks are here', () => {
  const legs = [{ day: 0, from: { name: 'A' }, to: { name: 'B' }, way: null }];
  assert.match(careful(legs, undefined).onPlan(plan()), /not on this device yet/);
  assert.equal(careful([{ day: 0, from: null, to: null, leg: { from: '', to: '' }, way: null }], undefined).onPlan(plan()), '');
});

test('the warning goes with the trip sheet and a shared link', () => {
  const checks = careful([leg('ruahine', 'rg-492-1/start', 'ruahine/kiritaki-hut')], net('ruahine')).words(plan());
  assert.match(sheetText({ name: 'T', dates: '', days: [], plan: {}, checks }), /Check these parts very carefully:\n[\s\S]*Mangapuaka Stream/);
  const trip = { start: '2027-01-02', due: '2027-01-02T18:00', alarm: '2027-01-02T21:00', days: [{ way: 'a' }], checks: [...checks, '<img src=x>', 7] }, clean = cleanTrip(trip);
  assert.equal(clean.checks.length, checks.length + 1);
  const html = homeHtml(clean);
  assert.ok(html.includes('not official tracks') && html.includes('Mangapuaka') && !html.includes('<img src=x>'));
  assert.ok(!homeHtml(cleanTrip({ ...trip, checks: undefined })).includes('hp-checks'));
});

test('a plan names each hut it stops at or goes past, once, in walking order', () => {
  const here = huts.filter((h) => h.region === 'tararua'), at = (id) => here.find((h) => h.id === `tararua/${id}`);
  const go = (a, b) => ({ day: 0, from: at(a), to: at(b), way: findWay(net('tararua'), `tararua/${a}`, `tararua/${b}`) });
  const out = go('powell-hut', 'jumbo-hut'), back = go('jumbo-hut', 'powell-hut');
  assert.deepEqual(hutsPassed([out, back], here).map((h) => h.id), ['tararua/powell-hut', 'tararua/jumbo-hut']);
  assert.deepEqual(hutsPassed([go('field-hut', 'powell-hut')], here).map((h) => h.name), ['Field Hut', 'Penn Creek Hut', 'Maungahuka Hut', 'Mid Waiohine Hut', 'Powell Hut']);
  // with no track, or the tracks not here yet, only the huts at the ends
  assert.deepEqual(hutsPassed([{ ...go('field-hut', 'powell-hut'), way: null }], here).map((h) => h.name), ['Field Hut', 'Powell Hut']);
  assert.equal(hutLine([at('powell-hut')]), 'Powell Hut');
  assert.equal(hutLine([at('powell-hut'), at('jumbo-hut')]), 'Powell, Jumbo');
  assert.deepEqual(hutsPassed([{ from: { name: 'A road' }, to: null, way: null }], here), []);
});
