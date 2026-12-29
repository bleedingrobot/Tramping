import test from 'node:test';
import assert from 'node:assert/strict';
import { addStop, addDay, isBlank } from '../src/picker.js';

const blank = () => ({ days: [{ legs: [{ from: '', to: '', hours: '' }] }] });
const way = (p) => p.days.map((d) => d.legs.map((l) => `${l.from}>${l.to}`).join(' '));

test('taps go into a plan in order, a day at a time, and out at a road end', () => {
  const p = blank();
  assert.ok(isBlank(p));
  addStop(p, 'Kaitoke', true); addStop(p, 'Alpha Hut');
  assert.ok(addDay(p));
  addStop(p, 'Elder Biv'); addStop(p, 'Renata Hut'); addStop(p, 'Kaitoke', true);
  assert.deepEqual(way(p), ['Kaitoke>Alpha Hut', 'Alpha Hut>Elder Biv Elder Biv>Renata Hut Renata Hut>Kaitoke']);
});
test('a hut tapped first leaves the start for a road end', () => {
  const p = blank();
  addStop(p, 'Alpha Hut'); addStop(p, 'Renata Hut'); addStop(p, 'Kaitoke', true);
  assert.deepEqual(way(p), ['Kaitoke>Alpha Hut Alpha Hut>Renata Hut']);
  addStop(p, 'Kaitoke', true);
  assert.deepEqual(way(p), ['Kaitoke>Alpha Hut Alpha Hut>Renata Hut Renata Hut>Kaitoke']);
});
test('a stop left empty is filled first, and the next leg starts from it', () => {
  const p = { days: [{ legs: [{ from: 'A', to: '', hours: '' }, { from: '', to: 'C', hours: '' }] }] };
  assert.equal(addStop(p, 'B').length, 2);
  assert.deepEqual(way(p), ['A>B B>C']);
});
test('the same place twice running goes in once, and a day needs somewhere to end', () => {
  const p = blank();
  assert.equal(addDay(p), false);
  addStop(p, 'Kaitoke', true);
  assert.equal(addStop(p, 'Kaitoke', true).length, 0);
  assert.equal(addDay(p), false);
  addStop(p, 'Alpha Hut');
  assert.equal(addStop(p, 'Alpha Hut').length, 0);
  assert.ok(addDay(p));
  assert.equal(addStop(p, 'Alpha Hut').length, 0);
});
test('a plan whose legs were all removed can be started again', () => {
  const p = { days: [{ legs: [] }] };
  addStop(p, 'Kaitoke', true); addStop(p, 'Alpha Hut');
  assert.deepEqual(way(p), ['Kaitoke>Alpha Hut']);
});
