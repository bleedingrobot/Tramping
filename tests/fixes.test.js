import test from 'node:test';
import assert from 'node:assert/strict';
import { isClosure } from '../src/alerts.js';
import { cleanTrip, homeHtml } from '../src/home.js';
import { seed, stampEdits, state, takeIn } from '../src/store.js';
import { isIn, joinDays, thin } from '../src/tracks.js';
import { createTrail } from '../src/trail.js';

const copy = (x) => JSON.parse(JSON.stringify(x));

test('two open copies of the record keep each other\'s changes', () => {
  const ids = new Set(['a/one', 'a/two', 'a/three']);
  seed({ visits: { 'a/three': { date: '', note: '' } }, plans: [{ id: 'p1', name: 'Plan', region: 'tararua', due: '2027-01-01T18:00', days: [] }] }, ids);
  const other = copy(state), before = Date.now();
  state.visits['a/one'] = { date: '', note: 'mine' }; // here
  state.plans[0].name = 'Renamed here';
  stampEdits(before + 10);
  other.visits['a/two'] = { date: '', note: 'theirs' }; // and in the other tab
  other.sync['visit/a/two'] = ['x', before + 20];
  delete other.visits['a/three'];
  other.sync['visit/a/three'] = ['', before + 20];
  assert.equal(takeIn(other), true);
  assert.deepEqual(Object.keys(state.visits).sort(), ['a/one', 'a/two']);
  assert.equal(state.plans[0].name, 'Renamed here');
  assert.equal(takeIn(other), false);
  const open = state.plans[0], later = copy(state); // the later change to one item wins, and an open page keeps its object
  later.plans[0].name = 'Renamed there'; delete later.plans[0].due; later.sync['plan/p1'] = ['y', before + 30];
  assert.equal(takeIn(later), true);
  assert.equal(state.plans[0], open);
  assert.deepEqual([open.name, 'due' in open], ['Renamed there', false]);
});

test('Back closes one thing at a time', () => {
  const stack = [null]; let i = 0, heard;
  const past = { pushState(s) { stack.length = ++i; stack[i] = s; }, replaceState(s) { stack[i] = s; }, back() { i--; queue.push(() => heard({ state: stack[i] })); } };
  const queue = [], run = () => { while (queue.length) queue.shift()(); };
  let is = { open: null, tab: 'huts', topo: false, over: '' };
  const hut = { hut: { id: 1 } }, trail = createTrail({ now: () => ({ ...is }), show: (v) => { is = { ...v, over: '' }; }, past, win: { addEventListener: (_, f) => { heard = f; } } });
  trail.start();
  is.open = hut; trail.note(); trail.note();
  assert.equal(stack.length, 2);
  is.over = 'viewer'; trail.note();
  past.back(); run(); assert.deepEqual([is.over, is.open], ['', hut]); // the photo, then the hut
  past.back(); run(); assert.equal(is.open, null);
  assert.equal(i, 0);
  is.open = hut; trail.note(); is.open = null; trail.note(); run(); // our own button leaves nothing behind
  assert.equal(i, 0);
  is.over = 'around'; trail.note(); is.over = ''; is.open = hut; trail.note(); // a hut picked on something that covered the page takes its place
  assert.equal(i, 1);
  past.back(); run(); assert.deepEqual([i, is.open], [0, null]);
  is.open = hut; trail.note(); is.open = null; trail.note(); is.tab = 'plan'; trail.note(); run(); // pressed again before the browser had caught up
  assert.deepEqual([i, is.tab], [1, 'plan']);
});

test('one day of a joined tramp is not added twice', () => {
  const day = (t0, lat) => ({ name: 'd', points: Array.from({ length: 100 }, (_, i) => [lat + i * 0.0005, 175.4, 300, t0 + i * 60, null]) });
  const one = day(1.7e9, -40.9), two = day(1.7e9 + 80000, -40.85), three = day(1.7e9 + 40000, -40.85);
  const [whole] = joinDays([one, two]), tramp = { points: thin(whole.points) };
  assert.ok(isIn(tramp, one) && isIn(tramp, two) && isIn(tramp, whole));
  assert.ok(!isIn(tramp, three)); // another walk between the two
  assert.ok(!isIn({ points: thin(one.points) }, two));
});

test('closures told in other words count as closures', () => {
  const is = (title, text = '') => isClosure({ title, text });
  assert.ok(is('Avoid the Waima/Ure river valley due to serious flood and rockfall risk'));
  assert.ok(is('Slip on Dart track – exit via Rees track only', 'Due to a large slip, Dart Track is closed indefinitely'));
  assert.ok(!is('No toilet at Aspiring Hut', 'The toilets are closed'));
  assert.ok(!is('Shine Falls Track open with changes', 'The track that connects remains closed. That track is closed.'));
  assert.ok(!is('Active slip on Ohau Gorge Track', 'Take care'));
});

test('someone at home never sees a day past the end of the plan', () => {
  const trip = cleanTrip({ name: 'T', start: '2027-01-01', due: '2027-01-05T12:00', alarm: '2027-01-05T20:00', days: [{ way: 'a' }, { way: 'b' }, { way: 'c' }], lines: [], stops: [] });
  const says = (now) => /<b>(.*?)<\/b>/.exec(homeHtml(trip, { now }))[1];
  assert.deepEqual(['2027-01-03T09:00', '2027-01-04T09:00', '2027-01-05T09:00'].map(says), ['Day 3 of 3', 'On the way out', 'Due out today']);
});
