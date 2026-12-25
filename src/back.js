// Looking back: a tramp, some photos or a bagged hut from this day in a past year, at the top of the hut list.
import { photoDay } from './album.js';
import { regionById } from './geo.js';
import { ART } from './look/moods.js';
import { fullPicture, thumbUrl } from './photos.js';

const REACH = 3; // days either side, when there is nothing from the day itself
const utc = (d) => Date.parse(`${d}T00:00Z`);
/** The years ago and days off that put a stay from one date to another closest to today, or null if it was not in a past year. */
export function anniversary(today, from, to = from) {
  const [y, m, d] = today.split('-').map(Number);
  let best = null;
  for (let years = Math.max(1, y - +to.slice(0, 4) - 1); years <= y - +from.slice(0, 4) + 1; years++) {
    const t = Date.UTC(y - years, m - 1, d), off = t < utc(from) ? utc(from) - t : t > utc(to) ? t - utc(to) : 0; // 29 February falls on 1 March in other years
    if (!best || off / 864e5 < best.off) best = { years, off: off / 864e5 };
  }
  return best;
}
/**
 * What there is to look back on: [{ years, off, tramp | hut | photos, photos }], the best first. Things from the day itself if there are any,
 * or else from within three days of it. lastDay(tramp) is the day it finished, onTramp(tramp) its photos.
 */
export function lookingBack(today, { tramps, photos, visits, huts, lastDay, onTramp }) {
  const out = [], told = new Set(), days = [], byDay = new Map();
  const add = (x, from, to) => { const a = anniversary(today, from, to); if (a && a.off <= REACH) out.push({ ...a, ...x }); };
  for (const t of tramps) {
    if (!t.date) continue;
    const mine = onTramp(t), end = lastDay(t);
    for (const p of mine) told.add(p.id);
    days.push([t.date, end]);
    add({ id: `t${t.id}`, tramp: t, photos: mine }, t.date, end);
  }
  const during = (d) => days.some(([a, b]) => d >= a && d <= b);
  for (const p of photos) { const d = photoDay(p); if (d && !told.has(p.id)) byDay.set(d, [...(byDay.get(d) ?? []), p]); }
  for (const [d, list] of byDay) add({ id: `p${d}`, date: d, photos: list.sort((a, b) => a.t - b.t) }, d);
  for (const [id, v] of Object.entries(visits)) {
    const hut = v.date && !during(v.date) && !byDay.has(v.date) && huts.find((h) => h.id === id);
    if (hut) add({ id: `h${id}`, hut, note: v.note, photos: [] }, v.date);
  }
  const exact = out.filter((x) => x.off === 0);
  return (exact.length ? exact : out).sort((a, b) => a.off - b.off || !a.photos.length - !b.photos.length || !!b.tramp - !!a.tramp || a.years - b.years).slice(0, 8);
}

export function createBack({ esc, plural, when, isoDay, huts, state, facts, onTramp, near, draw, look }) {
  let at = 0, urls = new Map(), found = { key: '', list: [] };
  const today = () => isoDay(new Date());
  const hidden = () => { try { return localStorage.getItem('back:hidden') === today(); } catch { return false; } };
  const lastDay = (t) => { const s = t.points.at(-1)[3]; return s ? isoDay(new Date(s * 1000)) : t.date; };
  function list() {
    const s = state(), key = JSON.stringify([today(), s.tramps.map((t) => [t.id, t.date]), s.photos.map((p) => [p.id, p.t]), Object.entries(s.visits).map(([k, v]) => [k, v.date, v.note])]);
    if (found.key !== key) { found = { key, list: lookingBack(today(), { ...s, huts, lastDay, onTramp }) }; at = 0; }
    return found.list;
  }
  const best = (x) => x.photos.find((p) => p.id === x.tramp?.story?.cover) ?? x.photos[0];
  /** A painting to stand behind the photo, or in its place. */
  function painting(x) {
    const hut = x.hut ?? (x.tramp ? facts(x.tramp).visits.map((v) => v.hut).sort((a, b) => b.alt - a.alt)[0] : x.photos[0].lat === null ? null : near(x.photos[0]));
    if (hut && hut.art !== false) return `${ART}huts/${hut.id}.webp`;
    const r = regionById(x.tramp?.region ?? hut?.region);
    return r && !r.gap && r.poster !== false ? `${ART}posters/${r.id}.webp` : '';
  }
  function card() {
    if (!look.memories || hidden()) return '';
    const all = list(), x = all[at % all.length];
    if (!x) return '';
    const ago = `${x.years === 1 ? 'A year' : `${x.years} years`} ago${x.off ? ' this week' : ' today'}`, photo = best(x), bg = painting(x);
    const hutAt = !x.tramp && !x.hut && x.photos[0].lat !== null ? near(x.photos[0]) : null;
    const name = x.tramp ? x.tramp.name || 'A tramp' : x.hut ? x.hut.name : hutAt ? `Near ${hutAt.name}` : plural(x.photos.length, 'photo');
    const m = x.tramp && facts(x.tramp).m, sub = [when(x.tramp?.date ?? x.date ?? state().visits[x.hut.id].date), m && `${m.km.at(-1).toFixed(1)} km`, x.photos.length && plural(x.photos.length, 'photo')].filter(Boolean).join(', ');
    const act = x.tramp ? `data-tramp="${esc(x.tramp.id)}"` : x.hut ? `data-hut="${x.hut.id}"` : 'data-backphotos';
    return `<section class="back-card" aria-label="Looking back"><button class="shot" ${act} style="${bg ? `background-image:url('${bg}')` : ''}">${photo ? `<img data-backimg="${photo.id}" alt="">` : ''}<span><em>${ago}</em><strong>${esc(name)}</strong><small>${esc(sub)}</small></span></button>
      <div><button class="link" data-backhide>Hide for today</button>${all.length > 1 ? `<button class="link" data-backnext>Another (${at % all.length + 1} of ${all.length})</button>` : ''}</div></section>`;
  }
  /** Puts the photo in: the small one at once, then the full one, which stays on this device. */
  async function fill(root) {
    const img = root.querySelector('[data-backimg]'), id = img?.dataset.backimg;
    if (!img) return;
    if (!urls.has(id)) {
      const small = await thumbUrl(id);
      if (small && img.isConnected) img.src = small;
      const full = await fullPicture(id);
      if (full && !urls.has(id)) { for (const u of urls.values()) URL.revokeObjectURL(u); urls = new Map([[id, URL.createObjectURL(full)]]); }
    }
    if (urls.has(id) && img.isConnected) img.src = urls.get(id);
  }
  /** Deals with a press on the card. False if it was not one. */
  function press(d, showPhotos) {
    if ('backphotos' in d) { const ids = found.list[at % found.list.length].photos.map((p) => p.id); showPhotos(ids, ids[0]); } else if ('backnext' in d) { at++; draw(); } else if ('backhide' in d) { try { localStorage.setItem('back:hidden', today()); } catch { look.memories = false; } draw(); } else return false;
    return true;
  }
  return { card, fill, press };
}
