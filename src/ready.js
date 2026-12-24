// The page to open before leaving home: fetches the newest of everything and shows what is on this device.
import { aheadTimes, fetchRivers, fetchWeather, isFresh } from './ahead.js';
import { keptMaps } from './areas.js';
import { filesSaved, saveFiles, updateSite } from './offline.js';

const TICK = '<path d="M5 12l5 5 9-10"/>', MARK = '<path d="M12 4v10M12 18.5v.5"/>';
const badge = (ok) => `<span class="badge g${ok ? 0 : 1}"><svg viewBox="0 0 24 24" aria-hidden="true">${ok ? TICK : MARK}</svg></span>`;
const mb = (n) => `${Math.max(1, Math.round(n / 1e6))} MB`;
/** How long ago, in words. */
export function ago(at, now = Date.now()) {
  const m = Math.round((now - at) / 60000);
  if (m < 2) return 'just now';
  if (m < 60) return `${m} minutes ago`;
  const h = Math.round(m / 60);
  return h < 36 ? `${h} hour${h === 1 ? '' : 's'} ago` : `${Math.round(h / 24)} days ago`;
}
const clock = (at) => new Date(at).toLocaleString('en-NZ', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

/** packs() gives the topo maps or null, plans() the plans whose days the forecast reaches, record() how the sync stands, photos() the ids of photos not fully here. */
export function createReady({ esc, plans, check, getAlerts, packs, saveTopo, record, sync, photos, savePhotos, redraw }) {
  let busy = '', part = null, failed = [], now = null;

  async function look() {
    const [files, times, kept, missing] = await Promise.all([filesSaved(), aheadTimes(), navigator.storage?.persisted?.().catch(() => false), photos()]);
    now = { files, times, kept, missing };
    redraw();
  }
  function rows() {
    const topo = packs()?.progress(keptMaps()), rec = record(), { files, times, missing } = now, out = [];
    const all = (p) => p && p.total > 0 && p.have >= p.total;
    out.push({ ok: all(files), core: true, name: 'The site, 3D maps and hut paintings', say: !files ? 'Not saved yet' : all(files) ? 'Saved' : `${mb(files.total - files.have)} still to save` });
    out.push({ ok: all(topo), core: true, name: 'Topo maps of the areas you keep', say: !topo ? 'Not here yet' : all(topo) ? 'Saved' : `${mb(topo.total - topo.have)} still to save` });
    for (const [k, name] of [['weather', 'Ten-day forecast for the areas you keep'], ['rivers', 'River levels, where the site can read them'], ['alerts', 'DOC closures and alerts']]) out.push({ ok: isFresh(times[k]), name, say: times[k] ? `Fetched ${ago(times[k])}, ${clock(times[k])}` : 'Not fetched yet' });
    for (const p of plans()) { const at = check.checkedAt(p); out.push({ ok: isFresh(at), name: `Go or no-go: ${p.name || 'Untitled plan'}`, say: at ? `Forecast from ${ago(at)}, ${clock(at)}` : 'Not checked yet' }); }
    if (missing.length) out.push({ ok: false, name: 'Your photos', say: `${missing.length} not on this device in full yet` });
    out.push(rec);
    return out;
  }
  async function go() {
    if (busy) return;
    failed = [];
    const step = async (text, name, job) => {
      busy = text; part = null; redraw();
      try { await job(); } catch (e) { console.warn(name, e); failed.push(name); }
    };
    const showing = (p) => { part = p; redraw(); };
    if (!navigator.onLine) { failed.push('offline'); return redraw(); }
    // What dates, and what is small, goes first, in case reception is short.
    await step('Getting the newest forecast…', 'the forecast', fetchWeather);
    await step('Getting river levels…', 'river levels', fetchRivers);
    await step('Getting DOC\'s alerts…', 'DOC\'s alerts', () => getAlerts(true));
    for (const p of plans()) await step(`Checking ${p.name || 'your plan'}…`, `the check for ${p.name || 'your plan'}`, () => check.renew(p));
    await step('Syncing your record…', 'syncing', sync);
    await step('Looking for a newer version of the site…', 'the newest version of the site', updateSite);
    await step('Saving 3D maps and paintings…', 'some pictures', () => saveFiles(showing));
    if (now?.missing.length) await step('Saving your photos…', 'some photos', savePhotos);
    await step('Saving topo maps…', 'topo maps', () => saveTopo(() => showing(packs()?.progress(keptMaps()))));
    busy = ''; part = null;
    await look();
  }
  function view(back) {
    if (!now) { look().catch(() => {}); return `${back}<h2>Get ready to go</h2><p role="status">Looking at what is saved…</p>`; }
    const list = rows(), off = !navigator.onLine, solid = list.every((r) => !r.core || r.ok), all = list.every((r) => r.ok);
    const left = list.filter((r) => r.core && !r.ok).length ? [now.files, packs()?.progress(keptMaps())].reduce((n, p) => n + (p ? p.total - p.have : 0), 0) : 0;
    const top = all ? ['Ready to go', 'Everything here works with no reception.'] : off ? [solid ? 'You are offline, and the maps are saved' : 'You are offline, and some maps are not saved', 'The forecast and river levels below are as old as they say.'] : ['Not ready yet', 'Do this on Wi-Fi just before you leave.'];
    return `${back}<h2>Get ready to go</h2>
      <div class="verdict g${all || (off && solid) ? 0 : 1}">${badge(all || (off && solid))}<div><strong>${top[0]}</strong><p>${top[1]}</p></div></div>
      ${busy ? `<div role="status"><p>${esc(busy)}${part ? ` ${mb(part.have)} of ${mb(part.total)}` : ''}</p>${part ? `<div class="bar"><i class="y" style="width:${part.have / part.total * 100}%"></i></div>` : ''}</div>`
    : off ? '' : `<button class="${all ? 'alt' : 'go'}" data-getready>${all ? 'Get the newest again' : `Get everything${left > 5e5 ? ` (${mb(left)})` : ''}`}</button>`}
      ${failed.length && !busy ? `<div class="msg" role="status"><p>${failed[0] === 'offline' ? 'You are offline. Try again when you have reception.' : `This did not arrive: ${esc(failed.join(', '))}. What did arrive is kept. Try again.`}</p></div>` : ''}
      <ul class="rivers ready">${list.map((r) => `<li>${badge(r.ok)}<span><b>${esc(r.name)}</b><small>${esc(r.say)}</small></span></li>`).join('')}</ul>
      ${now.kept ? '' : '<p><small>Your browser may clear saved maps if the phone runs short of space. To make that less likely, open the browser\'s menu and add this site to your home screen.</small></p>'}
      <h3>With no reception</h3><p>Your huts, plans, tramps, track notes, badges, photos, maps, tracks and position all work, and anything you change is sent when you are back. You stay signed in. New forecasts, river levels, DOC alerts and Garmin tramps need a connection.</p>`;
  }
  /** Keeps the forecast and rivers fresh without being asked, whenever the site is open with a connection. */
  async function quietly() {
    if (busy || !navigator.onLine || navigator.connection?.saveData) return;
    const t = await aheadTimes();
    if (!isFresh(t.weather)) await fetchWeather().catch(() => {});
    if (!isFresh(t.rivers)) await fetchRivers().catch(() => {});
    if (!isFresh(t.alerts)) await getAlerts().catch(() => {});
    for (const p of plans()) if (!isFresh(check.checkedAt(p))) await check.renew(p).catch(() => {});
    if (now) await look();
  }
  return { view, go, look, quietly, reset() { now = null; } };
}
