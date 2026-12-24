// A postage-style stamp for each hut: its own painting in a perforated frame, cancelled in hut orange once it is bagged.
import regions from '../data/regions.json' with { type: 'json' };
import { ART, paintingOf } from './moods.js';

export { ART };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const FONT = "font-family=\"'Barlow Condensed','Arial Narrow',sans-serif\"";
const rangeName = (id) => regions.find((r) => r.id === id)?.name ?? '';

// The paper's edge: 13 bites out of each side.
export const EDGE = (() => {
  const n = 13, step = 224 / n, bite = 4.6, flat = (step - bite * 2) / 2;
  const side = (dx, dy) => Array.from({ length: n }, () => `l${(dx * flat).toFixed(2)} ${(dy * flat).toFixed(2)}`
    + `a${bite} ${bite} 0 0 0 ${(dx * bite * 2).toFixed(2)} ${(dy * bite * 2).toFixed(2)}l${(dx * flat).toFixed(2)} ${(dy * flat).toFixed(2)}`).join('');
  return `M8 8${side(1, 0)}${side(0, 1)}${side(-1, 0)}${side(0, -1)}Z`;
})();

/** Splits a long name over two lines and picks the biggest type that fits. */
export function fitName(name, width = 192, big = 31) {
  const size = (s) => Math.min(big, width / (s.length * 0.435));
  if (size(name) >= 23) return { lines: [name], size: size(name) };
  const words = name.split(' ');
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const s = Math.min(21, size(lines[0]), size(lines[1]));
    if (!best || s > best.size) best = { lines, size: s };
  }
  return best ?? { lines: [name], size: size(name) };
}
function nameText(hut, fill) {
  const { lines, size } = fitName(hut.name);
  const one = lines.length === 1;
  const y = one ? 199 : 184;
  return `<g ${FONT} fill="${fill}" text-anchor="middle"><g font-weight="700" font-size="${size.toFixed(1)}">${lines.map((l, i) => `<text x="120" y="${(y + i * size * 0.9).toFixed(1)}">${esc(l)}</text>`).join('')}</g>`
    + `<text x="120" y="${one ? 220 : 221.5}" font-size="14" font-weight="600">${esc(rangeName(hut.region))}, ${hut.alt.toLocaleString('en-NZ')} m</text></g>`;
}
export const HOUSE = 'M0-17-20 1h6v16h28V1h6z';
function postmark(date) {
  const d = /^\d{4}-\d\d-\d\d$/.test(date) ? new Date(`${date}T12:00`) : null;
  const ink = '#2a0d02';
  const inner = d
    ? `<g ${FONT} fill="${ink}" font-weight="700" text-anchor="middle"><text y="-3" font-size="22">${d.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' })}</text><text y="17" font-size="20">${d.getFullYear()}</text></g>`
    : `<path d="${HOUSE}" fill="${ink}"/>`;
  return `<g transform="translate(198 41) rotate(-11) scale(.82)"><circle r="36" fill="#f2622e"/><circle r="31.5" fill="none" stroke="${ink}" stroke-width="1.6"/>${inner}</g>`;
}

export function stampSvg(hut, { bagged = true, date = '', mood } = {}) {
  const open = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240" role="img" aria-label="${esc(hut.name)}, ${bagged ? 'bagged' : 'not bagged'}">`;
  if (!bagged) {
    return `${open}<path d="${EDGE}" fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="1.6"/>
      <g fill="none" stroke="currentColor" stroke-opacity=".5" stroke-width="2" stroke-linejoin="round"><rect x="20" y="20" width="200" height="145" stroke-dasharray="5 5"/><path transform="translate(120 94) scale(1.9)" stroke-width="1.3" d="${HOUSE}"/></g>${nameText(hut, 'currentColor')}</svg>`;
  }
  // A hut that has no painting yet gets a plain picture of a house.
  const picture = hut.art === false
    ? `<rect x="20" y="20" width="200" height="145" fill="#b9c4a4"/><path transform="translate(120 100) scale(2.4)" d="${HOUSE}" fill="#14281f"/>`
    : `<image href="${esc(paintingOf(hut, mood))}" data-hut="${esc(hut.id)}" data-alt="${hut.alt}" x="20" y="20" width="200" height="145" preserveAspectRatio="xMidYMid slice"/>`;
  return `${open}<path d="${EDGE}" fill="#f8edd3" stroke="#cdb98c" stroke-width="1"/>
    ${picture}
    ${nameText(hut, '#14281f')}${postmark(date)}</svg>`;
}
