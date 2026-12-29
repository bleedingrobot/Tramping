// Sends a notification to someone's phone or computer when they are sent a plan. Only the database calls it, with a key
// made for this. What is sent is locked so that only their browser can read it, not Google, Apple or Mozilla, who carry it
// (RFC 8291 and RFC 8188), and signed so that nobody else can send any (RFC 8292). Kept apart from index.ts so the tests can run it.
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const SITE = 'https://tramping.vercel.app', WEEK = 604800;
const EC = { name: 'ECDH', namedCurve: 'P-256' }, SIGN = { name: 'ECDSA', namedCurve: 'P-256' };
const utf8 = (s) => new TextEncoder().encode(s);
export const to64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const from64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const join = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let at = 0; for (const p of parts) { out.set(p, at); at += p.length; } return out; };

export async function makeKeys() {
  const pair = await crypto.subtle.generateKey(SIGN, true, ['sign', 'verify']);
  return { public: to64(await crypto.subtle.exportKey('raw', pair.publicKey)), private: await crypto.subtle.exportKey('jwk', pair.privateKey) };
}
async function derive(secret, salt, info, bytes) {
  const key = await crypto.subtle.importKey('raw', secret, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, bytes * 8));
}
/** Locks a message for one browser. salt and pair are only given by the tests. */
export async function lock(text, sub, salt = crypto.getRandomValues(new Uint8Array(16)), pair = null) {
  pair ??= await crypto.subtle.generateKey(EC, true, ['deriveBits']);
  const theirs = from64(sub.p256dh), ours = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', theirs, EC, false, []) }, pair.privateKey, 256));
  const secret = await derive(shared, from64(sub.auth), join(utf8('WebPush: info\0'), theirs, ours), 32);
  const key = await crypto.subtle.importKey('raw', await derive(secret, salt, utf8('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['encrypt']);
  const iv = await derive(secret, salt, utf8('Content-Encoding: nonce\0'), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, join(utf8(text), Uint8Array.of(2)))); // 2 marks the last part
  return join(salt, Uint8Array.of(0, 0, 16, 0, ours.length), ours, body);
}
export async function signature(endpoint, keys, now) {
  const part = (x) => to64(utf8(JSON.stringify(x)));
  const words = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 43200, sub: SITE })}`;
  const key = await crypto.subtle.importKey('jwk', keys.private, SIGN, false, ['sign']);
  return `vapid t=${words}.${to64(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8(words)))}, k=${keys.public}`;
}

/** work(key, offer) gives { keys, offer, subs }, or null for a wrong key; make(key, public, private) keeps new keys; gone(key, addresses) forgets browsers. */
export function createPushHandler({ fetch, work, make, gone, now = Date.now }) {
  return async (req) => {
    if (req.method !== 'POST') return answer({ error: 'method' }, 405);
    try {
      const key = req.headers.get('x-push-key') ?? '', id = (await req.json().catch(() => null))?.offer ?? null;
      let job = key && await work(key, id);
      if (!job) return answer({ error: 'key' }, 401);
      if (!job.keys) { const k = await makeKeys(); await make(key, k.public, k.private); job = await work(key, id); }
      if (!job.offer) return answer({ sent: 0 });
      const { sender, plan, days, tag } = job.offer, over = [];
      const text = JSON.stringify({ title: `${sender} has sent you a plan`, body: `${plan || 'Untitled plan'}, ${days === 1 ? '1 day' : `${days} days`}`, tag, offer: id });
      let sent = 0;
      await Promise.all(job.subs.map(async (sub) => {
        try {
          const res = await fetch(sub.endpoint, {
            method: 'POST', body: await lock(text, sub), redirect: 'manual', signal: AbortSignal.timeout(10000),
            headers: { Authorization: await signature(sub.endpoint, job.keys, now()), 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: String(WEEK) },
          });
          if (res.ok) sent++; else if (res.status === 404 || res.status === 410) over.push(sub.endpoint); else console.error('Push refused:', res.status, new URL(sub.endpoint).host);
        } catch (e) { console.error('Push failed:', e?.message); }
      }));
      if (over.length) await gone(key, over);
      return answer({ sent, gone: over.length });
    } catch (e) {
      console.error('push failed:', e?.message);
      return answer({ error: 'server' }, 500);
    }
  };
}
