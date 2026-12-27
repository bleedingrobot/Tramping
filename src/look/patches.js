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
  day: 'M92 14H148Q156 14 162 20L220 78Q226 84 226 92V148Q226 156 220 162L162 220Q156 226 148 226H92Q84 226 78 220L20 162Q14 156 14 148V92Q14 84 20 78L78 20Q84 14 92 14Z',
  bridge: 'M120 14H192C204 14 212 22 214 34Q206 120 214 206C212 218 204 226 192 226H48C36 226 28 218 26 206Q34 120 26 34C28 22 36 14 48 14Z',
  walk: 'M120 16H208Q224 16 224 32V208Q224 224 208 224H32Q16 224 16 208V32Q16 16 32 16Z',
};
const THREAD = { count: '#f2622e', area: '#f3c54b', high: '#8fc7de', season: '#f0a58a', kind: '#a9cf93', day: '#e8b04a', bridge: '#c98a4e', walk: '#e9d3b4' };
const MARKS = {
  house: '<path d="M0-24-28 1h8v23h40V1h8z"/>',
  peak: '<path d="M-34 22-8-22 4-3 11-13 34 22z"/>',
  wave: '<path d="M-32-6q8-12 16 0t16 0 16 0 16 0M-32 12q8-12 16 0t16 0 16 0 16 0" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>',
  snow: '<path d="M0-26V26M-22.5-13 22.5 13M-22.5 13 22.5-13M-7-22 0-15 7-22M-7 22 0 15 7 22" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  sun: '<circle r="12"/><path d="M0-27v7M0 20v7M-27 0h7M20 0h7M-19-19l5 5M14 14l5 5M-19 19l5-5M14-14l5-5" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>',
  star: '<path d="M0-27 7.5-9.5 26-8 12 4.5 16.5 23 0 13-16.5 23-12 4.5-26-8-7.5-9.5z"/>',
  pen: '<path d="M-24 24-19 7 12-24 24-12-7 19z"/>',
  bridge: '<path d="M-32 12H32M-18 24V-20M18 24V-20M-32-4-18-20Q0 14 18-20L32-4" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
  boot: '<path d="M-20-25H3V-9Q4-1 14 1L23 4Q28 6 28 12V15H-20ZM-22 18H29V25H12V22H-6V25H-22Z"/>',
  loop: '<path d="M20-13A24 24 0 1 0 24 3" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M8-9 27-6 26-26z"/>',
  leaf: '<path d="M-22 22Q-30-22 26-26 26 24-14 18L-20 27-26 24Q-10 0 10-10-12-4-22 22Z"/>',
  flag: '<path d="M-18-26h6v52h-6zM-9-24H24L14-10 24 4H-9z"/>',
};

// Where there is no hut to show, a small picture in the same flat colours, 240 by 240. The middle and the name cover much of it.
const fern = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})" stroke="${c}" stroke-width="5" stroke-linecap="round" fill="none"><path d="M0 0V-52" stroke-width="8"/><path d="M0-52Q-22-74-46-52M0-52Q22-74 46-52M0-52Q-16-86-36-82M0-52Q16-86 36-82M0-52Q-26-52-36-30M0-52Q26-52 36-30"/></g>`;
const SCENES = {
  swing: '<rect width="240" height="240" fill="#bfe0de"/><path d="M0 60 46 34 84 70 0 130ZM240 50 196 30 150 74 240 134Z" fill="#7fa878"/><path d="M0 92 70 62 92 240H0ZM240 88 172 60 148 240H240Z" fill="#2f6b4d"/><path d="M92 240Q104 170 88 132H152Q138 176 148 240Z" fill="#3b93b5"/><path d="M36 146V54M204 146V54" stroke="#5a3820" stroke-width="10"/><path d="M0 84 36 56Q120 150 204 56L240 84" fill="none" stroke="#3a2a1c" stroke-width="4"/><path d="M0 142H36Q120 162 204 142H240" fill="none" stroke="#a0683a" stroke-width="9"/><path d="M62 82V146M90 98V151M120 104V153M150 98V151M178 82V146" stroke="#3a2a1c" stroke-width="2.5"/>',
  gorge: '<rect width="240" height="240" fill="#f3c9a0"/><path d="M0 40H78L92 240H0ZM240 40H162L148 240H240Z" fill="#6b5a4a"/><path d="M0 40H78L82 92 40 120 0 108ZM240 40H162L158 92 200 120 240 108Z" fill="#3f7d57"/><path d="M92 240 88 184H152L148 240Z" fill="#2d86a3"/><path d="M98 206H132M112 222H142" stroke="#a9dbe6" stroke-width="5" stroke-linecap="round"/><path d="M70 44Q120 74 170 44M70 62Q120 104 170 62" fill="none" stroke="#3a2a1c" stroke-width="4"/><path d="M84 52V72M102 58V80M120 60V83M138 58V80M156 52V72" stroke="#3a2a1c" stroke-width="2.5"/>',
  lake: '<rect width="240" height="240" fill="#f3c9a0"/><circle cx="184" cy="54" r="19" fill="#fdf0cf"/><path d="M0 92 38 60 70 88 108 52 150 92 190 70 240 100V150H0Z" fill="#7da7a0"/><path d="M0 118Q36 88 74 108T150 112 240 96V160H0Z" fill="#2f6b4d"/><path d="M0 140H240V240H0Z" fill="#3b93b5"/><path d="M0 204H88M130 212H240M36 224H150" stroke="#a9dbe6" stroke-width="5" stroke-linecap="round"/>',
  coast: '<rect width="240" height="240" fill="#a8d8e2"/><path d="M240 62 198 74 172 104 158 142H240Z" fill="#2f6b4d"/><path d="M198 74 172 104 158 142H186Z" fill="#d9b382"/><path d="M0 118H240V240H0Z" fill="#2d86a3"/><path d="M0 206Q60 190 120 206T240 200V240H0Z" fill="#f1deb0"/><path d="M0 203Q60 187 120 203T240 197" fill="none" stroke="#fff" stroke-width="6"/><path d="M20 150Q26 104 44 78" stroke="#4b3324" stroke-width="8" fill="none"/><g fill="#c8372b"><circle cx="22" cy="80" r="23"/><circle cx="52" cy="66" r="25"/><circle cx="60" cy="94" r="17"/></g><path d="M8 94Q34 108 74 100" stroke="#2f6b4d" stroke-width="9" fill="none"/>',
  bush: `<rect width="240" height="240" fill="#e9d79b"/><path d="M0 74Q30 40 62 62T122 46 184 58 240 46V240H0Z" fill="#7fa878"/><path d="M0 112Q40 84 80 106T170 98 240 104V240H0Z" fill="#3f7d57"/>${fern(42, 156, 0.95, '#1d4a35')}${fern(200, 150, 1.05, '#1d4a35')}<path d="M0 186H240V240H0Z" fill="#1d4a35"/><path d="M84 240Q104 214 150 204 170 199 160 186H184Q196 204 172 214 146 224 146 240Z" fill="#e9c98d"/>`,
  tops: '<rect width="240" height="240" fill="#8fc7de"/><path d="M0 100 34 62 58 84 96 34 128 74 158 44 204 90 240 66V240H0Z" fill="#5d8296"/><path d="M96 34 80 56 92 62 102 54 112 60ZM158 44 145 57 156 64 168 58Z" fill="#fff"/><path d="M0 142 52 104 104 136 170 100 240 140V240H0Z" fill="#8a8f4e"/><path d="M0 190Q70 176 130 188T240 180V240H0Z" fill="#d8b25c"/><path d="M70 240Q96 216 134 210T182 186" stroke="#f8edd3" stroke-width="9" fill="none"/>',
  seasons: [['#a8d8e2', '#3f8f56', '#7bb26a'], ['#f3c9a0', '#d8742c', '#c9973f'], ['#c9d6de', '#eef4f6', '#ffffff'], ['#f2d9dc', '#e79ab0', '#9ccb7c']].map(([sky, tree, ground], i) => `<g transform="translate(${i * 60} 0)"><rect width="60.5" height="240" fill="${sky}"/><rect y="150" width="60.5" height="90" fill="${ground}"/><path d="M30 156V96" stroke="#4b3324" stroke-width="7"/><circle cx="30" cy="${i % 3 ? 56 : 92}" r="25" fill="${tree}"/><path d="M30 100V${i % 3 ? 56 : 92}" stroke="#4b3324" stroke-width="5"/></g>`).join(''),
};
const picture = (b) => {
  if (b.scene) return SCENES[b.scene];
  const poster = b.art.startsWith('posters');
  return `<image href="${esc(`${ART}${b.art}.webp`)}" width="${poster ? 240 : 332}" height="${poster ? 372 : 240}" x="${poster ? 0 : -46}" y="${poster ? -70 : -12}" preserveAspectRatio="xMidYMid slice"/>`;
};

function markOf(mark, x, y, colour) {
  if (MARKS[mark]) return `<g transform="translate(${x} ${y})" fill="${colour}" color="${colour}">${MARKS[mark]}</g>`;
  const size = mark.length > 3 ? 54 : mark.length > 2 ? 64 : 76;
  return `<text x="${x}" y="${y + size * 0.36}" ${FONT} font-size="${size}" fill="${colour}" text-anchor="middle">${esc(mark)}</text>`;
}

/** b is a badge from badges.js. */
export function patchSvg(b) {
  const done = b.have >= b.need, shape = SHAPES[b.family], id = `p-${b.id}`, f = b.need ? b.have / b.need : 0;
  const thread = THREAD[b.family], wide = { high: 152, area: 156, count: 166, kind: 150, day: 158, bridge: 170 }[b.family] ?? 184, { lines, size } = fitName(b.name, wide, 32);
  const top = b.family === 'area' ? 138 : 144, x = 120, two = lines.length > 1, tall = two ? size * 1.8 + 14 : size + 16;
  const words = lines.map((l, i) => `<text x="${x}" y="${(top + 5 + size * (0.88 + i * 0.9)).toFixed(1)}" font-size="${size.toFixed(1)}">${esc(l)}</text>`).join('');
  const bare = done && b.id.startsWith('all-'); // a finished area shows its poster with nothing over it
  const colour = done ? '#14281f' : 'currentColor';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="${esc(b.name)}, ${done ? 'earned' : esc(b.say)}" class="patch${done ? ' got' : ''}">
    <defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs>
    ${done ? `<g clip-path="url(#${id})"><rect width="240" height="240" fill="#5f8f8a"/>${picture(b)}
      <rect y="${top}" width="240" height="${tall.toFixed(1)}" fill="#f8edd3"/><path d="M0 ${top + 4}H240M0 ${(top + tall - 4).toFixed(1)}H240" stroke="#14281f" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="6 4"/></g>
      ${bare ? '' : `<circle cx="${x}" cy="88" r="46" fill="#f8edd3"/><circle cx="${x}" cy="88" r="41" fill="none" stroke="#14281f" stroke-opacity=".45" stroke-width="1.6" stroke-dasharray="6 4"/>`}`
    : `<path d="${shape}" fill="currentColor" fill-opacity=".07"/>`}
    <g${done ? '' : ' opacity=".62"'}>${bare ? '' : markOf(b.mark, x, 88, colour)}<g ${FONT} fill="${colour}" text-anchor="middle">${words}</g></g>
    <path d="${shape}" fill="none" stroke="${done ? thread : 'currentColor'}" ${done ? '' : 'stroke-opacity=".22"'} stroke-width="11"/>
    ${!done && f > 0 ? `<path class="sewn" d="${shape}" fill="none" stroke="${thread}" stroke-width="11" pathLength="100" stroke-dasharray="${(f * 100).toFixed(1)} 101"/>` : ''}
    ${done ? `<path d="${shape}" fill="none" stroke="#14281f" stroke-opacity=".3" stroke-width="11" stroke-dasharray="1.6 3.4"/>` : ''}</svg>`;
}
