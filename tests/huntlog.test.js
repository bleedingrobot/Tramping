import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyItem, backup, itemsOf, restore, state } from '../src/store.js';
import { fillPlaces, trackNotes } from '../src/ownends.js';
import { pinsAlong } from '../src/pins.js';
import { bagWords, cleanBag, createHuntLog, readSpot, totals, writeSpot } from '../src/huntlog.js';

const spot = { id: 'abcdef1', kind: 'huntspot', lat: -40.8, lon: 175.5, note: 'Big slip\nBest in a westerly', seen: '' };
const hunt = { id: 'abcdef2', kind: 'hunt', lat: -40.8, lon: 175.5, note: 'Cold', seen: '2026-12-30', hunt: [{ a: 'red', seen: 3, got: 1 }] };

test('hunts and private spots are not track notes, so plans and trip sheets never see them', () => {
  assert.deepEqual(trackNotes([spot, hunt, { ...spot, kind: 'slip' }]).map((p) => p.kind), ['slip']);
  const legs = [{ day: 0, leg: {}, from: spot, to: spot, way: null }];
  assert.equal(pinsAlong(trackNotes([spot, hunt]), legs).length, 0);
  const places = [];
  fillPlaces(places, [spot, hunt]);
  assert.equal(places.length, 0);
});

test('both come through syncing and a backup whole', () => {
  state.sync = {};
  for (const p of [spot, hunt]) assert.ok(applyItem({ kind: 'pin', id: p.id, data: p, edited: 5, deleted: false }, new Set()));
  assert.deepEqual(itemsOf(state)['pin/abcdef2'], hunt);
  assert.deepEqual(itemsOf(state)['pin/abcdef1'], spot);
  const file = backup();
  state.pins.length = 0;
  assert.equal(restore(file, new Set()).pins, 2);
  assert.deepEqual(state.pins, [spot, hunt]);
});

test('what was met is tidied, and nothing is got that was not seen', () => {
  assert.deepEqual(cleanBag([{ a: 'pig', seen: 0, got: 2 }, { a: 'pig', seen: 9 }, { a: 'constructor' }, null, { a: 'goat', seen: -4 }]), [{ a: 'pig', seen: 2, got: 2 }, { a: 'goat', seen: 0, got: 0 }]);
  assert.deepEqual(cleanBag('x'), []);
  assert.equal(bagWords(hunt.hunt), 'Red deer: 3 seen, 1 got');
  assert.deepEqual(totals([hunt, { hunt: [] }]), { hunts: 2, seen: 3, got: 1 });
  assert.deepEqual(readSpot(writeSpot(' A  b ', 'one\ntwo')), { name: 'A b', notes: 'one\ntwo' });
});

test('the pages say who can see them, and the numbers keep in step', () => {
  const p = structuredClone(hunt), log = createHuntLog({ esc: (s) => String(s).replace(/</g, '&lt;'), plural: (n, w) => `${n} ${w}`, when: String, where: () => 'Near a hut', sign: () => '', pins: () => [spot, p], photos: () => '', today: () => '2026-12-31', look: { huntpins: true } });
  assert.match(log.view(), /Only you can see these/);
  assert.match(log.view(), /Big slip/);
  assert.match(log.page(spot), /Your hunts within 1 km/);
  assert.ok(log.change(p, { tally: 'red|seen|-1' }) && log.change(p, { tally: 'red|seen|-1' }) && log.change(p, { tally: 'red|seen|-1' }));
  assert.deepEqual(p.hunt, [{ a: 'red', seen: 0, got: 0 }]);
  log.change(p, { tally: 'red|got|1' });
  assert.deepEqual(p.hunt, [{ a: 'red', seen: 1, got: 1 }]);
  log.change(p, { beast: 'red' });
  assert.deepEqual(p.hunt, []);
  assert.equal(log.change(spot, { beast: 'red' }), false);
  assert.ok(!log.page({ ...spot, note: '<img' }).includes('<img'));
});
