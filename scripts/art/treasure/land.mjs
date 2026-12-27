// Draws the mountains, hills, trees, tussock, sheep and waves of the treasure map, as pen drawings. Each comes back as an SVG group on a 256 by 192 sheet, standing on y = 176.
export const INK = '#3a2212';
let seed = 1;
const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, between = (a, b) => a + (b - a) * rnd(), pick = (l) => l[Math.floor(rnd() * l.length)];
const f = (v) => v.toFixed(1);
/** A line through points with the shake of a hand in it. */
export const line = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('');
export const pen = (d, w = 2.2, more = '') => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${more}/>`;
/** A stroke that swells in the middle, or starts thick and runs out, as a nib does. */
export function stroke(pts, w0, w1) {
  const l = [], r = [];
  pts.forEach(([x, y], i) => {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)], n = Math.hypot(bx - ax, by - ay) || 1, t = i / (pts.length - 1), w = (w0 + (w1 - w0) * t) / 2;
    l.push([x - (by - ay) / n * w, y + (bx - ax) / n * w]); r.unshift([x + (by - ay) / n * w, y - (bx - ax) / n * w]);
  });
  return `<path d="${line([...l, ...r])}Z" fill="${INK}"/>`;
}
/** A side of a mountain from its top to its foot: steep at first and easing off, with shoulders. */
function side(x0, y0, x1, y1, rough = 5) {
  const out = [[x0, y0]], n = 15;
  let push = 0;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    push = push * 0.55 + between(-rough, rough) * (1 - t * 0.6);
    out.push([x0 + (x1 - x0) * (t * 0.72 + t * t * 0.28) + push * 0.5, y0 + (y1 - y0) * (t * 1.16 - t * t * 0.16) + push]);
  }
  out[n] = [x1, y1];
  return out;
}
const at = (pts, y) => { for (let i = 1; i < pts.length; i++) if (pts[i][1] >= y) { const [a, b] = [pts[i - 1], pts[i]], t = (y - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0] - a[0]) * Math.max(0, Math.min(1, t)); } return pts.at(-1)[0]; };

function peak(x, top, half, foot, { snow = 0, rough = 5, shadow = true } = {}) {
  const lean = between(-0.18, 0.18) * half, L = side(x, top, x - half + lean, foot, rough), R = side(x, top, x + half + lean, foot, rough), tall = foot - top;
  // The ridge that comes down toward you parts the lit side from the dark one.
  const ridge = [[x, top]];
  let rx = x, sway = between(0, 1) > 0.5 ? 1 : -1;
  for (let y = top + tall * 0.09; y < foot - tall * 0.06; y += tall * 0.09) { rx += sway * between(1, half * 0.13) + half * 0.035; rx = Math.min(rx, x + (at(R, y) - x) * 0.5); if (rnd() < 0.55) sway *= -1; ridge.push([rx, y]); }
  let g = `<path d="${line([...[...L].reverse(), ...R.slice(1)])}Z" fill="url(#rock)"/>`;
  g += `<path d="${line([...ridge, [at(R, foot - 4) - half * 0.1, foot], ...[...R].reverse()])}Z" fill="#6f4c2b" opacity="${shadow ? .30 : .16}"/>`;
  if (snow) {
    const line0 = top + tall * snow, zig = [];
    const xl = at(L, line0), xr = at(R, line0), n = 9;
    for (let i = 0; i <= n; i++) zig.push([xl + (xr - xl) * i / n, line0 + (i % 2 ? between(6, 20) : between(-9, 2))]);
    g += `<path d="${line([...L.filter((p) => p[1] < line0).reverse(), ...R.filter((p) => p[1] < line0).slice(1), ...zig.reverse()])}Z" fill="#fffaf0"/>` + pen(line(zig), 1.1, 'opacity=".6"');
  }
  // Hatching: strokes fall away from the ridge down the dark side, close together near the top.
  const rows = Math.round(tall / 5.2);
  for (let i = 1; i < rows; i++) {
    const y = top + tall * (i / rows) ** 0.95 * 0.95, a = at(ridge, y), b = at(R, y), wide = b - a;
    if (wide < 4) continue;
    if (snow && y < top + tall * snow && rnd() < 0.62) continue;
    const reach = wide * between(0.45, 0.98), drop = reach * between(0.42, 0.66), pts = [];
    for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([a + reach * t, y + drop * t * t * 0.9 + between(-0.5, 0.5)]); }
    const kept = pts.filter(([px, py]) => py < foot && px < at(R, py) - 0.5);
    if (kept.length > 1) g += stroke(kept, 2.1 * (1 - i / rows * 0.35), 0.5);
  }
  // A few creases on the lit side.
  for (let i = 0; i < 6; i++) {
    const y = top + tall * between(0.22, 0.8), a = at(L, y), b = at(ridge, y), x0 = a + (b - a) * between(0.25, 0.85), len = tall * between(0.08, 0.2);
    g += stroke([[x0, y], [x0 - len * 0.3 + between(-1, 1), y + len * 0.5], [x0 - len * 0.75, y + len]], 1.5, 0.4);
  }
  g += stroke(ridge, 2.6, 0.8) + stroke(L, 3.4, 1.7) + stroke(R, 3.8, 2.1);
  return g;
}
const tuft = (x, y, s) => [-1, -0.35, 0.35, 1].map((k) => stroke([[x + k * s * 0.25, y], [x + k * s * 0.55, y - s * (1 - Math.abs(k) * 0.35) * 0.6], [x + k * s, y - s * (1 - Math.abs(k) * 0.3)]], 1.7, 0.4)).join('');
/** One round-headed bush tree: a lumpy crown with shade on the right, on a short trunk. */
function tree(x, y, s) {
  const n = 9, crown = [];
  for (let i = 0; i <= n * 6; i++) { const a = i / (n * 6) * Math.PI * 2, r = s * (0.86 + 0.14 * Math.abs(Math.sin(a * n / 2 + x))) * (1 + between(-0.02, 0.02)); crown.push([x + Math.cos(a) * r * 0.92, y - s * 1.25 + Math.sin(a) * r * 0.86]); }
  let g = stroke([[x - s * 0.08, y], [x - s * 0.04, y - s * 0.6]], 3.2, 2.4) + stroke([[x + s * 0.12, y + 1], [x + s * 0.06, y - s * 0.6]], 2, 1.6);
  g += `<path d="${line(crown)}Z" fill="url(#leaf)"/><path d="M${f(x + s * 0.1)} ${f(y - s * 2.05)}A${f(s * 0.84)} ${f(s * 0.8)} 0 0 1 ${f(x + s * 0.1)} ${f(y - s * 0.45)}Q${f(x + s * 0.55)} ${f(y - s * 1.2)} ${f(x + s * 0.1)} ${f(y - s * 2.05)}Z" fill="#33401f" opacity=".36"/>`;
  for (let i = 0; i < 7; i++) { const a = between(-0.9, 1.1), r = s * between(0.3, 0.72), cx = x + Math.cos(a) * r, cy = y - s * 1.25 + Math.sin(a) * r; g += pen(`M${f(cx - 4)} ${f(cy)}q4 ${f(between(3, 5))} 8 0`, 1.4); }
  for (let i = 0; i < 2; i++) { const cx = x - s * between(0.2, 0.6), cy = y - s * between(1.1, 1.7); g += pen(`M${f(cx - 3)} ${f(cy)}q3 -4 6 0`, 1.2, 'opacity=".7"'); }
  return g + pen(`${line(crown)}Z`, 2.3);
}
/** A tree fern: a trunk and a crown of arching fronds. */
function fern(x, y, s) {
  let g = stroke([[x, y], [x + s * 0.06, y - s * 0.8], [x, y - s * 1.5]], 4, 2.6);
  for (const a of [-1.25, -0.85, -0.4, 0, 0.4, 0.85, 1.25]) {
    const pts = [];
    for (let k = 0; k <= 6; k++) { const t = k / 6; pts.push([x + Math.sin(a) * s * 1.05 * t, y - s * 1.5 - Math.cos(a) * s * 0.62 * t + s * 0.62 * t * t * (0.5 + Math.abs(a) * 0.55)]); }
    g += stroke(pts, 2.4, 0.8);
    for (let k = 1; k < 6; k++) g += stroke([pts[k], [pts[k][0] + Math.sign(a || 1) * 1.5, pts[k][1] + s * 0.24 * (1 - k / 8)]], 1.5, 0.5);
  }
  return g;
}
function sheep(x, y, s, way) {
  const wool = [];
  for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2, r = 1 + 0.1 * Math.abs(Math.sin(a * 5)); wool.push([x + Math.cos(a) * s * r, y - s * 0.95 + Math.sin(a) * s * 0.62 * r]); }
  const legs = [-0.5, -0.25, 0.3, 0.55].map((k) => stroke([[x + k * s, y - s * 0.45], [x + k * s, y]], 2.4, 1.8)).join(''), hx = x + way * s * 1.12, hy = y - s * 1.2;
  return `${legs}<path d="${line(wool)}Z" fill="#fbf3dd"/>${pen(`${line(wool)}Z`, 2)}<ellipse cx="${f(hx)}" cy="${f(hy)}" rx="${f(s * 0.34)}" ry="${f(s * 0.24)}" transform="rotate(${way * 28} ${f(hx)} ${f(hy)})" fill="${INK}"/>${pen(`M${f(x - s * 0.3)} ${f(y - s)}q4 5 8 0M${f(x + s * 0.1)} ${f(y - s * 0.75)}q4 5 8 0M${f(x)} ${f(y - s * 1.25)}q4 4 7 0`, 1.3)}`;
}

export const land = {
  mountain: (n) => { seed = 100 + n * 977; const main = between(104, 152), tall = between(108, 140), back = []; if (n % 3) back.push(peak(main + pick([-1, 1]) * between(44, 58), 176 - tall * between(0.55, 0.72), between(42, 56), 176)); if (n % 4 === 1) back.push(peak(main + between(-66, -50), 176 - tall * between(0.4, 0.5), 38, 176)); return back.join('') + peak(main, 176 - tall, between(70, 88), 176, { rough: 6 }); },
  snowy: (n) => { seed = 9000 + n * 733; const main = between(112, 144), tall = between(138, 160); return peak(main + (n % 2 ? 56 : -56), 176 - tall * 0.68, 54, 176, { snow: 0.36 }) + peak(main, 176 - tall, between(72, 84), 176, { rough: 7, snow: between(0.42, 0.52) }); },
  volcano: (n) => {
    seed = 500 + n * 31;
    const L = [], R = [], top = 38, foot = 176;
    for (let i = 0; i <= 14; i++) { const t = i / 14, y = top + (foot - top) * t, w = 13 + 100 * t ** 1.55; L.push([128 - w + between(-1, 1), y]); R.push([128 + w + between(-1, 1), y]); }
    let g = `<path d="${line([...[...L].reverse(), [120, top + 6], [130, top + 3], [137, top + 7], ...R])}Z" fill="url(#rock)"/>`;
    const zig = []; for (let i = 0; i <= 10; i++) { const y = 84 + (i % 2 ? between(8, 22) : between(-8, 0)); zig.push([at(L, 84) + (at(R, 84) - at(L, 84)) * i / 10, y]); }
    g += `<path d="${line([...L.filter((p) => p[1] < 84).reverse(), ...R.filter((p) => p[1] < 84), ...zig.reverse()])}Z" fill="#fffaf0"/>` + pen(line(zig), 1.2, 'opacity=".6"');
    g += `<path d="${line([[134, top + 6], [146, 90], [160, 130], [176, 176], ...[...R].reverse()])}Z" fill="#6f4c2b" opacity=".28"/>`;
    for (let i = 0; i < 26; i++) { const t0 = between(0.02, 0.7), y = top + 8 + (foot - top) * t0, a = between(0.12, 0.96), x0 = 128 + (at(R, y) - 128) * a, y1 = Math.min(foot - 3, y + between(16, 44)), x1 = 128 + (at(R, y1) - 128) * a; g += stroke([[x0, y], [(x0 + x1) / 2 - 1, (y + y1) / 2], [x1, y1]], 2, 0.5); }
    for (let i = 0; i < 8; i++) { const y = between(70, 140), a = between(0.2, 0.9), x0 = 128 - (128 - at(L, y)) * a, y1 = y + between(12, 26), x1 = 128 - (128 - at(L, y1)) * a; g += stroke([[x0, y], [x1, y1]], 1.4, 0.4); }
    g += stroke(L, 3.2, 1.7) + stroke(R, 3.8, 2) + pen(`M${f(L[0][0])} ${top}Q121 ${top + 9} 128 ${top + 4}T${f(R[0][0])} ${top}`, 2.4);
    // A curl of smoke, for the look of it.
    const puff = n ? '' : pen('M127 34c-9-3-8-13 1-12c-3-9 9-13 13-6c8-3 13 5 7 10', 2.2) + pen('M136 22c4 0 6 3 4 6', 1.6);
    return g + puff;
  },
  hill: (n) => { seed = 3000 + n * 271; let g = ''; for (const [x, w, t] of [[92, 58, between(44, 58)], [168, 60, between(40, 60)], [128, 74, between(54, 74)]].slice(n % 2)) { const pts = []; for (let i = 0; i <= 18; i++) { const a = i / 18; pts.push([x - w + 2 * w * a, 176 - Math.sin(a * Math.PI) ** 0.8 * t + between(-1, 1)]); } g += `<path d="${line(pts)}Z" fill="url(#rock)"/>`; for (let i = 0; i < 10; i++) { const a = 0.52 + i * 0.043, x0 = x - w + 2 * w * a, y0 = 176 - Math.sin(a * Math.PI) ** 0.8 * t + 2, l = t * between(0.25, 0.55) * Math.sin(a * Math.PI); g += stroke([[x0, y0], [x0 + l * 0.35, y0 + l * 0.5], [x0 + l * 0.5, y0 + l]], 1.9, 0.5); } g += stroke(pts, 2, 3); } return g; },
  trees: (n) => { seed = 6000 + n * 389; const list = []; const many = 3 + n % 3; for (let i = 0; i < many; i++) list.push([128 + (i - (many - 1) / 2) * between(34, 42) + between(-5, 5), 172 - (i % 2 ? 0 : between(10, 22)), between(25, 33)]); list.sort((a, b) => a[1] - b[1]); return list.map(([x, y, s], i) => (n % 3 === 1 && i === many - 1 ? fern(x, y, s * 1.15) : tree(x, y, s))).join(''); },
  tussock: (n) => { seed = 7000 + n * 91; return Array.from({ length: 4 }, () => tuft(between(70, 186), between(140, 174), between(18, 28))).join(''); },
  sheep: (n) => { seed = 7700 + n * 57; return [sheep(92, 158, 21, -1), sheep(164, 172, 24, n % 2 ? 1 : -1), n % 3 ? '' : sheep(150, 128, 17, 1)].join('') + tuft(126, 174, 11); },
  waves: (n) => { seed = 8000 + n * 113; let g = ''; for (let i = 0; i < 3; i++) { const x = between(40, 110), y = 120 + i * 24, w = between(22, 30); let d = `M${f(x)} ${y}`; for (let k = 0; k < 3 + (i + n) % 2; k++) d += `q${f(w / 2)} ${f(-w * 0.62)} ${f(w)} 0`; g += pen(d, 2.4); } return g; },
};
export const DEFS = `<defs><linearGradient id="rock" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6e8c6"/><stop offset=".72" stop-color="#eddcb2"/><stop offset="1" stop-color="#eddcb2" stop-opacity="0"/></linearGradient><linearGradient id="leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9bf8c"/><stop offset="1" stop-color="#7f8d5b"/></linearGradient></defs>`;
