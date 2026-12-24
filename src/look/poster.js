// A travel poster for each range, finished with the list of its huts.
import huts from '../data/huts.json' with { type: 'json' };
import regions from '../data/regions.json' with { type: 'json' };
import bold from '@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2?url';
import boldExt from '@fontsource/barlow-condensed/files/barlow-condensed-latin-ext-700-normal.woff2?url';
import semi from '@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2?url';
import semiExt from '@fontsource/barlow-condensed/files/barlow-condensed-latin-ext-600-normal.woff2?url';
import { ART, esc } from './stamps.js';

const W = 1000, H = 1414; // A3 portrait
const PIC_H = 1412; // the painting at the poster's width, before the hut list covers part of it
// How much of the spare height comes off the top: enough to show the hut, not so much that a peak sits behind the title.
const TRIM = {
  ruahine: 0.6, aorangi: 0.6, taranaki: 0.6, tararua: 0.1, northland: 0.5, coromandel: 0.4, pureora: 0, tongariro: 0.5, remutaka: 0.6,
  richmond: 0.4, kahurangi: 0.6, 'lewis-pass': 0.3, 'arthurs-pass': 0, canterbury: 0.5, banks: 0.3, ohau: 0.45, aspiring: 0.3, catlins: 0.5, southland: 0.55,
};
const FONT = "font-family=\"'Barlow Condensed','Arial Narrow',sans-serif\"";
const HOUSE = 'M0-8-9 .5h2.7V8H6.3V.5H9z';
const day = (d) => (d ? new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export function posterSvg(region, { visits = {}, art = `${ART}posters/${region}.webp`, style = '' } = {}) {
  const r = regions.find((x) => x.id === region);
  const list = huts.filter((h) => h.region === region).sort((a, b) => a.name.localeCompare(b.name, 'en-NZ'));
  const got = list.filter((h) => visits[h.id]);
  const dates = got.map((h) => visits[h.id].date).filter(Boolean).sort();
  const all = got.length === list.length;
  const cols = list.length > 14 ? 6 : 4;
  const rows = Math.ceil(list.length / cols), line = list.length > 14 ? 20 : 34, type = list.length > 14 ? 15.5 : 25;
  const listH = rows * line, band = listH + 116, top = H - 44 - band, colW = 860 / cols;
  const head = all ? `All ${list.length} huts bagged` : `${got.length} of ${list.length} huts bagged`;
  const when = all && dates.length ? `Finished ${day(dates.at(-1))}` : '';
  const items = list.map((h, i) => {
    const x = 78 + Math.floor(i / rows) * colW, y = top + 104 + (i % rows) * line, v = visits[h.id];
    const k = type / 18, name = h.name.replace(' Memorial Heritage', '').replace(/ Hut$/, '');
    const fit = Math.min(type, (colW - 21 * k - 8) / (name.length * 0.44)); // long names get smaller type
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"${v ? '' : ' opacity=".55"'}><path transform="translate(${(7 * k).toFixed(1)} ${(-6 * k).toFixed(1)}) scale(${(0.8 * k).toFixed(2)})" d="${HOUSE}" fill="${v ? '#f2622e' : 'none'}" stroke="${v ? '#f2622e' : '#f3e6c4'}" stroke-width="1.4"/><text x="${(21 * k).toFixed(1)}" font-size="${fit.toFixed(1)}">${esc(name)}</text></g>`;
  }).join('');
  const title = r.name.toUpperCase(), size = Math.min(236, 850 / (title.length * 0.5));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(r.long)} poster, ${esc(head)}">${style ? `<style>${style}</style>` : ''}
    <rect width="${W}" height="${H}" fill="#f8edd3"/>
    <svg x="44" y="44" width="912" height="${top - 44}"><image href="${esc(art)}" y="${((top - 44 - PIC_H) * (TRIM[region] ?? 0.15)).toFixed(0)}" width="912" height="${PIC_H}" preserveAspectRatio="xMidYMid slice"/></svg>
    <rect x="44" y="${top}" width="912" height="${band}" fill="#14281f"/>
    <text x="500" y="${(74 + size * 0.76).toFixed(0)}" ${FONT} font-weight="700" font-size="${size.toFixed(0)}" fill="#14281f" text-anchor="middle">${esc(title)}</text>
    <g ${FONT} font-weight="700" fill="#f3e6c4"><text x="76" y="${top + 60}" font-size="46">${esc(head)}</text>${when ? `<text x="924" y="${top + 58}" font-size="30" font-weight="600" text-anchor="end">${esc(when)}</text>` : ''}</g>
    <g ${FONT} font-weight="600" fill="#f3e6c4">${items}</g></svg>`;
}

const dataUrl = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error('The poster art did not load');
  const blob = await res.blob();
  return new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });
};

/** A PNG big enough for a sharp A4 print or a good A3 one. An SVG drawn as a picture can't fetch, so its art and type go inside it. */
export async function posterPng(region, { visits = {}, width = 2480 } = {}) {
  const [art, b, bx, s, x] = await Promise.all([`${ART}posters/${region}.webp`, bold, boldExt, semi, semiExt].map(dataUrl));
  const face = (src, w, range = '') => `@font-face{font-family:'Barlow Condensed';font-weight:${w};src:url(${src}) format('woff2');${range}}`;
  const style = face(x, 600) + face(s, 600, 'unicode-range:U+0000-00FF,U+2013-2014,U+2018-201D;') + face(bx, 700) + face(b, 700, 'unicode-range:U+0000-00FF,U+2013-2014,U+2018-201D;');
  const url = URL.createObjectURL(new Blob([posterSvg(region, { visits, art, style })], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    await new Promise((ok) => setTimeout(ok, 300)); // the type inside the picture is ready a moment after the picture
    const c = document.createElement('canvas');
    c.width = width; c.height = Math.round(width * H / W);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok, no) => c.toBlob((p) => (p ? ok(p) : no(new Error('The poster could not be drawn'))), 'image/png'));
  } finally { URL.revokeObjectURL(url); }
}
