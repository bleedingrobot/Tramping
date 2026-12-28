// The sums behind turning the topo map. Angles are radians clockwise, as a turned map looks on the screen, where y goes down.

/** A point turned about 0, 0. */
export const around = (x, y, by) => { const c = Math.cos(by), s = Math.sin(by); return [x * c - y * s, x * s + y * c]; };
/** The same angle, from -π to π. */
export const near = (a) => { const b = Math.atan2(Math.sin(a), Math.cos(a)); return Math.abs(b) < 1e-9 ? 0 : b; };
/** How many px larger on each side a box must be to fill a w by h screen when it is turned by an angle, or by any angle if there is none given. */
export function roomy(w, h, by = null) {
  const c = Math.abs(Math.cos(by)), s = Math.abs(Math.sin(by)), all = Math.hypot(w, h);
  return (by === null ? [all - w, all - h] : [w * c + h * s - w, w * s + h * c - h]).map((more) => Math.ceil(more / 2));
}
/**
 * Where to put a map so that some places fill a room, [left, top, right, bottom] on a w by h screen. points are [x, y] at zoom 0.
 * Gives the zoom, down to the nearest step, and the point at zoom 0 for the middle of the screen.
 */
export function fit(points, [l, t, r, b], [w, h], by, { most, least, step }) {
  const at = points.map(([x, y]) => around(x, y, by)), xs = at.map((p) => p[0]), ys = at.map((p) => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const scale = Math.min(Math.max(1, r - l) / (x1 - x0), Math.max(1, b - t) / (y1 - y0));
  const zoom = Math.max(least, Math.min(most, Math.floor(Math.log2(scale) / step + 1e-6) * step)), k = 2 ** zoom;
  return { zoom, middle: around((x0 + x1) / 2 + (w / 2 - (l + r) / 2) / k, (y0 + y1) / 2 + (h / 2 - (t + b) / 2) / k, -by) };
}
