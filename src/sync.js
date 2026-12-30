// Keeps this device's record and the online copy the same, one hut, plan, tramp, photo, track note or leg time at a time.
// Each item carries the time it was last changed, and the latest change wins. The record on the
// device is always the one in use, so everything works offline and catches up later.
import { state, save, catchUp, itemsOf, photoGone, stampEdits, applyItem } from './store.js';
import { photosOnline, syncPictures } from './photos.js';
import { URL, KEY } from './supabase.js';

export const account = { email: '', status: '', at: 0 }; // at: when everything last got through, in ms
const STORED = `sb-${new globalThis.URL(URL).hostname.split('.')[0]}-auth-token`, DONE = 'syncedAt';
const recall = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const NOT_YET = 'sign-in not renewed yet'; // Supabase waits a minute after a failed renewal before it tries again
/** How many changes on this device have not been sent yet. */
export const unsent = () => Object.values(state.sync ?? {}).filter((s) => s[1] > account.at).length;
// status: '' | paused | busy | renewing | ok | offline | error

let client = null, changed = () => {}, hutIds = null, timer, running = null, again = false;

function setStatus(s) { if (account.status !== s) { account.status = s; changed(false); } }

/** What to fetch and what to send, given the change times on each side. */
export function compare(local, remote) {
  const there = new Map(remote.map((r) => [`${r.kind}/${r.id}`, r.edited]));
  const fetch = remote.filter((r) => r.edited > (local[`${r.kind}/${r.id}`]?.[1] ?? -1));
  const send = Object.keys(local).filter((k) => local[k][1] > (there.get(k) ?? -1));
  return { fetch, send };
}

async function rows(query) {
  const all = [];
  for (let from = 0; ; from += 1000) { // the server answers at most 1,000 rows at a time
    const { data, error } = await query().order('kind').order('id').range(from, from + 999);
    if (error) throw error;
    all.push(...data);
    if (data.length < 1000) return all;
  }
}

async function run() {
  // After days without reception the sign-in has to be renewed first, which only works online.
  if (!(await client.auth.getSession()).data.session) throw new Error(NOT_YET);
  const began = Date.now();
  stampEdits();
  if (await catchUp()) changed(true); // the site may be open twice on this device
  const table = () => client.from('items');
  const remote = await rows(() => table().select('kind,id,edited'));
  const { fetch, send } = compare(state.sync, remote);

  // Tramps hold whole GPS tracks, so they come one at a time; the rest is small enough to take together.
  const got = [];
  if (fetch.some((r) => r.kind !== 'tramp')) got.push(...await rows(() => table().select('*').neq('kind', 'tramp')));
  for (const r of fetch.filter((x) => x.kind === 'tramp')) {
    const { data, error } = await table().select('*').eq('kind', 'tramp').eq('id', r.id).maybeSingle();
    if (error) throw error;
    if (data) got.push(data);
  }
  stampEdits(); // something may have been changed here while those were on their way
  const news = got.filter((r) => applyItem(r, hutIds)).length;
  if (news) { await save(); changed(true); }

  const here = itemsOf(state);
  const out = send.map((key) => {
    const cut = key.indexOf('/'), gone = !(key in here);
    return { kind: key.slice(0, cut), id: key.slice(cut + 1), data: gone ? null : here[key], edited: state.sync[key][1], deleted: gone };
  });
  const small = out.filter((r) => r.kind !== 'tramp'), big = out.filter((r) => r.kind === 'tramp');
  for (const batch of [...(small.length ? [small] : []), ...big.map((r) => [r])]) {
    const { error } = await table().upsert(batch, { onConflict: 'user_id,kind,id' });
    if (error) throw error;
  }
  account.at = began;
  try { localStorage.setItem(DONE, String(began)); } catch { /* storage blocked */ }
  if (await catchUp()) changed(true);
  await syncPictures(() => new Set(state.photos.map((p) => p.id)), photoGone, () => changed(false));
}

let holding = false;
/** Stops syncing by itself, in low battery mode. Changes wait on this device, and syncNow still works when someone asks for it. */
export function holdSync(on) {
  holding = on;
  if (on) clearTimeout(timer);
  if (on && running) running.then(() => holding && syncAlone()); else syncAlone();
}
function syncAlone() { if (!holding) return syncNow(); if (account.email) setStatus('paused'); }
export function syncNow() {
  clearTimeout(timer);
  if (!account.email) return Promise.resolve();
  if (running) { again = true; return running; }
  if (!navigator.onLine) { setStatus('offline'); return Promise.resolve(); }
  setStatus('busy');
  running = run().then(() => setStatus('ok'), (e) => {
    if (e.message === NOT_YET && navigator.onLine && account.email) { setStatus('renewing'); timer = setTimeout(syncAlone, 61000); return; }
    console.warn('Sync failed', e);
    setStatus(navigator.onLine ? 'error' : 'offline');
  }).finally(() => { running = null; if (again) { again = false; syncSoon(); } });
  return running;
}
export function syncSoon() {
  if (!account.email || holding) return;
  clearTimeout(timer);
  timer = setTimeout(syncNow, 2000);
}

/** Picks up a sign-in: coming back from Google, or from an earlier visit. onChange(recordChanged) is called when there is something to redraw. */
export async function startSync(ids, onChange) {
  hutIds = ids;
  changed = onChange;
  // Whoever signed in on this device stays signed in, even while the sign-in is too old to use and cannot be renewed.
  const kept = recall(STORED)?.user;
  if (kept?.email) { account.email = kept.email; account.at = recall(DONE) ?? 0; account.status = navigator.onLine ? '' : 'offline'; changed(false); }
  const failed = new URLSearchParams(location.hash.slice(1)).has('error') || new URLSearchParams(location.search).has('error');
  const { createClient } = await import('@supabase/supabase-js');
  client = createClient(URL, KEY);
  let known = false; // whether Supabase has confirmed the sign-in
  client.auth.onAuthStateChange((event, session) => {
    if (!session && event !== 'SIGNED_OUT' && recall(STORED)?.user) return;
    const email = session?.user.email ?? '';
    if (email === account.email && known) return;
    known = !!email;
    if (email !== account.email) { account.at = 0; try { localStorage.removeItem(DONE); } catch { /* storage blocked */ } }
    account.email = email;
    photosOnline(client, session?.user.id ?? '', (body) => callAs('photos', { ...body, who: session.user.id }));
    account.status = '';
    changed(false);
    if (email) setTimeout(syncAlone); // calls made inside this callback would wait on it for ever
  });
  addEventListener('online', syncAlone);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncAlone(); });
  if (!failed) return '';
  history.replaceState(history.state, '', location.pathname);
  return 'Google sign-in did not finish. Try again from Settings.';
}

/** Whether the Supabase project has Google sign-in switched on yet. Null when it cannot be asked. */
export async function googleReady() {
  try { return (await (await fetch(`${URL}/auth/v1/settings`, { headers: { apikey: KEY } })).json()).external.google === true; } catch { return null; }
}
export async function signIn() {
  if (!client || !navigator.onLine) throw new Error('Sign-in needs a connection. Try again when you are online.');
  if (await googleReady() === false) throw new Error('Google sign-in is not switched on in Supabase yet.');
  const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${location.origin}/`, queryParams: { prompt: 'select_account' } } });
  if (error) throw new Error('Google did not answer. Check your connection and try again.');
}
/** The signed-in person's connection. Throws 'offline' or 'signed-out'. */
export async function asMe() {
  if (!navigator.onLine) throw new Error('offline');
  const session = (await client?.auth.getSession())?.data.session;
  if (!session) throw new Error('signed-out');
  return { client, uid: session.user.id };
}
/** Calls one of the site's functions as the signed-in person. Throws an Error with the function's short reason. */
async function callAs(name, body) {
  if (!navigator.onLine) throw new Error('offline');
  const token = (await client?.auth.getSession())?.data.session?.access_token;
  if (!token) throw new Error('signed-out');
  const res = await fetch(`${URL}/functions/v1/${name}`, { method: 'POST', headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.error ?? 'server');
  return res;
}
export const callGarmin = (body) => callAs('garmin', body);
export const callWatch = (body) => callAs('watch', body);
export const signOut = () => client.auth.signOut({ scope: 'local' });
