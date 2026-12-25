// The story of a tramp: its track, huts, photos and words on one page. The same page is read on the site, sent as a link
// and laid out for printing, so what someone checks before sharing is what others get.
import huts from './data/huts.json' with { type: 'json' };
import { distance, MAPS, REGIONS } from './geo.js';
import { esc, stampSvg } from './look/stamps.js';

const nzDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland' });
const DAY = /^\d{4}-\d\d-\d\d$/;
const num = (n) => Math.round(+n || 0).toLocaleString('en-NZ');
const tell = (d, opt = { weekday: 'long', day: 'numeric', month: 'long' }) => (DAY.test(d) ? new Date(`${d}T12:00`).toLocaleDateString('en-NZ', opt) : '');
const hours = (h) => { const m = Math.round(h * 60); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
const DAY_MODE = { night: false, snowLine: null };

/** How far from the start and finish to leave out, in metres. It differs from tramp to tramp, so the gap does not point back to a front door. */
const hideWithin = (t) => 500 + [...t.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 401, 7);
const settings = (t) => ({ words: '', ends: true, notes: true, company: false, cover: '', pics: {}, ...t.story });
/** Whether a spot is close to where the track starts or finishes. */
const nearEnds = (t, lat, lon) => { const r = hideWithin(t); return [t.points[0], t.points.at(-1)].some((e) => distance(e[0], e[1], lat, lon) < r); };
/** Whether a photo is in the story. Until someone says, one taken near either end, or with no place, stays out. */
export function inStory(t, p) {
  const s = settings(t);
  return s.pics[p.id] ?? (p.lat !== null && !(s.ends && nearEnds(t, p.lat, p.lon)));
}

/** The story as it will be shared. It never holds clock times, heart rates, or anything that was left out. photos are the tramp's own, in order. */
export function storyOf(t, { m, visits }, photos, record) {
  const s = settings(t), days = [], dayOf = (sec) => (sec ? nzDay.format(sec * 1000) : t.date);
  const shown = (p) => !(s.ends && nearEnds(t, p[0], p[1])), every = Math.max(1, Math.ceil(t.points.length / 1500));
  t.points.forEach((p, i) => {
    const date = dayOf(p[3]);
    if (days.at(-1)?.date !== date) days.push({ date, a: i, b: i, lines: [], going: false });
    const d = days.at(-1);
    d.b = i;
    if (!shown(p)) { d.going = false; return; }
    if (!d.going) { d.lines.push([]); d.going = true; } else if (i % every && i !== t.points.length - 1) return;
    d.lines.at(-1).push([+p[0].toFixed(5), +p[1].toFixed(5), p[2] == null ? null : Math.round(p[2])]);
  });
  const span = (key, d) => m[key][d.b] - m[key][Math.max(0, d.a - 1)], seen = new Set();
  const out = {
    name: t.name, region: t.region, words: s.words, km: +m.km.at(-1).toFixed(1), climb: Math.round(m.climb.at(-1)), hours: +(m.moving.at(-1) / 3600).toFixed(2),
    days: days.map((d) => ({
      date: d.date, km: +span('km', d).toFixed(1), climb: Math.round(span('climb', d)), lines: d.lines.filter((l) => l.length > 1),
      huts: visits.filter((v) => v.at >= d.a && v.at <= d.b && !seen.has(v.hut.id) && seen.add(v.hut.id)).map(({ hut }) => {
        const v = record[hut.id], here = v && days.some((x) => x.date === v.date); // the hut log may be about another visit
        return { id: hut.id, note: here && s.notes ? v.note : '', company: here && s.company ? v.company ?? '' : '' };
      }),
    })),
    photos: photos.filter((p) => inStory(t, p)).map((p) => {
      const spot = p.lat !== null && !(s.ends && nearEnds(t, p.lat, p.lon));
      return { id: p.id, note: p.note, day: Math.max(0, days.findLastIndex((d) => d.date <= dayOf(p.t))), lat: spot ? +p.lat.toFixed(5) : null, lon: spot ? +p.lon.toFixed(5) : null };
    }),
  };
  out.cover = out.photos.some((p) => p.id === s.cover) ? s.cover : out.photos[0]?.id ?? '';
  return out;
}

/** Only what the page needs, in the shapes it expects, whatever a link sent. Null if it is not a story. */
export function cleanStory(d) {
  const s = (x, n = 5000) => (typeof x === 'string' ? x.slice(0, n) : ''), list = (x) => (Array.isArray(x) ? x : []), n = (x) => (Number.isFinite(x) ? x : 0);
  if (!d || !list(d.days).length) return null;
  const spot = (p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  return {
    name: s(d.name, 200), region: s(d.region, 40), words: s(d.words, 20000), km: n(d.km), climb: n(d.climb), hours: n(d.hours), cover: s(d.cover, 40),
    days: list(d.days).slice(0, 100).map((x) => ({
      date: DAY.test(x?.date) ? x.date : '', km: n(x?.km), climb: n(x?.climb), lines: list(x?.lines).map((l) => list(l).filter(spot)).filter((l) => l.length > 1),
      huts: list(x?.huts).map((h) => ({ id: s(h?.id, 100), note: s(h?.note), company: s(h?.company, 500) })).filter((h) => huts.some((q) => q.id === h.id)),
    })),
    photos: list(d.photos).filter((p) => /^[a-z0-9]{6,40}$/.test(p?.id)).map((p) => ({ id: p.id, note: s(p.note, 1000), day: n(p.day), lat: Number.isFinite(p.lat) ? p.lat : null, lon: Number.isFinite(p.lon) ? p.lon : null })),
  };
}

export const hutsOf = (d) => d.days.flatMap((x) => x.huts).map((h) => huts.find((q) => q.id === h.id));
/** What drawWay needs to draw this story's map. */
export const mapOf = (d) => ({
  region: d.region, lines: d.days.flatMap((x) => x.lines).map((points) => ({ points, kind: 'formed' })), stops: hutsOf(d).map((h) => ({ lat: h.lat, lon: h.lon, name: h.name, hut: true })), dots: d.photos.filter((p) => p.lat !== null),
});
export const datesOf = (d) => {
  const a = d.days[0].date, b = d.days.at(-1).date, long = { day: 'numeric', month: 'long', year: 'numeric' };
  return a === b ? tell(a, long) : `${tell(a, a.slice(0, 4) === b.slice(0, 4) ? { day: 'numeric', month: 'long' } : long)} to ${tell(b, long)}`;
};
export const areaOfStory = (d) => MAPS.find((r) => r.id === d.region)?.long ?? '';
/** The heights along the way, as a filled outline with a mark at each hut. */
export function profileSvg(d) {
  const pts = [];
  let km = 0;
  for (const l of d.days.flatMap((x) => x.lines)) l.forEach((p, i) => { if (i) km += distance(l[i - 1][0], l[i - 1][1], p[0], p[1]) / 1000; if (p[2] !== null) pts.push([km, +p[2], p]); });
  if (pts.length < 3 || !km) return '';
  const lo = Math.min(...pts.map((p) => p[1])), hi = Math.max(...pts.map((p) => p[1]), lo + 150), x = (v) => (v / km * 1000).toFixed(1), y = (v) => (190 - (v - lo) / (hi - lo) * 115).toFixed(1);
  const line = `M${pts.map((p) => `${x(p[0])} ${y(p[1])}`).join('L')}`, top = pts.reduce((a, b) => (b[1] > a[1] ? b : a)), tx = Math.min(900, Math.max(60, +x(top[0])));
  const marks = hutsOf(d).map((h) => { let best = null, m = 400; for (const p of pts) { const q = distance(h.lat, h.lon, p[2][0], p[2][1]); if (q < m) { m = q; best = p; } } return best; }).filter(Boolean);
  return `<svg class="st-prof" viewBox="0 0 1000 220" role="img" aria-label="Heights along the way, from ${num(lo)} to ${num(top[1])} metres"><path d="${line}L1000 220L0 220Z" fill="#8ba37c"/><path d="${line}" fill="none" stroke="#14281f" stroke-width="3" stroke-linejoin="round"/>
    ${marks.map((p) => `<path transform="translate(${x(p[0])} ${+y(p[1]) - 15}) scale(.9)" d="M0-17-20 1h6v16h28V1h6z" fill="#f2622e" stroke="#14281f" stroke-width="2.4"/>`).join('')}
    <text x="${tx}" y="${+y(top[1]) - (marks.some((p) => Math.abs(+x(p[0]) - tx) < 80) ? 46 : 14)}" text-anchor="middle" font-size="27" font-weight="700" fill="#14281f">${num(top[1])} m</text></svg>`;
}
export const figures = (d) => [[`${(+d.km).toFixed(1)} km`, 'walked'], [`${num(d.climb)} m`, 'climbed'], d.hours > 0.2 && [hours(+d.hours), 'moving'], hutsOf(d).length && [`${hutsOf(d).length}`, hutsOf(d).length === 1 ? 'hut' : 'huts']].filter(Boolean)
  .map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('');
export const paragraphs = (t) => t.split(/\n\s*\n|\n/).filter((x) => x.trim()).map((x) => `<p>${esc(x)}</p>`).join('');
export const hutStamp = (id, date) => stampSvg(huts.find((h) => h.id === id), { bagged: true, date, mood: DAY_MODE });
const base = import.meta.env?.BASE_URL ?? '/';
/** The picture that opens a story: the chosen photo, else the painting of its highest hut, else the area's poster. */
export function frontPicture(d, pic) {
  if (d.cover && pic[d.cover]) return { src: pic[d.cover], photo: true };
  const hut = hutsOf(d).filter((h) => h.art !== false).sort((a, b) => b.alt - a.alt)[0], r = REGIONS.find((x) => x.id === d.region);
  if (hut) return { src: `${base}art/huts/${hut.id}.webp` };
  return r && r.poster !== false ? { src: `${base}art/posters/${r.id}.webp`, poster: true } : null;
}

/** pic is { photo id: address }. */
export function storyHtml(d, pic) {
  const front = frontPicture(d, pic), one = d.days.length === 1;
  const shots = (list) => (list.length ? `<div class="st-shots n${Math.min(3, list.length)}">${list.map((p) => `<figure><img src="${esc(pic[p.id])}" alt="${esc(p.note || 'Photo from the tramp')}" loading="lazy">${p.note ? `<figcaption>${esc(p.note)}</figcaption>` : ''}</figure>`).join('')}</div>` : '');
  const here = d.photos.filter((p) => pic[p.id] && (p.id !== d.cover || p.note));
  return `<article class="story">
    <header class="${front?.poster ? 'poster' : ''}">${front ? `<img src="${esc(front.src)}" alt="">` : ''}<div><h1>${esc(d.name || 'A tramp')}</h1><p>${esc([areaOfStory(d), datesOf(d)].filter(Boolean).join(', '))}</p></div></header>
    <div class="st-figs">${figures(d)}</div>
    ${d.words ? `<div class="st-words">${paragraphs(d.words)}</div>` : ''}
    ${d.days.some((x) => x.lines.length) ? `<div class="st-map"><canvas data-way width="1600" height="1100" role="img" aria-label="Map of the tramp"></canvas>${profileSvg(d)}</div>` : ''}
    ${d.days.map((x, i) => {
      const list = here.filter((p) => p.day === i);
      if (!list.length && !x.huts.length && one) return '';
      return `<section>${one ? '' : `<h2>Day ${i + 1}<small>${esc(tell(x.date))}. ${(+x.km).toFixed(1)} km, ${num(x.climb)} m up</small></h2>`}
        ${x.huts.length ? `<ul class="st-huts">${x.huts.map((h) => `<li>${hutStamp(h.id, x.date)}${h.note || h.company ? `<div>${paragraphs(h.note)}${h.company ? `<p>With ${esc(h.company)}</p>` : ''}</div>` : ''}</li>`).join('')}</ul>` : ''}${shots(list)}</section>`;
    }).join('')}
    <footer>Hut paintings, map and stamps from Hut tracker. Huts: Department of Conservation, CC BY 4.0. Terrain: Mapzen, LINZ. Not for navigation.</footer></article>`;
}
