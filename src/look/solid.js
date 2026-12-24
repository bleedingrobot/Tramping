// A range you can hold: the ground as a solid block for a 3D printer (STL, millimetres), with a small house on each bagged hut.
import { toWorld } from '../geo.js';

export const LONG = 180; // millimetres along the longest side
const FINE = 340; // squares along that side: about half a millimetre each
const BASE = 3, TALLER = 2.5; // plate under sea level, and how much heights are stretched

/** Triangles, nine numbers each, wound to face outwards. */
export function solid(region, grid, huts) {
  const { data, w, h } = grid, scale = LONG / Math.max(region.sx, region.sz), X = region.sx * scale, Y = region.sz * scale;
  const nx = Math.min(w - 1, Math.round(X / LONG * FINE)), ny = Math.min(h - 1, Math.round(Y / LONG * FINE));
  const height = (u, v) => { // u and v run 0 to 1 from the north-west
    const x = Math.min(w - 1.001, u * (w - 1)), y = Math.min(h - 1.001, v * (h - 1)), c = x | 0, r = y | 0, fu = x - c, fv = y - r, i = r * w + c;
    const m = (data[i] * (1 - fu) + data[i + 1] * fu) * (1 - fv) + (data[i + w] * (1 - fu) + data[i + w + 1] * fu) * fv;
    return BASE + Math.max(0, m) * scale * TALLER;
  };
  const out = [], tri = (a, b, c) => out.push(...a, ...b, ...c), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
  const top = Array.from({ length: ny + 1 }, (_, r) => Array.from({ length: nx + 1 }, (_, c) => [c / nx * X, (1 - r / ny) * Y, height(c / nx, r / ny)]));
  const low = (p) => [p[0], p[1], 0], middle = [X / 2, Y / 2, 0];
  for (let r = 0; r < ny; r++) for (let c = 0; c < nx; c++) quad(top[r + 1][c], top[r + 1][c + 1], top[r][c + 1], top[r][c]);
  const rim = [...top[ny].slice(0, nx), ...top.map((row) => row[nx]).reverse().slice(0, ny), ...top[0].slice(1).reverse(), ...top.map((row) => row[0]).slice(0, ny)]; // anticlockwise from the south-west
  rim.forEach((p, i) => { const q = rim[(i + 1) % rim.length]; quad(low(p), low(q), q, p); tri(low(q), low(p), middle); });
  for (const hut of huts) house(hut);

  function house(hut) { // its own closed shape, sunk into the hill, which slicers join up
    const p = toWorld(region, hut.lat, hut.lon), u = p.x / region.sx + 0.5, v = p.z / region.sz + 0.5, x = u * X, y = (1 - v) * Y, a = 1.5, b = 1.15;
    if (u < 0.01 || v < 0.01 || u > 0.99 || v > 0.99) return;
    const ground = [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((j) => height(Math.min(1, Math.max(0, u + i * a / X)), Math.min(1, Math.max(0, v + j * b / Y))))), z0 = Math.max(0.4, Math.min(...ground) - 0.8), z1 = Math.max(...ground) + 1.1, z2 = z1 + 1.3;
    const at = (i, j, z) => [x + i * a, y + j * b, z], over = 1;
    const [A, B, C, D] = [at(-1, -1, z0), at(1, -1, z0), at(1, 1, z0), at(-1, 1, z0)], [E, F, G, H] = [at(-1, -1, z1), at(1, -1, z1), at(1, 1, z1), at(-1, 1, z1)], P = at(-over, 0, z2), Q = at(over, 0, z2);
    quad(D, C, B, A); quad(A, B, F, E); quad(C, D, H, G);
    quad(B, C, G, F); tri(F, G, Q); quad(D, A, E, H); tri(H, E, P);
    quad(E, F, Q, P); quad(G, H, P, Q);
  }
  return { triangles: Float32Array.from(out), size: [X, Y, out.reduce((m, v, i) => (i % 3 === 2 && v > m ? v : m), 0)] };
}

/** The same as a binary STL file. */
export function stl(triangles, name) {
  const n = triangles.length / 9, buf = new ArrayBuffer(84 + n * 50), view = new DataView(buf);
  new TextEncoder().encodeInto(name.slice(0, 79), new Uint8Array(buf, 0, 80));
  view.setUint32(80, n, true);
  for (let i = 0; i < n; i++) {
    const t = triangles.subarray(i * 9, i * 9 + 9), at = 84 + i * 50;
    const ux = t[3] - t[0], uy = t[4] - t[1], uz = t[5] - t[2], vx = t[6] - t[0], vy = t[7] - t[1], vz = t[8] - t[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
    [nx / l, ny / l, nz / l, ...t].forEach((v, k) => view.setFloat32(at + k * 4, v, true));
  }
  return buf;
}
