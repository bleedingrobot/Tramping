// A cloth patch for each badge: one of the site's paintings with a stitched edge. The edge is sewn on as the badge gets closer.
import { ART } from './moods.js';
import { esc, fitName } from './stamps.js';

const FONT = "font-family=\"'Barlow Condensed','Arial Narrow',sans-serif\" font-weight=\"700\"";
// Each family has its own shape, all starting at the top so the sewing runs clockwise from there.
const SHAPES = {
  count: 'M120 14a106 106 0 1 1 0 212a106 106 0 1 1 0-212Z',
  area: 'M120 14H212Q220 14 220 22V128C220 178 178 210 120 228C62 210 20 178 20 128V22Q20 14 28 14Z',
  high: 'M120 12Q128 12 133 20L226 188Q234 204 220 212Q172 226 120 226Q68 226 20 212Q6 204 14 188L107 20Q112 12 120 12Z',
  season: 'M120 14C146 14 152 28 172 34C194 40 206 50 212 72C216 92 228 100 228 120C228 140 216 148 212 168C206 190 194 200 172 206C152 212 146 226 120 226C94 226 88 212 68 206C46 200 34 190 28 168C24 148 12 140 12 120C12 100 24 92 28 72C34 50 46 40 68 34C88 28 94 14 120 14Z',
  kind: 'M120 14H160Q168 14 172 21L224 112Q229 120 224 128L172 219Q168 226 160 226H80Q72 226 68 219L16 128Q11 120 16 112L68 21Q72 14 80 14Z',
  walk: 'M120 16H208Q224 16 224 32V208Q224 224 208 224H32Q16 224 16 208V32Q16 16 32 16Z',
};
const THREAD = { count: '#f2622e', area: '#f3c54b', high: '#8fc7de', season: '#f0a58a', kind: '#a9cf93', walk: '#e9d3b4' };
const MARKS = {
  house: '<path d="M0-24-28 1h8v23h40V1h8z"/>',
  peak: '<path d="M-34 22-8-22 4-3 11-13 34 22z"/>',
  wave: '<path d="M-32-6q8-12 16 0t16 0 16 0 16 0M-32 12q8-12 16 0t16 0 16 0 16 0" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>',
  snow: '<path d="M0-26V26M-22.5-13 22.5 13M-22.5 13 22.5-13M-7-22 0-15 7-22M-7 22 0 15 7 22" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  sun: '<circle r="12"/><path d="M0-27v7M0 20v7M-27 0h7M20 0h7M-19-19l5 5M14 14l5 5M-19 19l5-5M14-14l5-5" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  star: '<path d="M0-27 7.5-9.5 26-8 12 4.5 16.5 23 0 13-16.5 23-12 4.5-26-8-7.5-9.5z"/>',
  pen: '<path d="M-24 24-19 7 12-24 24-12-7 19z"/>',
  flag: '<path d="M-18-26h6v52h-6zM-9-24H24L14-10 24 4H-9z"/>',
};

function markOf(mark, x, y, colour) {
  if (MARKS[mark]) return `<g transform="translate(${x} ${y})" fill="${colour}" color="${colour}">${MARKS[mark]}</g>`;
  const size = mark.length > 3 ? 54 : mark.length > 2 ? 64 : 76;
  return `<text x="${x}" y="${y + size * 0.36}" ${FONT} font-size="${size}" fill="${colour}" text-anchor="middle">${esc(mark)}</text>`;
}

/** b is a badge from badges.js. */
export function patchSvg(b) {
  const done = b.have >= b.need, shape = SHAPES[b.family], id = `p-${b.id}`, f = b.need ? b.have / b.need : 0;
  const thread = THREAD[b.family], wide = { high: 170, area: 158, count: 166, kind: 172 }[b.family] ?? 184, { lines, size } = fitName(b.name, wide, 32);
  const top = b.family === 'area' ? 138 : 144, x = 120, two = lines.length > 1, tall = two ? size * 1.8 + 14 : size + 16;
  const words = lines.map((l, i) => `<text x="${x}" y="${(top + 5 + size * (0.88 + i * 0.9)).toFixed(1)}" font-size="${size.toFixed(1)}">${esc(l)}</text>`).join('');
  const bare = done && b.id.startsWith('all-'); // a finished area shows its poster with nothing over it
  const colour = done ? '#14281f' : 'currentColor';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="${esc(b.name)}, ${done ? 'earned' : esc(b.say)}" class="patch${done ? ' got' : ''}">
    <defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs>
    ${done ? `<g clip-path="url(#${id})"><rect width="240" height="240" fill="#5f8f8a"/><image href="${esc(`${ART}${b.art}.webp`)}" width="${b.art.startsWith('posters') ? 240 : 332}" height="${b.art.startsWith('posters') ? 372 : 240}" x="${b.art.startsWith('posters') ? 0 : -46}" y="${b.art.startsWith('posters') ? -70 : -12}" preserveAspectRatio="xMidYMid slice"/>
      <rect y="${top}" width="240" height="${tall.toFixed(1)}" fill="#f8edd3"/><path d="M0 ${top + 4}H240M0 ${(top + tall - 4).toFixed(1)}H240" stroke="#14281f" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="6 4"/></g>
      ${bare ? '' : `<circle cx="${x}" cy="88" r="46" fill="#f8edd3"/><circle cx="${x}" cy="88" r="41" fill="none" stroke="#14281f" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="6 4"/>`}`
    : `<path d="${shape}" fill="currentColor" fill-opacity=".07"/>`}
    <g${done ? '' : ' opacity=".62"'}>${bare ? '' : markOf(b.mark, x, 88, colour)}<g ${FONT} fill="${colour}" text-anchor="middle">${words}</g></g>
    <path d="${shape}" fill="none" stroke="${done ? thread : 'currentColor'}" ${done ? '' : 'stroke-opacity=".22"'} stroke-width="11"/>
    ${!done && f > 0 ? `<path class="sewn" d="${shape}" fill="none" stroke="${thread}" stroke-width="11" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 101"/>` : ''}
    ${done ? `<path d="${shape}" fill="none" stroke="#14281f" stroke-opacity=".3" stroke-width="11" stroke-dasharray="1.6 3.4"/>` : ''}</svg>`;
}
