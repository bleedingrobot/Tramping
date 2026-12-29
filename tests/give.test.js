import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { copyId, createGive, planCopy } from '../src/give.js';

const plan = {
  id: 'p1', name: 'Powell', region: 'tararua', start: '2027-01-02', notes: 'Door code 1234', party: 'Me', contact: '021 000 000', car: 'ABC123', due: '2027-01-02T18:00', alarm: '2027-01-02T21:00', overdue: 'x', tell: ['abc123x'], gear: [{ name: 'Rope' }],
  days: [{ legs: [{ from: 'Holdsworth Lodge', to: 'Powell Hut', hours: 3, via: [[1, 2, 3, 4]] }] }],
};
const OFFER = '0f5c1c9e-1111-4222-8333-444455556666';
/** Someone signed in, with a stand-in for the site's functions. */
function setUp(answers = {}, record = [], more = {}) {
  const calls = [], toasts = [], account = { email: 'me@example.com' };
  const client = { rpc: async (name, args) => { calls.push([name, args]); return answers[name] instanceof Error ? { error: answers[name] } : { data: answers[name] ?? [] }; } };
  const saved = [];
  const give = createGive({ asMe: async () => ({ client }), account, people: () => ({}), saveEmail: (e) => saved.push(e), toast: (...t) => toasts.push(t), redraw() {}, known: (id) => record.some((p) => p.id === id), area: (id) => (id === 'tararua' ? 'Tararua' : ''), add: (p) => record.push(p), plural: (n, w) => `${n} ${w}`, when: (d) => d, ...more });
  return { give, calls, toasts, account, record, saved, named: (n) => calls.filter(([x]) => x === n).map(([, a]) => a) };
}
const offered = { plans_for_me: [{ id: OFFER, sender: 'Sam <b>', data: { ...plan, name: '<i>Trip' }, sent: 1 }] };

test('a copy holds the way and nothing about people, rescue or gear', () => {
  assert.deepEqual(Object.keys(planCopy(plan)), ['name', 'region', 'start', 'notes', 'days']);
  assert.equal(planCopy(plan).notes, '');
  assert.equal(planCopy(plan, true).notes, 'Door code 1234');
  assert.deepEqual(planCopy(plan).days, plan.days);
  assert.deepEqual(planCopy({ days: [{ legs: [{ hours: 'x', from: 3, via: ['no'] }] }], start: '2027-99-99' }), { name: '', region: '', start: '', notes: '', days: [{ legs: [{ from: '', to: '', hours: '', via: [] }] }] });
});
test('a plan goes to the people ticked and the address typed', async () => {
  const s = setUp({ plan_people: [{ id: 'u2', name: 'Sam' }] });
  await s.give.refresh();
  assert.match(s.give.view(plan), /data-givepick="u2"[\s\S]*Sam/);
  s.give.tick({ dataset: { givepick: 'u2' }, checked: true });
  s.give.input({ id: 'give-email', value: ' Kim@Example.com' });
  await s.give.send(plan);
  assert.deepEqual(s.named('send_plan'), [{ people: ['u2'], emails: ['kim@example.com'], plan_id: 'p1', plan: planCopy(plan) }]);
  assert.deepEqual(s.saved, ['kim@example.com']);
});
test('nothing is sent to nobody, a bad address or yourself, and a failure says so', async () => {
  const s = setUp({ send_plan: new Error('too-many') });
  await s.give.send(plan);
  for (const value of ['kim', 'ME@example.com']) { s.give.view(plan); s.give.input({ id: 'give-email', value }); await s.give.send(plan); }
  assert.equal(s.named('send_plan').length, 0);
  s.give.input({ id: 'give-email', value: 'kim@example.com' });
  await s.give.send(plan);
  assert.equal(s.toasts.at(-1)[0], 'The plan was not sent');
  assert.deepEqual(s.saved, []);
});
test('ticks do not carry over to another plan', async () => {
  const s = setUp({ plan_people: [{ id: 'u2', name: 'Sam' }] });
  await s.give.refresh();
  s.give.view(plan);
  s.give.tick({ dataset: { givepick: 'u2' }, checked: true });
  await s.give.send({ ...plan, id: 'p2' });
  assert.equal(s.named('send_plan').length, 0);
});
test('a plan that arrives is shown safely, and added once', async () => {
  const s = setUp(offered);
  await s.give.refresh();
  assert.match(s.give.inbox(), /Sam &#60;b&#62; has sent you a plan[\s\S]*&#60;i&#62;Trip/);
  assert.equal(s.give.press({ giveadd: OFFER }), true);
  assert.equal(s.record[0].id, copyId(OFFER));
  assert.ok(s.record[0].id.length <= 40);
  assert.ok(!('contact' in s.record[0]) && !('tell' in s.record[0]));
  assert.equal(s.give.inbox(), '');
  await s.give.refresh(true); // the site has not heard yet, so it offers it again
  assert.equal(s.give.inbox(), '');
  assert.equal(s.record.length, 1);
  assert.deepEqual(s.named('answer_plan').at(-1), { offer: OFFER, added: true });
});
/** A stand-in for the pop-up's dialog. */
const dialog = () => ({ open: false, innerHTML: '', showModal() { this.open = true; }, close() { this.open = false; }, querySelector: () => ({ focus() {} }) });
test('a plan that arrives comes up once, and leads to the plan', async () => {
  const box = dialog(), looked = [], s = setUp(offered, [], { box, look: (...x) => looked.push(x) });
  await s.give.refresh();
  assert.equal(box.open, true);
  assert.match(box.innerHTML, /Sam &#60;b&#62; has sent you a plan[\s\S]*&#60;i&#62;Trip/);
  s.give.press({ givelook: OFFER });
  assert.equal(box.open, false);
  assert.equal(looked[0][0].id, copyId(OFFER));
  assert.equal(looked[0][1], OFFER);
  assert.equal(s.record.length, 0); // looking at it does not add it
  await s.give.refresh(true);
  assert.equal(box.open, false);
  assert.match(s.give.inbox(), /data-giveadd/);
});
test('the pop-up waits its turn, and a pressed notification goes straight to the plan', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let busy = true;
  const box = dialog(), looked = [], s = setUp(offered, [], { box, busy: () => busy || box.open, look: (...x) => looked.push(x) });
  await s.give.refresh();
  assert.equal(box.open, false);
  busy = false;
  t.mock.timers.tick(2000);
  assert.equal(box.open, true);
  await s.give.want(OFFER);
  assert.equal(box.open, false);
  assert.equal(looked.length, 1);
  let left = 0;
  const gone = setUp({}, [], { left: () => left++ });
  await gone.give.want(OFFER);
  assert.equal(left, 1);
  assert.equal(gone.toasts[0][0], 'That plan is not waiting any more');
});
test('a plan for an area this site does not have is left alone, and signing out hides everything', async () => {
  const odd = setUp({ plans_for_me: [{ id: OFFER, sender: 'Sam', data: { ...plan, region: 'mars' } }] });
  await odd.give.refresh();
  assert.equal(odd.give.inbox(), '');
  const s = setUp(offered);
  await s.give.refresh();
  s.account.email = '';
  assert.equal(s.give.inbox(), '');
  assert.match(s.give.view(plan), /Sign in with Google/);
});
test('no browser can reach the table, and signed-out visitors can call none of its functions', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261229030000_plan_offers.sql', import.meta.url), 'utf8');
  assert.match(sql, /enable row level security/);
  assert.match(sql, /revoke all on public\.plan_offers from public, anon, authenticated/);
  assert.doesNotMatch(sql, /create policy|to anon|grant (select|insert|update|delete|all)/);
  const revoked = sql.match(/revoke execute on function([\s\S]*?);/)[1];
  for (const [, name] of sql.matchAll(/create function public\.(\w+)/g)) assert.ok(revoked.includes(`public.${name}(`), name);
  assert.doesNotMatch(sql.match(/grant execute on function([\s\S]*?);/)[1], /google_person/);
});
