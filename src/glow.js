// The plan that is open, glowing on both maps, with arrows that run the way it is walked and a light that goes from its start to its finish.
// The maps draw the still line themselves. What moves is on a canvas of its own over the map, so that the map under it is not drawn again.
import { distance } from './geo.js';
import { still } from './low.js';

export const BLANK = '#e8ecef'; // a stretch with no known track: only dots, in no colour that a way has
export const GLOW = '#ff1b8d', EDGE = '#7a0040'; // a pink that no ground, track or layer of either map has, and the rim of an arrow
const STEP = 120; // metres: the most between two points, so that the line follows the ground of the 3D map
const HEAL = 200; // metres: a break this short in a stretch walked both ways is only where two pieces of track were cut
const GAP = 58, SIDE = 8.5, SIZE = 6.5, TAIL = 80; // pixels: between arrows, how far left of the line they keep where it is walked both ways, how large they are, and the length of the light's tail
const BEAT = 1700, TICK = 30, REST = 1; // ms for an arrow to reach the place of the next, ms between pictures, and seconds the light waits at the finish

/**
 * A walk as one line, in the order it is walked. legs: [{ from, to, way }] as for showPlan.
 * Gives { pts: [[lat, lon]], far, both, again, long }: far is the metres to each point, and the others are for the piece that ends at it:
 * whether it is also walked the other way, whether it has been walked this way before, and, in `none`, whether no track is known there.
 */
export function oneWalk(legs) {
  const pts = [], both = [], again = [], far = [], none = [], blank = new Set(); // blank: the ends of straight lines
  const straight = (from, to) => { const line = [[from.lat, from.lon], [to.lat, to.lon]]; blank.add(line[1]); return line; };
  const line = legs.flatMap(({ from, to, way }) => (way ? way.parts.flatMap((p) => p.points) : from && to ? straight(from, to) : [])).filter((p, i, all) => !i || p[0] !== all[i - 1][0] || p[1] !== all[i - 1][1]);
  const name = (p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`, names = line.map(name), all = new Set(names.slice(1).map((n, i) => `${names[i]}>${n}`)), been = new Set();
  line.forEach((p, i) => {
    if (!i) { pts.push([p[0], p[1]]); far.push(0); both.push(false); again.push(false); none.push(false); return; }
    const a = line[i - 1], m = distance(a[0], a[1], p[0], p[1]), n = Math.max(1, Math.ceil(m / STEP)), key = `${names[i - 1]}>${names[i]}`, two = all.has(`${names[i]}>${names[i - 1]}`), old = been.has(key), start = far.at(-1);
    been.add(key);
    for (let k = 1; k <= n; k++) { pts.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); far.push(start + m * k / n); both.push(two); again.push(old); none.push(blank.has(p)); }
  });
  for (let i = 1, last = 0; i < pts.length; i++) if (both[i]) { if (last && last < i - 1 && far[i - 1] - far[last] < HEAL) both.fill(true, last, i); last = i; }
  return { pts, far, both, again, none, long: far.at(-1) ?? 0 };
}
/** The distance between arrows on the ground, in metres. It only ever doubles or halves, so they stay put as the map moves. */
export const spacing = (mpp) => 2 ** Math.round(Math.log2(GAP * mpp));
/** The first point at or past a distance along the walk. */
export function pointAt(far, d) {
  let a = 0, b = far.length - 1;
  while (a < b) { const m = (a + b) >> 1; if (far[m] < d) a = m + 1; else b = m; }
  return Math.max(1, a);
}

let spark = null;
/** The light's glow, drawn once. */
function glowing() {
  if (spark) return spark;
  spark = document.createElement('canvas');
  spark.width = spark.height = 96;
  const c = spark.getContext('2d'), g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
  for (const [at, colour] of [[0, '#fff'], [0.2, '#fff'], [0.34, '#fff27acc'], [0.6, '#ff5fae66'], [1, '#ff1b8d00']]) g.addColorStop(at, colour);
  c.fillStyle = g; c.fillRect(0, 0, 96, 96);
  return spark;
}

/**
 * place(pts, xy) puts each point on the canvas, as x and y in turn, with NaN for one that can't be seen, and gives how many metres
 * a pixel is. It is only called again after moved(). size() is the canvas's [width, height].
 */
export function createGlow({ canvas, size, place }) {
  const ctx = canvas.getContext('2d');
  let walk = null, key = '', xy = null, mpp = 1, placed = false, drawn = false, before = 0, run = 0, head = 0, w = 0, h = 0;
  canvas.style.pointerEvents = 'none';
  canvas.setAttribute('aria-hidden', 'true');

  const moves = () => document.documentElement.dataset.glow !== 'off' && !still();
  function set(legs) {
    const next = legs.length ? oneWalk(legs) : null, now = next?.long ? `${next.long}|${next.pts[0]}|${next.pts.at(-1)}` : '';
    walk = now ? next : null;
    xy = walk && new Float32Array(walk.pts.length * 2);
    if (now !== key) { key = now; head = 0; } // the same plan drawn again carries on from where it was
    moved();
  }
  function moved() { placed = drawn = false; }
  /** Where the walk is at a distance along it: writes x and y, or gives false when that can't be seen. */
  const spot = { x: 0, y: 0, i: 0 };
  function find(d) {
    const { far } = walk, i = spot.i = pointAt(far, d), f = far[i] > far[i - 1] ? Math.max(0, Math.min(1, (d - far[i - 1]) / (far[i] - far[i - 1]))) : 0;
    spot.x = xy[i * 2 - 2] + (xy[i * 2] - xy[i * 2 - 2]) * f; spot.y = xy[i * 2 - 1] + (xy[i * 2 + 1] - xy[i * 2 - 1]) * f;
    return spot.x > -30 && spot.y > -30 && spot.x < w + 30 && spot.y < h + 30; // not so for NaN
  }
  /** The same, with the way it is heading, and moved over to the left where the walk comes back this way. */
  function heading(d) {
    if (!find(d) || walk.none[spot.i]) return null; // no arrows or light where there is no track to follow
    const { x, y, i } = spot, near = 7 * mpp;
    find(Math.max(0, d - near)); const ax = spot.x, ay = spot.y;
    find(Math.min(walk.long, d + near));
    const long = Math.hypot(spot.x - ax, spot.y - ay);
    if (!(long > 1)) return null; // it turns round here
    const ux = (spot.x - ax) / long, uy = (spot.y - ay) / long, side = walk.both[i] ? SIDE : 0;
    return { x: x + uy * side, y: y - ux * side, ux, uy, i };
  }
  function draw() {
    const [cw, ch] = size(), dot = Math.min(devicePixelRatio, 2);
    if (canvas.width !== Math.round(cw * dot) || canvas.height !== Math.round(ch * dot)) { canvas.width = Math.round(cw * dot); canvas.height = Math.round(ch * dot); canvas.style.width = `${cw}px`; canvas.style.height = `${ch}px`; }
    w = cw; h = ch;
    ctx.setTransform(dot, 0, 0, dot, 0, 0);
    ctx.clearRect(0, 0, w, h);
    drawn = true;
    if (!walk) return;
    if (!placed) { mpp = place(walk.pts, xy); placed = true; }
    // Arrows.
    const gap = Math.min(spacing(mpp), walk.long), s = SIZE;
    ctx.beginPath();
    let lx = -1e9, ly = 0;
    for (let d = gap * (moves() ? run : 0.5); d < walk.long; d += gap) {
      const a = heading(d);
      if (!a || walk.again[a.i] || Math.hypot(a.x - lx, a.y - ly) < GAP * 0.35) continue; // far off on the 3D map they would run together
      const { x, y, ux, uy } = a;
      lx = x; ly = y;
      ctx.moveTo(x + ux * s * 1.25, y + uy * s * 1.25);
      ctx.lineTo(x - ux * s - uy * s, y - uy * s + ux * s);
      ctx.lineTo(x - ux * s * 0.45, y - uy * s * 0.45);
      ctx.lineTo(x - ux * s + uy * s, y - uy * s - ux * s);
      ctx.closePath();
    }
    ctx.lineJoin = 'round';
    ctx.strokeStyle = EDGE; ctx.lineWidth = 3.5; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.fill();
    // The light, with its tail.
    if (!moves() || head > walk.long) return;
    for (let k = 10; k >= 0; k--) {
      const d = head - k * TAIL * mpp / 10, a = d >= 0 && heading(d);
      if (!a) continue;
      const r = 30 * (1 - k / 13);
      ctx.globalAlpha = k ? 0.4 * (1 - k / 11) : 1;
      ctx.drawImage(glowing(), a.x - r, a.y - r, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
  return {
    set, moved,
    get on() { return !!walk; },
    get moves() { return !!walk && moves(); },
    /** Call as often as the screen is drawn. It draws only when something has changed, and at once after moved(). */
    tick(now) {
      if (!walk) { if (!drawn) draw(); return; }
      if (drawn && (!moves() || now - before < TICK)) return;
      const dt = Math.min(100, now - before);
      if (moves()) {
        run = (run + dt / BEAT) % 1;
        const secs = Math.max(6, Math.min(24, walk.long / mpp / 240)); // for the whole walk
        head += walk.long / secs * dt / 1000;
        if (head > walk.long * (1 + REST / secs)) head = 0;
      }
      before = now;
      draw();
    },
  };
}
