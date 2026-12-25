import assert from 'node:assert/strict';
import { existsSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { TRACKS, fileOf, lastTrack } from '../src/look/music.js';

test('every track has its file, small enough to keep on a phone, and no file is left over', () => {
  for (const t of TRACKS) {
    const f = `public${fileOf(t.id)}`;
    assert.ok(existsSync(f), f);
    assert.ok(statSync(f).size < 1e6, `${f} is over 1 MB`);
  }
  assert.deepEqual(readdirSync('public/music').sort(), TRACKS.map((t) => `${t.id}.mp3`).sort());
  assert.ok(TRACKS.some((t) => t.easy) && TRACKS.some((t) => !t.easy));
});
test('the last track is offered again, no music stays chosen, and an unknown one falls back', () => {
  const had = globalThis.localStorage;
  let kept = null;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: { getItem: () => kept } });
  try {
    assert.equal(lastTrack(), TRACKS[0].id);
    kept = 'ridge'; assert.equal(lastTrack(), 'ridge');
    kept = ''; assert.equal(lastTrack(), '');
    kept = 'gone'; assert.equal(lastTrack(), TRACKS[0].id);
  } finally { Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: had }); }
});
