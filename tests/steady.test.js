import test from 'node:test';
import assert from 'node:assert/strict';
import { steady, fresh, rank, REST, ROOM } from '../src/steady.js';

test('a name that only just fits does not blink', () => {
  const s = fresh();
  let changes = 0, was = false;
  for (let f = 0; f < 120; f++) {
    const spare = f % 2 ? 1 : -1; // in and out of the way by a pixel at every frame
    const on = steady(s, (room) => spare >= room, f * 16);
    if (on !== was) changes++;
    was = on;
  }
  assert.equal(changes, 0);
});

test('a name goes up at once, comes down at once, and then rests', () => {
  const s = fresh(), free = () => true, taken = () => false;
  assert.equal(steady(s, free, 0), true);
  assert.equal(steady(s, taken, 16), false);
  assert.equal(steady(s, free, 32), false);
  assert.equal(steady(s, free, 16 + REST), true);
});

test('a name that is up stays up with less room than it needed to go up', () => {
  const s = fresh(), spare = (n) => (room) => n >= room;
  assert.equal(steady(s, spare(ROOM - 1), 0), false);
  assert.equal(steady(s, spare(ROOM), 16), true);
  assert.equal(steady(s, spare(0), 32), true);
});

test('of two names at about the same distance, the one that is up keeps its place', () => {
  assert.ok(rank({ d: 1050, name: { on: true } }) < rank({ d: 1000, name: { on: false } }));
  assert.ok(rank({ d: 2000, name: { on: true } }) > rank({ d: 1000, name: { on: false } }));
});
