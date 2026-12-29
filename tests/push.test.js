import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createPushHandler, from64, lock, makeKeys, signature, to64 } from '../supabase/functions/push/handler.js';
import { createNotify } from '../src/notify.js';

const EC = { name: 'ECDH', namedCurve: 'P-256' };
// The worked example in RFC 8291, section 5 and appendix A.
const RFC = {
  sub: { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
  d: 'yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', pub: 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8', salt: 'DGv6ra1nlYgDCS1FRnbzlw',
  body: 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
};
test('a message is locked just as the standard says', async () => {
  const raw = from64(RFC.pub), jwk = { kty: 'EC', crv: 'P-256', d: RFC.d, x: to64(raw.slice(1, 33)), y: to64(raw.slice(33)) };
  const pair = { privateKey: await crypto.subtle.importKey('jwk', jwk, EC, true, ['deriveBits']), publicKey: await crypto.subtle.importKey('raw', raw, EC, true, []) };
  assert.equal(to64(await lock('When I grow up, I want to be a watermelon', RFC.sub, from64(RFC.salt), pair)), RFC.body);
});
test('what is sent is signed for the service that carries it', async () => {
  const keys = await makeKeys(), [, t, k] = /^vapid t=(.+), k=(.+)$/.exec(await signature('https://fcm.googleapis.com/fcm/send/abc', keys, 1e12));
  const [head, claims, sig] = t.split('.'), key = await crypto.subtle.importKey('raw', from64(k), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  assert.ok(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, from64(sig), new TextEncoder().encode(`${head}.${claims}`)));
  assert.deepEqual(JSON.parse(new TextDecoder().decode(from64(claims))), { aud: 'https://fcm.googleapis.com', exp: 1e9 + 43200, sub: 'https://tramping.vercel.app' });
});

const ask = (key = 'k') => new Request('https://x/push', { method: 'POST', headers: { 'x-push-key': key }, body: JSON.stringify({ offer: 'o1' }) });
test('every browser is told, and one that is gone is forgotten', async () => {
  let keys = null;
  const sent = [], gone = [], sub = (n) => ({ ...RFC.sub, endpoint: `https://fcm.googleapis.com/${n}` });
  const handler = createPushHandler({
    work: async (key) => (key === 'k' ? { keys, offer: { sender: 'Sam', plan: 'Powell', days: 2, tag: 't' }, subs: [sub('a'), sub('old'), sub('down')] } : null),
    make: async (_, pub, priv) => { keys = { public: pub, private: priv }; }, gone: async (_, list) => gone.push(...list),
    fetch: async (to, init) => { if (to.endsWith('down')) throw new Error('no'); sent.push([to, init]); return new Response(null, { status: to.endsWith('old') ? 410 : 201 }); },
  });
  assert.equal((await handler(ask('wrong'))).status, 401);
  assert.equal(keys, null);
  assert.deepEqual(await (await handler(ask())).json(), { sent: 1, gone: 1 });
  assert.deepEqual(gone, ['https://fcm.googleapis.com/old']);
  assert.equal(sent[0][1].headers['Content-Encoding'], 'aes128gcm');
});
test('no browser can reach the tables or the functions meant for the server', () => {
  const sql = readFileSync(new URL('../supabase/migrations/20261229090000_push.sql', import.meta.url), 'utf8');
  assert.match(sql, /revoke all on public\.push_subs, public\.push_keys from public, anon, authenticated/);
  assert.doesNotMatch(sql, /create policy|to anon/);
  const revoked = sql.match(/revoke execute on function([\s\S]*?);/)[1], open = sql.match(/grant execute on function([\s\S]*?) to authenticated;/)[1];
  for (const [, name] of sql.matchAll(/create function public\.(\w+)/g)) assert.ok(revoked.includes(`public.${name}(`), name);
  assert.doesNotMatch(open, /push_(work|make|gone|call|offer)/);
});

/** A browser with notifications, and someone signed in. */
function setUp({ permission = 'default', reply = 'granted', kept = '' } = {}) {
  const calls = [], toasts = [], memory = new Map(kept ? [['notify:plans', kept]] : []), account = { email: 'me@example.com' };
  let sub = null;
  const made = { toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'p', auth: 'a' } }), endpoint: 'https://fcm.googleapis.com/x', unsubscribe: async () => { sub = null; } };
  const win = { PushManager: class {}, Notification: { permission, requestPermission: async () => (win.Notification.permission = reply) } };
  const notify = createNotify({
    asMe: async () => ({ client: { rpc: async (name, args) => { calls.push([name, args]); return { data: name === 'push_public' ? RFC.pub : null }; } } }), account, toast: (...t) => toasts.push(t), redraw() {}, win,
    worker: async () => ({ pushManager: { getSubscription: async () => sub, subscribe: async () => (sub = made) } }), store: { getItem: (k) => memory.get(k) ?? null, setItem: (k, v) => memory.set(k, v), removeItem: (k) => memory.delete(k) },
  });
  return { notify, calls, toasts, account, sub: () => sub, names: () => calls.map(([n]) => n) };
}
test('notifications are off until asked for, and turn off again', async () => {
  const s = setUp();
  await s.notify.check();
  assert.deepEqual(s.names(), []);
  assert.match(s.notify.view(), /aria-checked="false"/);
  await s.notify.turn(true);
  assert.equal(s.notify.isOn(), true);
  assert.deepEqual(s.calls.at(-1), ['save_push', { address: 'https://fcm.googleapis.com/x', p256dh: 'p', auth: 'a' }]);
  assert.equal(s.notify.offer(), '');
  await s.notify.leave();
  assert.equal(s.notify.isOn(), false);
  assert.equal(s.sub(), null);
  assert.equal(s.names().at(-1), 'drop_push');
});
test('a refusal says what to do, and another person on the device is not told about the first one\'s plans', async () => {
  const no = setUp({ reply: 'denied' });
  await no.notify.turn(true);
  assert.equal(no.notify.isOn(), false);
  assert.match(no.toasts[0][1], /blocked/);
  const s = setUp();
  await s.notify.turn(true);
  s.account.email = 'kim@example.com';
  assert.equal(s.notify.isOn(), false);
  await s.notify.check();
  assert.equal(s.sub(), null);
});
