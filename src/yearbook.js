// A printed yearbook: A4 pages made from the same stories people share, ready for the browser's own print or save as PDF.
import { REGIONS } from './geo.js';
import { esc } from './look/stamps.js';
import { areaOfStory, datesOf, figures, hutsOf, hutStamp, mapOf, paragraphs, profileSvg } from './story.js';
import { drawWay } from './waymap.js';

const base = import.meta.env?.BASE_URL ?? '/', num = (n) => Math.round(n).toLocaleString('en-NZ');
const chunk = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

/** Splits a long text into pieces that fit a page, at the ends of paragraphs, or else of words. */
export function pagesOf(text, room) {
  const out = [''];
  for (const para of text.split(/\n+/).map((x) => x.trim()).filter(Boolean)) {
    for (let rest = para; rest;) {
      let part = rest;
      if (part.length > room) { const at = rest.lastIndexOf(' ', room); part = rest.slice(0, at > 0 ? at : room); }
      rest = rest.slice(part.length).trim();
      if (out.at(-1) && out.at(-1).length + part.length + 60 > room) out.push('');
      out[out.length - 1] += (out.at(-1) ? '\n' : '') + part;
    }
  }
  return out.filter(Boolean);
}
const wordsOf = (d, names) => [d.words, ...d.days.flatMap((x) => x.huts).filter((h) => h.note || h.company).map((h) => `${names.get(h.id)}: ${[h.note, h.company && `With ${h.company}`].filter(Boolean).join(' ')}`)].filter(Boolean).join('\n');

/** Photos in rows, two rows to a page: a wide one has a row to itself, and two tall ones side by side share one. Nothing is cropped. */
export function rowsOf(shots, shape) {
  const rows = [], tall = (p) => (shape[p.id] ?? 1.5) < 1;
  for (const p of shots) { const last = rows.at(-1); if (tall(p) && last?.length === 1 && tall(last[0])) last.push(p); else rows.push([p]); }
  return rows;
}
function trampPages(d, pic, i, shape) {
  const names = new Map(hutsOf(d).map((h) => [h.id, h.name])), text = wordsOf(d, names), shots = d.photos.filter((p) => pic[p.id]);
  const map = d.days.some((x) => x.lines.length) ? `<canvas class="pmap" data-map="${i}" width="1500" height="${text || shots.length ? 829 : 657}"></canvas>` : '', sub = `<small>${esc([areaOfStory(d), datesOf(d)].filter(Boolean).join(', '))}</small>`;
  if (!text && !shots.length) return { half: `<section>${map}<div class="pad"><div><h2>${esc(d.name || 'A tramp')}</h2>${sub}<p>${esc([...names.values()].join(', '))}</p></div><div class="st-figs">${figures(d)}</div></div></section>` };
  const short = text.length < 420, stamps = d.days.flatMap((x) => x.huts.map((h) => hutStamp(h.id, x.date))).slice(0, short && text ? 5 : 10);
  return {
    full: `<div class="pg">${map}<div class="pad"><h1>${esc(d.name || 'A tramp')}</h1>${sub}<div class="st-figs">${figures(d)}</div>${profileSvg(d)}<div class="huts">${stamps.join('')}</div>${short && text ? `<div class="short">${paragraphs(text)}</div>` : ''}</div></div>`
      + (short ? '' : pagesOf(text, 3300).map((t) => `<div class="pg"><div class="pad"><small>${esc(d.name)}</small><div class="prose">${paragraphs(t)}</div></div></div>`).join(''))
      + chunk(rowsOf(shots, shape), 2).map((l) => `<div class="pg pics">${l.map((r) => `<div>${r.map((p) => `<figure><img src="${esc(pic[p.id])}" alt="">${p.note ? `<figcaption>${esc(p.note)}</figcaption>` : ''}</figure>`).join('')}</div>`).join('')}</div>`).join(''),
  };
}
const CREDIT = 'Huts: Department of Conservation, CC BY 4.0. Terrain: Mapzen, LINZ. Not for navigation.';

/** One tramp as printed pages. */
export function storyPages(d, pic, shape = {}) {
  const p = trampPages(d, pic, 0, shape);
  return (p.full ?? `<div class="pg halves">${p.half}</div>`).replace(/<\/div>$/, `<p class="end">${CREDIT}</p></div>`);
}
/** The whole book. s is the year's tally, stories its tramps in order, cards the kinds of year card there are. */
export function bookPages({ year, s, stories, cards, visits, pic, shape = {} }) {
  const count = new Map();
  for (const id of [...s.bagged.map((h) => h.region), ...stories.map((d) => d.region)]) count.set(id, (count.get(id) ?? 0) + 1);
  const most = [...count].sort((a, b) => b[1] - a[1]).map(([id]) => REGIONS.find((r) => r.id === id)).find((r) => r && r.poster !== false);
  const facts = [s.bagged.length && `${s.bagged.length} hut${s.bagged.length === 1 ? '' : 's'} bagged`, stories.length && `${stories.length} tramp${stories.length === 1 ? '' : 's'}`, s.km > 0 && `${num(s.km)} km`, s.climb > 0 && `${num(s.climb)} m climbed`].filter(Boolean);
  const out = [`<div class="pg cover${most ? '' : ' plain'}">${most ? `<img src="${base}art/posters/${most.id}.webp" alt="">` : ''}<h1><small>${year ? 'My tramping year' : 'My tramping'}</small>${year || 'So far'}</h1><p>${facts.map((f) => `<span>${esc(f)}</span>`).join('')}</p></div>`];
  for (const l of chunk(cards, 4)) out.push(`<div class="pg"><div class="four">${l.map((k) => `<canvas data-card="${k}"></canvas>`).join('')}</div></div>`);
  let waiting = [];
  const flush = () => { if (waiting.length) out.push(`<div class="pg halves">${waiting.join('')}</div>`); waiting = []; };
  stories.forEach((d, i) => {
    const p = trampPages(d, pic, i, shape);
    if (p.half) { waiting.push(p.half); if (waiting.length === 2) flush(); } else { flush(); out.push(p.full); }
  });
  flush();
  for (const l of chunk(s.bagged, 20)) out.push(`<div class="pg"><div class="pad"><h1>${year ? `Huts of ${year}` : 'My huts'}</h1><div class="sheet">${l.map((h) => hutStamp(h.id, visits[h.id].date)).join('')}</div></div></div>`);
  out[out.length - 1] = out.at(-1).replace(/<\/div>$/, `<p class="end">${CREDIT}</p></div>`);
  return out.join('');
}
/** Draws the maps and cards, turning each into a picture so the page can be copied for printing. drawCard(canvas, kind) draws a year card. */
export async function drawPages(root, stories, drawCard, alive = () => true) {
  const made = [], hidden = !root.offsetWidth;
  if (hidden) root.style.cssText = 'display:block;position:fixed;left:-9999px;top:0';
  for (const words of root.querySelectorAll('.short')) { // a long name or many lines can leave no room under the map
    const pg = words.closest('.pg');
    if (words.offsetTop + words.offsetHeight <= pg.clientHeight - 30) continue;
    pg.insertAdjacentHTML('afterend', '<div class="pg"><div class="pad"><div class="prose"></div></div></div>');
    pg.nextElementSibling.querySelector('.prose').append(...words.childNodes);
    words.remove();
  }
  if (hidden) root.style.cssText = '';
  for (const c of root.querySelectorAll('canvas')) {
    if (!alive()) break;
    try {
      if (c.dataset.card) await drawCard(c, c.dataset.card); else await drawWay(c, mapOf(stories[c.dataset.map]));
      const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.88)), img = new Image();
      img.className = c.className; img.alt = '';
      img.src = URL.createObjectURL(blob); made.push(img.src);
      await img.decode();
      c.replaceWith(img);
      c.width = c.height = 0; // gives the memory back
    } catch { c.remove(); }
  }
  return made;
}
