// The direct Garmin link: finds activities that began on one of the site's maps and brings in the ones that are chosen.
// The key goes once to the garmin function in supabase/functions, which keeps it. It is never stored here.
import { distance, regionOf, sheetOf } from './geo.js';

const KEY_PAGE = 'https://connect.garmin.com/app/settings/personalApiToken';
const SAY = {
  'bad-key': 'Garmin did not accept the key. It may have run out or been copied in part. Make a new one and paste it here.',
  'garmin-busy': 'Garmin asked us to slow down. Try again in a few minutes.',
  'garmin-down': 'Garmin did not answer. Try again later.',
  'signed-out': 'Your sign-in has run out. Sign out and in again from Settings.',
  'no-file': 'Garmin has no recording for this one.',
};
const say = (e) => SAY[e.message] ?? (navigator.onLine ? 'That did not work. Try again later.' : 'This needs a connection.');
const ON_FOOT = /hik|walk|trail_run|mountaineer|ruck|trek|snow_shoe/;
const NEAR = 3000; // metres from a hut or road end

/** Garmin gives UTC times without saying so. Returns unix seconds, or null. */
export function utc(text) {
  const t = Date.parse(`${String(text ?? '').replace(' ', 'T').replace(/Z$/, '')}Z`);
  return Number.isNaN(t) ? null : t / 1000;
}
/** Tidies Garmin's list: drops repeats, tramps already here, anything that began off every map and anything not on foot away from the hut areas.
 * Newest first, with the likely tramps picked. */
export function sortOut(activities, tramps, places) {
  const seen = new Set(), out = [];
  for (const a of activities) {
    const t = utc(a.startTimeGMT);
    if (seen.has(a.activityId) || !t) continue;
    seen.add(a.activityId);
    // A later day of a joined-up tramp starts part-way through it.
    if (tramps.some((x) => x.points[0][3] && t > x.points[0][3] - 120 && t < x.points.at(-1)[3] + 120)) continue;
    const placed = a.startLatitude != null && a.startLongitude != null;
    const at = [[a.startLatitude, a.startLongitude]];
    if (placed ? !(ON_FOOT.test(a.type) ? sheetOf(at) : regionOf(at)) : !/hik|mountaineer/.test(a.type)) continue; // a hike with no place is shown, but not ticked
    const near = placed && places.some((p) => distance(p.lat, p.lon, a.startLatitude, a.startLongitude) < NEAR);
    out.push({ id: String(a.activityId), name: a.activityName || 'Tramp', t, km: (a.distance ?? 0) / 1000, hours: (a.elapsedDuration ?? 0) / 3600, type: a.type, pick: near && ON_FOOT.test(a.type) });
  }
  return out.sort((a, b) => b.t - a.t);
}

export function createGarmin({ esc, plural, when, hrs, isoDay, state, places, account, call, read, add, toast }) {
  let linked = null, found = null, busy = '', trouble = '', owner = '';
  const remember = (k, v) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* storage blocked */ } };
  const recall = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const redraw = () => { const box = document.getElementById('garmin'); if (box) box.innerHTML = inner(); };
  function setLinked(on) { linked = on; remember('garmin', on ? account.email : null); if (!on) found = null; }
  const chosen = () => found.filter((a) => a.pick);

  function inner() {
    if (account.email !== owner) { owner = account.email; linked = null; found = null; trouble = ''; }
    if (!account.email) return '<p>Sign in below and your watch\'s tramps can come straight from Garmin, with no files to move.</p>';
    const note = trouble ? `<div class="msg" role="alert"><p>${esc(trouble)}</p></div>` : '';
    if (busy) return `<p role="status">${esc(busy)}</p>`;
    if (linked === null) return note || '<p role="status">Checking your Garmin link…</p>';
    if (!linked) return `${note}<ol><li><a href="${KEY_PAGE}" target="_blank" rel="noopener">Open Garmin's key page</a>, sign in and choose Create Key. One year is the longest it can last.</li><li>Copy the key. Garmin shows it only once.</li><li>Paste it here.</li></ol>
      <form id="garminkey"><label for="gkey">Garmin key</label><input id="gkey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" required><button class="go">Link Garmin</button></form>
      <p><small>The key is kept on your Supabase server and is never sent back to a phone or computer. It can only read from Garmin.</small></p>`;
    const list = !found ? '' : !found.length ? '<p role="status">Nothing new on Garmin. A walk shows here once your watch has synced with Garmin Connect.</p>'
      : `<p role="status">${plural(found.length, 'recording')} on Garmin ${found.length === 1 ? 'is' : 'are'} not here yet. The likely tramps are ticked. Tick any other walk you want to add.</p><ul class="found">${found.map((a) => `<li><label><input type="checkbox" data-garmin-pick="${esc(a.id)}"${a.pick ? ' checked' : ''}><span><b>${esc(a.name)}</b><small>${[when(isoDay(new Date(a.t * 1000))), a.km ? `${a.km.toFixed(1)} km` : '', a.hours ? hrs(a.hours) : '', a.type.replace(/_/g, ' ')].filter(Boolean).map(esc).join(' · ')}</small></span></label></li>`).join('')}</ul>
        <button class="go" data-garmin="add"${chosen().length ? '' : ' disabled'}>${addLabel()}</button>`;
    return `${note}${list}<button class="${found?.length ? 'alt' : 'go'}" data-garmin="check">${found ? 'Check again' : 'Check Garmin for tramps'}</button><button class="link" data-garmin="unlink">Unlink Garmin</button>`;
  }
  const addLabel = () => (chosen().length ? `Add ${plural(chosen().length, 'recording')}` : 'Tick the ones to add');

  async function working(text, job) {
    if (busy) return;
    const who = account.email;
    busy = text; trouble = ''; redraw();
    try { await job(); } catch (e) {
      if (['bad-key', 'not-linked'].includes(e.message)) setLinked(false);
      if (e.message !== 'not-linked') trouble = say(e);
    }
    busy = '';
    if (account.email !== who) { linked = null; found = null; trouble = ''; }
    redraw();
  }
  /** Reads the whole list, a few pages at a time, or only back to a moment in unix seconds. */
  async function search(since = 0) {
    const all = [];
    for (let start = 0, more = true; more && start < 10000;) {
      const pages = await Promise.all((since ? [0] : [0, 50, 100, 150]).map(async (n) => (await call({ do: 'list', start: start + n })).json()));
      start += pages.length * 50;
      for (const p of pages) all.push(...p.activities);
      more = pages.at(-1).more && !(utc(all.at(-1).startTimeGMT) < since);
      if (busy) { busy = `Looking through your Garmin activities… ${all.length} so far`; redraw(); }
    }
    found = sortOut(all, state().tramps, places);
    remember('garminNewest', String(Math.max(+recall('garminNewest') || 0, ...found.map((a) => a.t))));
  }
  const check = () => working('Looking through your Garmin activities…', () => search());
  async function bringIn() {
    const list = chosen(), recs = [], notes = [];
    await working(`Fetching ${plural(list.length, 'recording')}…`, async () => {
      for (const [i, a] of list.entries()) {
        busy = `Fetching ${i + 1} of ${list.length}: ${a.name}`; redraw();
        try {
          const got = await read(`${a.name}.zip`, await (await call({ do: 'file', id: a.id })).arrayBuffer());
          recs.push(...got.map((r) => ({ ...r, name: a.name })));
        } catch (e) {
          if (['bad-key', 'garmin-busy', 'signed-out'].includes(e.message)) { trouble = say(e); if (e.message === 'bad-key') setLinked(false); break; }
          notes.push(`${a.name}: ${SAY[e.message] ?? (e instanceof TypeError ? say(e) : e.message)}`);
        }
      }
    });
    found = null;
    if (recs.length || notes.length) await add(recs, notes);
  }

  return {
    view: () => `<div id="garmin">${inner()}</div>`,
    /** Asks once whether this account is linked. */
    async shown() {
      if (!account.email || linked !== null || busy) return;
      const who = account.email;
      try {
        const on = (await (await call({ do: 'status' })).json()).linked;
        if (account.email === who) setLinked(on);
      } catch (e) { trouble = say(e); }
      redraw();
    },
    refresh() { redraw(); if (document.getElementById('garmin')) this.shown(); },
    /** A quiet look twice a day, on devices that have used the link. */
    async quietly() {
      if (!account.email || recall('garmin') !== account.email || busy || !navigator.onLine || Date.now() - (+recall('garminLooked') || 0) < 12 * 3600e3) return;
      remember('garminLooked', String(Date.now()));
      const before = +recall('garminNewest') || 0;
      try { await search(before); linked = true; } catch { return; }
      const fresh = found.filter((a) => a.pick && a.t > before).length;
      found = null; // a full look happens when it is asked for
      redraw();
      if (fresh) toast(`${plural(fresh, 'new tramp')} on Garmin`, 'Open the Tramps tab and press Add a tramp.');
    },
    click(what) {
      if (what === 'check') check();
      else if (what === 'add') bringIn();
      else if (what === 'unlink' && confirm('Unlink Garmin? The tramps already here stay, and the key is deleted from the server.')) working('Unlinking…', async () => { await call({ do: 'unlink' }); setLinked(false); });
    },
    pick(id, on) {
      found.find((a) => a.id === id).pick = on;
      const b = document.querySelector('[data-garmin=add]');
      b.textContent = addLabel(); b.disabled = !chosen().length;
    },
    link: (key) => working('Checking the key with Garmin…', async () => { await call({ do: 'link', key }); setLinked(true); busy = 'Linked. Looking through your Garmin activities…'; redraw(); await search(); }),
  };
}
