import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanEmail, gmailLink, letter, mailLink } from '../src/tell.js';
import { moveStart } from '../src/home.js';
import * as store from '../src/store.js';

const data = { name: 'Powell & Jumbo', due: '2026-12-27T18:00', alarm: '2026-12-27T21:00' }, url = 'https://example.com/share.html#abc';

test('only a single plain address is kept', () => {
  assert.equal(cleanEmail(' mum@example.com '), 'mum@example.com');
  for (const bad of ['', 'mum', 'mum@example', 'a@example.com,b@example.com', 'a@example.com?bcc=b@example.com', 'a b@example.com', 'a@example.com\nBcc: b@example.com', null]) assert.equal(cleanEmail(bad), '');
});
test('the email carries the people, the link and the time to call 111', () => {
  const words = letter(data, url), to = ['mum@example.com', 'a+b@example.com'];
  assert.match(words.body, /not heard from me by Sunday,? 27 December at 9 pm, call 111/);
  const g = new URL(gmailLink('me@example.com', to, words));
  assert.equal(g.pathname, '/mail/u/me%40example.com/');
  assert.equal(g.searchParams.get('to'), to.join(','));
  assert.equal(g.searchParams.get('body'), words.body);
  assert.match(g.searchParams.get('su'), /Powell & Jumbo/);
  const m = new URL(mailLink(to, words));
  assert.equal(m.protocol, 'mailto:');
  assert.equal(decodeURIComponent(m.pathname), to.join(','));
  assert.equal(m.searchParams.get('body').replace(/\r/g, ''), words.body);
});
test('the times to be out and to call 111 follow the first day', () => {
  const p = { start: '', days: [1, 2] };
  moveStart(p, '2026-12-26');
  assert.deepEqual([p.due, p.alarm], ['2026-12-27T18:00', '2026-12-27T21:00']);
  Object.assign(p, { due: '2026-12-27T15:00', alarm: '2026-12-28T08:00' });
  moveStart(p, '2027-01-02');
  assert.deepEqual([p.due, p.alarm], ['2027-01-03T15:00', '2027-01-04T08:00']);
  const undated = { start: '', days: [1], due: '2026-12-31T13:35', alarm: '2027-01-01T13:35' };
  moveStart(undated, '2026-12-31');
  assert.equal(undated.due, '2026-12-31T13:35', 'times set before the day are kept if they fit');
  moveStart(undated, ''); moveStart(undated, '2027-02-01');
  assert.deepEqual([undated.due, undated.alarm], ['2027-02-01T18:00', '2027-02-01T21:00']);
});
test('saved people sync, and a plan remembers who is ticked', () => {
  const s = store.state;
  s.sync = {};
  assert.equal(store.applyItem({ kind: 'person', id: 'abc123x', edited: 5, data: { email: 'mum@example.com', name: 'Mum', extra: 1 } }, new Set()), true);
  assert.deepEqual(s.people, { abc123x: { email: 'mum@example.com', name: 'Mum' } });
  assert.ok('person/abc123x' in store.itemsOf(s));
  assert.equal(store.applyItem({ kind: 'person', id: 'abc124x', edited: 5, data: { email: 'bad' } }, new Set()), false);
  store.applyItem({ kind: 'plan', id: 'q', edited: 5, data: { id: 'q', days: [], tell: ['abc123x', '"><b>'] } }, new Set());
  assert.deepEqual(s.plans.find((p) => p.id === 'q').tell, ['abc123x']);
  store.applyItem({ kind: 'person', id: 'abc123x', edited: 6, deleted: true }, new Set());
  assert.deepEqual(s.people, {});
});
