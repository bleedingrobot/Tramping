// The names of rivers, lakes and the sea, written along the water as on a printed map.
// src/data/waters.json is baked by scripts/waters.py, which says what each number is. The 3D map writes its roads' names the same way.
import { steady } from './steady.js';

export const AGAIN = 260; // pixels between two places where one river's name shows
const TIGHT = 3; // pixels: how much more room a name needs to go up than to stay up
const LONGEST = 20; // letters on a line of a lake's or the sea's name, before it goes on under itself

/** The places for one name along its river or road. */
const alongside = ([name, km, ...at], kind) => Array.from({ length: at.length / 3 }, (_, n) => n * 3).map((i) => ({ name, kind, km, lat: (at[i] + (i && at[0])) / 1e4, lon: (at[i + 1] + (i && at[1])) / 1e4, turn: at[i + 2] }));
/** The same for the roads of one area, from the "names" that scripts/roadnames.py bakes. They only show on that area's map, which draws those roads. */
export const roadNames = (region, names = []) => names.flatMap((n) => alongside(n, 'road')).map((w) => Object.assign(w, { region }));
/** Whether a name lies along a line, and so stays on one line itself. */
const slanted = (w) => w.kind === 'river' || w.kind === 'road';

/** Every place a name can go: { name, kind, km, lat, lon, turn }, where turn is null for a name that lies flat. */
export function unpack({ rivers, lakes, sea }) {
  const out = rivers.flatMap((r) => alongside(r, 'river'));
  for (const [kind, list] of [['lake', lakes], ['sea', sea]]) for (const [name, km, ...at] of list) for (let i = 0; i < at.length; i += 2) out.push({ name, kind, km, lat: (at[i] + (i && at[0])) / 1e4, lon: (at[i + 1] + (i && at[1])) / 1e4, turn: null });
  return out;
}
/** How far off, in metres, a name can be read from: big water from a long way, a side stream or a road only from close by. */
export const reach = ({ kind, km }) => (kind === 'river' ? 5000 + km * 1200 : kind === 'road' ? 9000 + Math.min(km, 30) * 300 : kind === 'lake' ? 5000 + km * 24000 : km * 7000);

/** The lines a name is written on. A river's stays on one, to lie along the water. */
export function linesOf({ name, kind }) {
  if (slanted({ kind })) return [name];
  const lines = [], halves = name.split(' / ');
  halves.forEach((half, i) => {
    let line = '';
    for (const word of half.split(' ')) { if (line && line.length + word.length >= LONGEST) { lines.push(line); line = word; } else line = line ? `${line} ${word}` : word; }
    lines.push(i < halves.length - 1 ? `${line} /` : line);
  });
  return lines;
}
/** A turn in degrees that keeps words the right way up. */
export const upright = (deg) => { const d = ((deg % 180) + 180) % 180; return d > 90 ? d - 180 : d; };

/** What a name covers on the screen, as [left, top, right, bottom, null] boxes: a slanted one as a row of small ones. */
export function boxesOf(w, x, y, deg) {
  const lines = w.lines ??= linesOf(w), size = slanted(w) ? 7 : w.kind === 'lake' ? 7.4 : 9.4;
  const half = Math.max(...lines.map((l) => l.length)) * size / 2 + 3;
  if (!slanted(w)) { const h = lines.length * 8.5 + 2; return [[x - half, y - h, x + half, y + h, null]]; }
  const a = deg * Math.PI / 180, n = Math.max(1, Math.ceil(half / 9)), out = [];
  for (let i = 0; i <= n; i++) { const t = -half + 9 + (2 * half - 18) * i / n, bx = x + Math.cos(a) * t, by = y + Math.sin(a) * t; out.push([bx - 9, by - 9, bx + 9, by + 9, null]); }
  return out;
}
/** The same, for the name lifted off the line of its river so that both can be seen. */
export const beside = (deg, off = 10) => { const a = deg * Math.PI / 180; return { dx: Math.sin(a) * off, dy: -Math.cos(a) * off }; };

/**
 * Which names go up. list holds { w, x, y, deg, d, state }: a name, where it falls on the screen, how it slants and how far off it is.
 * boxes is what is already there, and gets theirs too. `inside` is the part of the screen to keep to, and most how many there may be.
 */
export function choose(list, boxes, { inside, most, now, taken = new Set(), clear = () => true }) {
  const up = [], score = (c) => c.d / reach(c.w) * (c.state.on ? 0.8 : 1);
  const hits = (b, room) => boxes.some((o) => b[0] - room < o[2] && b[2] + room > o[0] && b[1] - room < o[3] && b[3] + room > o[1]);
  for (const c of [...list].sort((a, b) => score(a) - score(b))) {
    const { dx, dy } = c.w.turn === null ? { dx: 0, dy: -14 - 8.5 * (c.w.lines ??= linesOf(c.w)).length } : beside(c.deg);
    // On one side of the river or the other, or for a lake on it, above it or below it. One that is up stays where it was while it can.
    const sides = c.w.turn === null ? [0, 1, -1] : [1, -1];
    if (c.state.side !== undefined) sides.sort((a, b) => (b === c.state.side) - (a === c.state.side));
    for (const side of sides) if (!up.includes(c)) tryAt(c, side, c.x + dx * side, c.y + dy * side, side === sides.at(-1));
  }
  function tryAt(c, side, x, y, last) {
    const own = boxesOf(c.w, x, y, c.deg);
    const fits = (room) => up.length < most && !taken.has(c.w.name) && own.every((b) => b[0] >= inside[0] && b[1] >= inside[1] && b[2] <= inside[2] && b[3] <= inside[3] && !hits(b, room))
      && up.every((u) => u.w.name !== c.w.name || Math.hypot(u.x - c.x, u.y - c.y) > AGAIN) && clear(c);
    if (!last && !fits(c.state.on ? 0 : TIGHT)) return; // the other side may do
    if (steady(c.state, (room) => fits(Math.min(room, TIGHT)), now)) { boxes.push(...own); up.push(c); Object.assign(c, { x, y }); c.state.side = side; }
  }
  return up;
}

/** The name as an element. Only a picture of a name: it takes no taps, so the map under it can be moved. */
export function write(w) {
  const el = document.createElement('div');
  el.className = `wname ${w.kind}`;
  el.setAttribute('aria-hidden', 'true');
  const words = document.createElement('span');
  for (const l of w.lines ??= linesOf(w)) { if (words.childNodes.length) words.append(document.createElement('br')); words.append(l); }
  el.append(words);
  return el;
}
export const slant = (el, deg) => { el.firstChild.style.transform = `translate(-50%,-50%) rotate(${deg.toFixed(1)}deg)`; };

export function createWaters({ look, show }) {
  let list = null, asked = null;
  const drawMarks = () => show('setWaters', look.waters && list ? list : []);
  /** Loads the names once. Never throws: the maps do without them. */
  const load = () => (asked ??= import('./data/waters.json').then((d) => { list = unpack(d.default); drawMarks(); }).catch(() => { asked = null; }));
  return { load, drawMarks };
}
