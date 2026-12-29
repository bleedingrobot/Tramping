// Links to one trip or one tramp. What a link shows is a copy, sent only when someone presses the button, so later
// changes stay private until they are sent too. Supabase keeps the copies, and each person can only reach their own.
import { low } from './low.js';
import { account, asMe } from './sync.js';
import { esc } from './look/stamps.js';
import { nzTime, tellTime } from './home.js';

const KEPT = 'shares', OUT = 'saidout', OFF = 'linksoff';
const COLUMNS = 'id,kind,about,mark,out_at,ends,changed,name:data->>name';
const recall = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const keep = (k, v) => { try { if (v) localStorage.setItem(k, JSON.stringify(v)); else localStorage.removeItem(k); } catch { /* storage blocked */ } };

/** 128 random bits in letters that are safe in an address. */
export function newLink() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** A short fingerprint of what a link shows. */
export function markOf(data) {
  const text = JSON.stringify(data);
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) { const c = text.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
export const addressOf = (row) => `${location.origin}${import.meta.env?.BASE_URL ?? '/'}share.html#${row.id}`;

export function createShare({ toast, redraw, prepare }) {
  let list = [], owner = '', asked = 0, busy = '';
  function settle() { // a link kept from someone else's sign-in is not theirs to see
    if (owner === account.email) return;
    owner = account.email; asked = 0;
    const kept = recall(KEPT);
    list = owner && kept?.owner === owner ? kept.list : [];
  }
  const store = () => keep(KEPT, owner ? { owner, list } : null);
  const live = (r) => !r.ends || r.ends > Date.now();
  const find = (kind, about) => { settle(); return list.find((r) => r.kind === kind && r.about === about && live(r)); };
  const saidOut = () => { const o = recall(OUT); return o?.owner === account.email ? o.list : {}; };
  const outAt = (row) => { const o = saidOut(); return row && row.id in o ? o[row.id] : row?.out_at ?? null; };

  async function refresh(force = false) {
    settle();
    if (!owner || (!force && Date.now() - asked < 60000)) return;
    asked = Date.now();
    try {
      const { client } = await asMe();
      await sendOut(client);
      await sendOff(client);
      const { data, error } = await client.from('shares').select(COLUMNS).order('changed', { ascending: false });
      if (error) throw error;
      const old = data.filter((r) => !live(r)).map((r) => r.id), before = JSON.stringify(list);
      if (old.length) await client.from('shares').delete().in('id', old); // run out, so nothing of it should stay online
      list = data.filter(live);
      store();
      if (JSON.stringify(list) !== before) redraw();
    } catch { asked = 0; }
  }
  /** "I'm out" may be pressed with no reception, so it waits here until it has got through. */
  async function sendOut(client) {
    for (const [id, at] of Object.entries(saidOut())) {
      const { error } = await client.from('shares').update({ out_at: at, changed: Date.now() }).eq('id', id);
      if (error) throw error;
      const now = saidOut();
      if (now[id] === at) { delete now[id]; keep(OUT, Object.keys(now).length ? { owner: account.email, list: now } : null); }
      const row = list.find((r) => r.id === id);
      if (row) row.out_at = at;
    }
    store();
  }
  async function sayOut(row, at) {
    keep(OUT, { owner: account.email, list: { ...saidOut(), [row.id]: at } });
    redraw();
    try { await sendOut((await asMe()).client); toast(at ? 'They can see you are out' : 'Changed back', at ? 'Your page now says out safe. Tell them yourself too if you can.' : ''); } catch { toast('Saved for when you have reception', 'Your page has not changed yet. It will once this device is online with the site open.'); }
    redraw();
  }
  async function send(kind, about, data, ends) {
    const { client } = await asMe(), row = { data, mark: markOf(data), ends, changed: Date.now() }, had = find(kind, about);
    let res = had ? await client.from('shares').update(row).eq('id', had.id).select(COLUMNS) : { data: [] };
    if (res.error) throw res.error;
    if (!res.data.length) { // new, or turned off or made on another device in the meantime
      await client.from('shares').delete().eq('kind', kind).eq('about', about).lt('ends', Date.now());
      const there = await client.from('shares').update(row).eq('kind', kind).eq('about', about).select(COLUMNS);
      if (there.error) throw there.error;
      res = there.data.length ? there : await client.from('shares').insert({ id: newLink(), kind, about, ...row }).select(COLUMNS);
      if (res.error) throw res.error;
    }
    list = [res.data[0], ...list.filter((r) => r.id !== res.data[0].id && !(r.kind === kind && r.about === about))];
    store();
    return res.data[0];
  }
  async function off(row) {
    const { client } = await asMe(), { error } = await client.from('shares').delete().eq('id', row.id);
    if (error) throw error;
    list = list.filter((r) => r.id !== row.id);
    store();
  }
  /** Turns off the link to a plan or tramp that has been deleted. With no reception it waits here until it can. */
  function drop(kind, about) {
    const row = find(kind, about);
    if (!row) return;
    keep(OFF, { owner, list: [...dropped(), row.id] });
    list = list.filter((r) => r.id !== row.id);
    store();
    asMe().then(({ client }) => sendOff(client)).catch(() => {});
  }
  const dropped = () => { const o = recall(OFF); return o?.owner === account.email ? o.list : []; };
  async function sendOff(client) {
    const ids = dropped();
    if (!ids.length) return;
    const { error } = await client.from('shares').delete().in('id', ids);
    if (error) throw error;
    const left = dropped().filter((id) => !ids.includes(id));
    keep(OFF, left.length ? { owner: account.email, list: left } : null);
  }
  async function hand(row, text) {
    const url = addressOf(row);
    try {
      if (navigator.share && matchMedia('(pointer:coarse)').matches) await navigator.share({ title: text, text, url });
      else { await navigator.clipboard.writeText(url); toast('Link copied', 'Paste it into a message to them.'); }
    } catch (e) { if (e.name !== 'AbortError') toast('Not copied', 'Press and hold the link to copy it.'); }
  }

  /** Makes the link, or sends the latest to it. Returns its row, or null if it could not be done, after saying why. */
  async function make(kind) {
    busy = 'Making it…'; redraw();
    try {
      const { about, data, ends, note } = await prepare(kind), fresh = !find(kind, about), row = await send(kind, about, data, ends);
      toast(fresh ? 'The link is ready' : 'The link is up to date', note ?? '');
      return row;
    } catch (e) { toast('No link was made', e.say ?? trouble(e)); return null; } finally { busy = ''; redraw(); }
  }
  /** The part of a page that makes, sends and turns off its link. data is what the link would show now. aside: the page has a bigger button of its own. */
  function box(kind, about, data, aside = false) {
    const go = aside ? 'alt' : 'go';
    const row = find(kind, about), who = kind === 'trip' ? 'the person at home' : 'the people you want to read it';
    if (!account.email) return `<div class="linkbox"><p>Sign in with Google to make a link. Until then nothing leaves this device.</p><button class="alt" data-settings="account">Go to sign in</button></div>`;
    if (!row) return `<div class="linkbox"><button class="${go}" data-linkmake="${kind}"${busy ? ' disabled' : ''}>${busy || (aside ? 'Just make the link' : 'Make the link')}</button><p><small>Anyone who has the link can open it without signing in, so send it only to ${who}. You can turn it off at any time.</small></p></div>`;
    const stale = row.mark !== markOf(data);
    return `<div class="linkbox live"><p><b>${stale ? 'The link shows an older version' : 'The link is on'}</b><br><a href="${esc(addressOf(row))}" target="_blank" rel="noopener">${esc(addressOf(row).replace(/^https?:\/\//, ''))}</a></p>
      ${stale ? `<button class="${go}" data-linkmake="${kind}"${busy ? ' disabled' : ''}>${busy || 'Send your changes to it'}</button>` : ''}
      <button class="${stale ? 'alt' : go}" data-linksend="${row.id}">${navigator.share && matchMedia('(pointer:coarse)').matches ? 'Send the link' : 'Copy the link'}</button>
      <button class="link danger" data-linkoff="${row.id}">Turn off the link</button>
      <p><small>${row.ends ? `It turns itself off on ${esc(tellTime(nzTime(row.ends)).split(' at ')[0])}.` : 'It stays on until you turn it off.'}</small></p></div>`;
  }
  function all() {
    settle();
    const rows = list.filter(live);
    return rows.map((r) => `<div class="linkbox live"><p><b>${esc(r.name || 'Untitled')}</b><br><small>${r.kind === 'trip' ? 'For someone at home' : 'Tramp story'}. Last sent ${esc(tellTime(nzTime(r.changed)))}.</small></p><button class="alt" data-linksend="${r.id}">Copy or send the link</button><button class="link danger" data-linkoff="${r.id}">Turn off the link</button></div>`).join('')
      || `<p>${account.email ? 'No links are on.' : 'Sign in to make and see your links.'}</p>`;
  }
  const trouble = (e) => (e.message === 'offline' ? 'Links need reception. Try again when you are online.' : e.message === 'signed-out' ? 'Your sign-in has to be renewed. Try again in a minute, or sign in again from Settings.' : 'Try again in a moment.');
  /** Handles a press in the panel. Returns whether it was one of these buttons. */
  function press(d) {
    if (!d.linkmake && !d.linksend && !d.linkoff) return false;
    if (d.linksend) { const r = list.find((x) => x.id === d.linksend); if (r) hand(r, r.kind === 'trip' ? `Our tramping trip: ${r.name}` : r.name); return true; }
    if (d.linkoff) {
      const r = list.find((x) => x.id === d.linkoff);
      if (r && confirm('Turn off this link? It stops working for everyone who has it. A new one will have a different address.')) off(r).then(() => { toast('Link turned off', 'What it showed has been deleted from the site.'); redraw(); }, (e) => toast('The link is still on', trouble(e)));
      return true;
    }
    make(d.linkmake);
    return true;
  }
  addEventListener('online', () => setTimeout(() => low.on || refresh(true), 3000));
  return { box, all, press, make, busy: () => !!busy, drop, refresh, find, outAt, sayOut, count: () => { settle(); return list.filter(live).length; } };
}
