// The small key on the maps while a plan's lines are on them: what solid, dashed and dotted parts are, and which come from NZ Route Guides.
import { BLANK, GLOW } from './glow.js';
import { isUnofficial } from './network.js';

/** The edge of a plan's line where it follows NZ Route Guides, near the blue-green their routes have on the maps. Other parts have a white one. */
export const AQUA = '#35e0cf';
const SORTS = { formed: 'Formed track', route: 'Rougher route, often unmarked', guide: 'NZ Route Guides, not an official track', other: 'Other unofficial route', none: 'No known track, don\'t follow' };

/** What a part of a way is: formed, route, guide or other. find(id) gives a guided route: only those with a page on Route Guides are theirs, not a file someone added or a join this site drew. */
export function sortOf(p, find) {
  if (p.guided) return find(p.guided)?.src ? 'guide' : 'other';
  if (p.edge?.kind === 'guide' && !p.edge.hop) return 'guide';
  return p.unofficial || isUnofficial(p.edge?.kind) ? 'other' : p.formed ? 'formed' : 'route';
}
/** Marks the parts that follow Route Guides, for the maps to draw. A hop of a few metres between two lines looks like the part before it. */
export function markGuides(legs, find) {
  for (const { way } of legs) {
    let before = false;
    for (const p of way?.parts ?? []) before = p.guides = p.edge?.hop ? before : sortOf(p, find) === 'guide';
  }
  return legs;
}
/** The sorts of line some legs have, in the order of the key. */
export function sortsIn(legs, find) {
  const has = new Set(legs.flatMap(({ way }) => (way ? way.parts.filter((p) => !p.edge?.hop).map((p) => sortOf(p, find)) : ['none'])));
  return Object.keys(SORTS).filter((k) => has.has(k));
}
const DASH = { formed: '', route: '9 6', guide: '3 6', other: '3 6', none: '0.1 7' };
const swatch = (k, colour) => `<svg viewBox="0 0 44 14" aria-hidden="true">${k === 'none' ? '' : `<path d="M3 7h38" stroke="${k === 'guide' ? AQUA : '#fff'}" stroke-width="10"/>`}<path d="M4 7h36" stroke="${k === 'none' ? BLANK : colour}" stroke-width="${k === 'none' ? 4 : 5.5}"${DASH[k] && ` stroke-dasharray="${DASH[k]}"`}${k === 'none' ? ' stroke-linecap="round"' : ''}/></svg>`;

const KEY = 'mapkey';
/** box: its place on the page. A tap folds it to one word, which is remembered on this device. */
export function createMapKey(box, find) {
  let open = true, drawn = '';
  try { open = localStorage.getItem(KEY) !== 'shut'; } catch { /* storage blocked */ }
  let list = [], colour = GLOW;
  function draw() {
    box.hidden = !list.some((k) => k !== 'formed'); // all solid needs no telling
    const html = box.hidden ? '' : `<button aria-expanded="${open}"><b>Key</b>${open ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' : ''}</button>${open ? `<ul>${list.map((k) => `<li>${swatch(k, colour)}<span>${SORTS[k]}</span></li>`).join('')}</ul>` : ''}`;
    if (html !== drawn) box.innerHTML = drawn = html;
  }
  box.addEventListener('click', (e) => {
    if (!e.target.closest('button')) return;
    open = !open;
    try { localStorage.setItem(KEY, open ? 'open' : 'shut'); } catch { /* storage blocked */ }
    draw();
    box.querySelector('button').focus();
  });
  /** The legs on the maps now, or none. The key is in the colour of the first of them. */
  return (legs) => { list = sortsIn(legs, find); colour = legs.find((l) => l.tint)?.tint ?? GLOW; draw(); };
}
