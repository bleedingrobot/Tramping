import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork, findWay, joinCamps, roadPlaces } from '../src/network.js';
import { createRoadends } from '../src/roadends.js';
import { fillPlaces, freeName, readNote, trackNotes, writeNote } from '../src/ownends.js';
import { camps, campsOn, createCamps } from '../src/camps.js';
import { createAlerts } from '../src/alerts.js';
import { findPlace } from '../src/analyse.js';
import { state, applyItem, itemsOf } from '../src/store.js';

const read = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const huts = read('../src/data/huts.json'), listed = read('../src/data/roadends.json');
const pin = (over) => ({ id: 'abcdef1', kind: 'roadend', lat: -40.8087, lon: 175.5455, note: 'Our gate\nPark by the shed', seen: '', ...over });

test('the name and notes go in one note and come back out', () => {
  assert.deepEqual(readNote(writeNote('  A  gate ', 'one\ntwo')), { name: 'A gate', notes: 'one\ntwo' });
  assert.equal(readNote('').name, 'My road end');
  assert.equal(freeName('Poads Road', ['poads road', 'Poads Road (mine)']), 'Poads Road (mine 2)');
});

test('a road end of your own joins the tracks, leads to huts and hides none of the others', () => {
  const net = buildNetwork(read('../public/range/tararua.json')), here = huts.filter((h) => h.region === 'tararua'), places = [...huts, ...listed];
  places.push(...roadPlaces(net, 'tararua', here, places));
  const ends = createRoadends({ places, networks: { tararua: net }, huts, access: {}, pace: () => null, alerts: () => ({ atEnd: () => '' }), esc: String, hrs: String });
  const before = ends.list('tararua').length;
  fillPlaces(places, [pin(), pin({ id: 'abcdef2', kind: 'slip' })]);
  ends.forget();
  const end = places.find((p) => p.own);
  joinCamps(net, [end]);
  assert.equal(end.name, 'Our gate');
  assert.equal(ends.list('tararua').length, before + 1);
  assert.ok(ends.forEnd(end).some((x) => x.hut.name === 'Blue Range Hut' && x.hours > 1 && x.hours < 5));
  assert.ok(findWay(net, end.id, 'tararua/blue-range-hut').hours > 1);
  fillPlaces(places, []);
  assert.ok(!places.some((p) => p.own));
});

test('it is kept with the track notes when saved and synced, but is not one', () => {
  assert.deepEqual(trackNotes([pin(), pin({ kind: 'campsite' }), pin({ kind: 'slip' })]).map((p) => p.kind), ['slip']);
  state.sync = {};
  assert.ok(applyItem({ kind: 'pin', id: 'abcdef1', data: pin(), edited: 5 }, new Set()));
  assert.deepEqual(itemsOf(state)['pin/abcdef1'], pin());
});

const camp = (over) => pin({ id: 'abcdef3', kind: 'campsite', note: 'Our flat\nWater close by', ...over });
test('a campsite of your own joins the tracks and is a stop like any other', () => {
  const places = [...huts, ...listed], before = camps.length, net = buildNetwork(read('../public/range/tararua.json'));
  fillPlaces(places, [pin(), camp()]);
  const mine = campsOn('tararua').find((c) => c.own);
  assert.deepEqual([mine.name, mine.camp, mine.region, camps.length], ['Our flat', true, 'tararua', before + 1]);
  assert.equal(findPlace('Our flat', [...places, ...campsOn('tararua')]), mine);
  assert.ok(!places.some((p) => p.camp), 'and is no road end');
  joinCamps(net, campsOn('tararua'));
  assert.ok(findWay(net, mine.id, 'tararua/blue-range-hut').hours > 1);
  fillPlaces(places, [camp({ lat: -40.83, lon: 175.62 })]);
  assert.equal(campsOn('tararua').find((c) => c.own), mine, 'the page that shows it keeps the same one');
  fillPlaces(places, []);
  assert.equal(camps.length, before);
  assert.ok(!campsOn('tararua').some((c) => c.own));
});

test('a campsite moved away from every track is no longer joined to one', () => {
  const net = buildNetwork(read('../public/range/tararua.json')), at = { id: 'tararua/own-a', lat: -40.8087, lon: 175.5455, reach: 300 };
  joinCamps(net, [at]);
  assert.ok(net.places[at.id]);
  joinCamps(net, [{ ...at, lat: -40.3, lon: 175.0 }]);
  assert.equal(net.places[at.id], undefined);
});

test('no two places a plan can stop at share a name', () => {
  const places = [...huts, ...listed], theirs = campsOn('tararua').find((c) => c.region === 'tararua').name;
  fillPlaces(places, [pin({ note: 'The flat' }), camp({ note: 'The flat' }), camp({ id: 'abcdef4', note: theirs }), camp({ id: 'abcdef5', note: '' })]);
  assert.deepEqual(camps.filter((c) => c.own).map((c) => c.name), ['The flat (mine)', `${theirs} (mine)`, 'My campsite']);
  fillPlaces(places, []);
});

test('a campsite of your own is not shown as one of DOC\'s, or told as clear of alerts', () => {
  fillPlaces([...huts, ...listed], [camp()]);
  const mine = camps.find((c) => c.own), alerts = createAlerts({ esc: String, plural: (n, w) => `${n} ${w}`, huts, camps, redraw() {} }), own = { form: () => '[form]', foot: () => '[foot]', addButton: () => '[add]', joined: () => false };
  const page = createCamps({ esc: String, plural: String, metres: String, hrs: String, huts, areaName: String, wayTo: () => null, readOn: 'x', alerts, own });
  assert.match(page.view('tararua'), /\[add\][^]*Added by you[^]*Our flat/);
  assert.match(page.campView(mine), /\[form\][^]*No mapped track comes within 300 m[^]*\[foot\]/);
  assert.doesNotMatch(page.campView(mine), /Department of Conservation|DOC/);
  const now = Date.now();
  alerts.take({ huts: { at: now, list: [] }, tracks: { at: now, list: [] }, camps: null });
  assert.ok(alerts.heard([{ from: mine, to: null }]));
  assert.ok(!alerts.heard([{ from: camps.find((c) => !c.own), to: null }]));
  fillPlaces([], []);
});
