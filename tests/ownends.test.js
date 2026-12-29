import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildNetwork, findWay, joinCamps, roadPlaces } from '../src/network.js';
import { createRoadends } from '../src/roadends.js';
import { fillPlaces, freeName, readNote, trackNotes, writeNote } from '../src/ownends.js';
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
  assert.deepEqual(trackNotes([pin(), pin({ kind: 'slip' })]).map((p) => p.kind), ['slip']);
  state.sync = {};
  assert.ok(applyItem({ kind: 'pin', id: 'abcdef1', data: pin(), edited: 5 }, new Set()));
  assert.deepEqual(itemsOf(state)['pin/abcdef1'], pin());
});
