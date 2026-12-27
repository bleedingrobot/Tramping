// Draws what lives and sails on the sea of the treasure map, as pen drawings on a 384 by 288 sheet.
import { INK, line, pen, stroke } from './land.mjs';
const f = (v) => v.toFixed(1), TAU = Math.PI * 2;
const SKIN = '#a9b48d', PALE = '#efe2bd', RED = '#b5553a', SAIL = '#f7ecd0', WOOD = '#a9783f';

/** A smooth way through points: [[x, y], ...] to many. */
function curve(p, n = 14) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3))); }
  }
  return [...out, p.at(-1)];
}
const normal = (s, i) => { const [ax, ay] = s[Math.max(0, i - 1)], [bx, by] = s[Math.min(s.length - 1, i + 1)], n = Math.hypot(bx - ax, by - ay) || 1; return [(by - ay) / n, -(bx - ax) / n]; };
/** A body along a spine, `wide(t)` half as thick at each part of the way, with a pale belly, shade and scales. */
function body(spine, wide, { fill = SKIN, belly = 0, scales = true, back = 1 } = {}) {
  const n = spine.length, w = spine.map((_, i) => wide(i / (n - 1))), off = (k) => spine.map(([x, y], i) => { const [a, b] = normal(spine, i); return [x + a * w[i] * k, y + b * w[i] * k]; });
  const top = off(back), low = off(-back);
  let g = `<path d="${line([...top, ...[...low].reverse()])}Z" fill="${fill}"/>`;
  g += `<path d="${line([...off(-back * 0.25), ...[...low].reverse()])}Z" fill="${belly || '#4c5a3c'}" opacity="${belly ? 1 : 0.32}"/>`;
  if (belly) for (let i = 3; i < n - 2; i += 3) { const [a, b] = normal(spine, i), [x, y] = spine[i]; g += pen(`M${f(x - a * w[i] * back * 0.3)} ${f(y - b * w[i] * back * 0.3)}L${f(x - a * w[i] * back * 0.95)} ${f(y - b * w[i] * back * 0.95)}`, 1.3); }
  if (scales) for (let i = 3; i < n - 3; i += 4) for (const k of [0.15, 0.62]) { if (w[i] < 6) continue; const [a, b] = normal(spine, i + (k > 0.5 ? 2 : 0)), [x, y] = spine[i + (k > 0.5 ? 2 : 0)], m = [x + a * w[i] * k * back, y + b * w[i] * k * back], d = w[i] * 0.2; g += pen(`M${f(m[0] + b * d - a * d * 0.6 * back)} ${f(m[1] - a * d - b * d * 0.6 * back)}Q${f(m[0] + a * d * back)} ${f(m[1] + b * d * back)} ${f(m[0] - b * d - a * d * 0.6 * back)} ${f(m[1] + a * d - b * d * 0.6 * back)}`, 1.3); }
  return { g: g + pen(line(top), 3) + pen(line(low), 3), top, low, w };
}
/** Spines along the back, leaning the way of the tail. */
const fins = (top, spine, size, every = 5, from = 4, to = 4) => { let g = ''; for (let i = from; i < top.length - to - every; i += every) { const [a, b] = normal(spine, i), s = Math.sign((top[i][0] - spine[i][0]) * a + (top[i][1] - spine[i][1]) * b) || 1, p = top[i], q = top[i + every], z = size(i / top.length); g += `<path d="M${f(p[0])} ${f(p[1])}Q${f(p[0] + a * z * s * 0.8)} ${f(p[1] + b * z * s * 0.8)} ${f(q[0] + a * z * s)} ${f(q[1] + b * z * s)}Q${f(q[0] + a * z * s * 0.3)} ${f(q[1] + b * z * s * 0.3)} ${f(q[0])} ${f(q[1])}" fill="${RED}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`; } return g; };
/** Water breaking round something that comes up through it. */
const swash = (x, y, w) => `<path d="M${f(x - w)} ${y}q${f(w * 0.25)} -9 ${f(w * 0.5)} 0t${f(w * 0.5)} 0t${f(w * 0.5)} 0t${f(w * 0.5)} 0l0 12l${f(-2 * w)} 0Z" fill="#b9c0a0" opacity=".6"/>` + pen(`M${f(x - w)} ${y}q${f(w * 0.25)} -9 ${f(w * 0.5)} 0t${f(w * 0.5)} 0t${f(w * 0.5)} 0t${f(w * 0.5)} 0`, 2.4) + pen(`M${f(x - w * 0.7)} ${y + 10}q${f(w * 0.2)} -7 ${f(w * 0.4)} 0t${f(w * 0.4)} 0t${f(w * 0.4)} 0`, 1.8);
const eye = (x, y, r = 6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fbf3dd" stroke="${INK}" stroke-width="2.2"/><circle cx="${x - r * 0.25}" cy="${y + r * 0.1}" r="${r * 0.42}" fill="${INK}"/>` + pen(`M${x - r * 1.4} ${y - r * 1.5}L${x + r * 1.2} ${y - r * 0.8}`, 2.8);
const hatch = (x, y, w, n, l) => Array.from({ length: n }, (_, i) => stroke([[x + w * i / n, y + (i % 2) * 2], [x + w * i / n + l * 0.3, y + l]], 1.8, 0.5)).join('');

/** The head of a sea serpent, looking left, with its neck joining at 0, 0. */
const dragonHead = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">
  <path d="M10-24C22-44 40-46 52-40C42-34 44-28 34-18Z" fill="${RED}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M14-8C34-18 48-12 56-2C44-2 40 4 26 8Z" fill="${RED}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M-30 8C-44 14-58 24-62 32C-44 34-24 32-8 22Z" fill="${SKIN}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>
  <path d="M-60 31C-58 24-62 22-64 26M-34 12C-56 16-72 34-92 26C-84 38-100 40-104 34" fill="none" stroke="${RED}" stroke-width="3.6" stroke-linecap="round"/>
  <path d="M20 16C16-18 4-34-16-34C-34-36-46-22-66-18C-80-16-84-6-78 2C-64 10-46 6-30 10C-16 14-10 26-2 30Z" fill="${SKIN}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
  <path d="M-74 3l3 9l4-8l4 9l4-9l4 8l4-8l4 8l4-7" fill="#fbf3dd" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><path d="M-54 31l3-8l4 8l3-8l4 8" fill="#fbf3dd" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>
  ${pen('M-74-8q4-6 8-1M-62-14C-50-18-46-12-38-12', 2)}${eye(-22, -15, 7)}${pen('M-8 6q6 6 4 14M2-2q8 8 6 18M-2-22q8 4 12 12', 1.6)}
  <path d="M-10-34C-6-52 6-62 18-64C10-54 12-44 6-32" fill="${PALE}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/></g>`;

function serpent() {
  const loop = (x0, x1, y, h, w) => { const s = curve([[x0, 250], [x0 + 2, y + h * 0.5], [(x0 + x1) / 2, y], [x1 - 2, y + h * 0.5], [x1, 250]]), b = body(s, () => w); return fins(b.top, s, () => 15, 7, 10, 8) + b.g; };
  const tail = curve([[338, 252], [336, 214], [346, 186], [364, 168]]), t = body(tail, (k) => 13 * (1 - k) + 3);
  const neck = curve([[128, 254], [136, 206], [118, 170], [104, 138], [116, 104], [134, 92]]), n = body(neck, (k) => 25 - 8 * k, { belly: PALE, back: -1 });
  const fluke = `<path d="M362 170C348 160 344 146 346 136C356 140 362 146 366 154C370 144 378 138 384 138C382 152 376 164 362 170Z" fill="${RED}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
  return loop(246, 320, 172, 78, 15) + fluke + t.g + loop(158, 246, 148, 100, 20) + fins(n.top, neck, () => 16, 8, 8, 8) + n.g + dragonHead(126, 88, 0.98) + swash(130, 250, 44) + swash(204, 254, 56) + swash(296, 252, 58);
}
function kraken() {
  const arm = (p, w) => { const s = curve(p), b = body(s, (k) => w * (1 - k * 0.86), { fill: '#b9745a', belly: PALE, scales: false, back: p.back ?? 1 }); let g = b.g; for (let i = 6; i < s.length - 4; i += 5) { const [a, c] = normal(s, i), r = b.w[i], z = -(p.back ?? 1); g += `<circle cx="${f(s[i][0] + a * r * 0.62 * z)}" cy="${f(s[i][1] + c * r * 0.62 * z)}" r="${f(Math.max(1.2, r * 0.24))}" fill="#fbf3dd" stroke="${INK}" stroke-width="1.4"/>`; } return g; };
  const mirror = (p, back) => Object.assign(p.map(([x, y]) => [384 - x, y]), { back }), A = [[150, 250], [104, 224], [60, 190], [42, 138], [66, 96], [100, 104], [94, 132], [76, 128]], B = [[166, 252], [120, 246], [70, 244], [24, 218], [14, 180], [34, 162], [48, 180]], C = [[176, 250], [150, 200], [120, 170], [116, 132], [132, 108]];
  const flip = (p) => Object.assign([...p], { back: -1 });
  return arm(flip(A), 17) + arm(mirror(A, 1), 17) + arm(flip(B), 14) + arm(mirror(B, 1), 14) +
    `<path d="M140 252C134 208 126 176 130 138C132 88 158 34 192 22C226 34 252 88 254 138C258 176 250 208 244 252Z" fill="#c4806a" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/><path d="M212 34C240 64 254 104 254 138C258 176 250 208 244 252L214 252C226 200 230 100 212 34Z" fill="#5e2c1e" opacity=".28"/>
    <path d="M134 118C108 110 104 78 122 62C128 78 138 84 146 84M250 118C276 110 280 78 262 62C256 78 246 84 238 84" fill="#b9745a" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>${hatch(214, 60, 24, 6, 26)}${hatch(222, 104, 26, 7, 24)}${pen('M168 62q8-8 16 0M176 84q8-8 16 0M160 98q8-8 16 0M194 56q6-6 12 0M196 106q8-8 16 0', 1.8)}` +
    eye(162, 164, 15) + `<g transform="translate(384 0) scale(-1 1)">${eye(162, 164, 15)}</g>` + pen('M150 190q12 6 22 2M234 190q-12 6-22 2', 2) + `<path d="M180 206q12-10 24 0q-4 18-12 22q-8-4-12-22Z" fill="${INK}"/>` + swash(192, 252, 108) + swash(70, 262, 34) + swash(314, 262, 34);
}
function whale() {
  const back = 'M42 214C44 150 104 118 176 124C236 128 268 168 300 178C318 182 326 168 324 148';
  return `<path d="${back}C312 140 296 138 286 122C304 116 322 122 332 134C338 120 352 108 374 110C370 130 358 144 344 150C346 186 326 214 290 222C230 240 96 250 42 214Z" fill="#8fa39a" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M42 214C60 196 96 200 130 210C190 226 250 220 290 222C230 240 96 250 42 214Z" fill="${PALE}" stroke="${INK}" stroke-width="2.2"/>${pen('M66 218C90 212 116 222 142 228M84 226C108 222 130 230 152 234M112 208q40 14 90 18', 1.6)}
    <path d="M150 214C156 236 176 252 200 254C200 238 192 222 182 212Z" fill="#7b9087" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>${eye(96, 186, 6)}${pen('M46 206C66 192 82 200 92 204', 2.6)}${hatch(150, 132, 100, 16, 22)}${hatch(232, 160, 60, 10, 20)}
    ${pen('M132 118C130 92 118 80 100 80C92 80 88 86 92 92M136 118C138 92 150 78 168 80C178 82 180 90 174 94M134 116L134 74M120 72q-10-10-20-4M150 68q10-10 20-4', 3)}` + swash(110, 244, 72) + swash(236, 242, 66);
}
function whaleTail() {
  return `<path d="M176 250C184 214 186 182 178 150C150 152 112 138 92 100C124 96 160 104 190 130C220 104 258 94 292 98C272 138 236 154 206 150C202 184 208 216 220 250Z" fill="#8fa39a" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/><path d="M190 130C220 104 258 94 292 98C272 138 236 154 206 150C202 184 208 216 220 250L200 250C194 210 192 170 190 130Z" fill="#33463f" opacity=".26"/>${hatch(196, 160, 10, 3, 70)}${pen('M112 108C136 114 160 124 176 140M272 106C248 112 224 124 206 140', 1.8)}` + swash(198, 250, 62) + pen('M118 262q10-8 20 0t20 0M240 266q10-8 20 0t20 0', 2);
}
function ship(n) {
  // Hull, three masts, square sails full of wind from the left, and pennants.
  const sail = (x, y, w, h, mark = '') => `<path d="M${x - w / 2} ${y}Q${x} ${y + 5} ${x + w / 2} ${y}Q${x + w / 2 + 17} ${y + h * 0.55} ${x + w / 2 + 3} ${y + h}Q${x} ${y + h - 9} ${x - w / 2 - 3} ${y + h}Q${x - w / 2 + 13} ${y + h * 0.5} ${x - w / 2} ${y}Z" fill="${SAIL}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>${mark}${stroke([[x + w * 0.42, y + 6], [x + w * 0.58, y + h * 0.55], [x + w * 0.46, y + h - 6]], 1.4, 2.6)}${stroke([[x + w * 0.26, y + 6], [x + w * 0.38, y + h * 0.5], [x + w * 0.28, y + h - 8]], 1, 1.6)}`;
  const flag = (x, y) => `<path d="M${x} ${y}c12-8 18 6 34-3c-6 7-6 9-2 15c-14 5-20-5-32 0Z" fill="${RED}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`, mast = (x, y) => pen(`M${x} 218L${x} ${y}`, 4.4);
  const star = n ? `<path d="M188 112l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1Z" fill="${RED}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>` : `<path d="M185 104h9v16h16v9h-16v18h-9v-18h-16v-9h16Z" fill="${RED}" stroke="${INK}" stroke-width="1.8"/>`;
  return mast(114, 66) + mast(186, 34) + mast(262, 74) + pen('M44 196L114 70M114 70L186 40M186 40L262 78M262 78L322 190M150 206L186 60M226 206L186 60', 1.3) + pen('M80 206L30 176', 4.2) +
    `<path d="M108 88C92 128 66 156 40 180C66 182 92 184 106 190Z" fill="${SAIL}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` + sail(118, 128, 54, 60) + sail(118, 82, 40, 40) + sail(188, 92, 78, 68, star) + sail(188, 50, 52, 38) + sail(264, 92, 46, 42) + sail(264, 138, 56, 46) + flag(114, 58) + flag(186, 26) + flag(262, 66) +
    `<path d="M58 202C92 212 140 214 198 212L250 208L252 192L330 178C330 206 322 234 306 254L96 254C80 240 68 222 58 202Z" fill="${WOOD}" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/><path d="M84 238C160 246 240 244 316 232L306 254L96 254Z" fill="#4b2a12" opacity=".38"/>${pen('M66 214C130 226 230 226 326 202M76 228C140 240 240 238 320 220M256 202L328 188', 2)}${[112, 142, 172, 202, 232].map((x) => `<rect x="${x}" y="${220 + (x > 200 ? -2 : 0)}" width="10" height="9" fill="${INK}"/>`).join('')}${[268, 286, 304].map((x, i) => `<rect x="${x}" y="${200 - i * 3}" width="9" height="11" fill="#f3d27a" stroke="${INK}" stroke-width="1.8"/>`).join('')}` + swash(130, 252, 84) + swash(262, 252, 74);
}
function beast() {
  // The spouting pig-fish of old sea charts: a scaly tail, a great snout and two spouts.
  const s = curve([[120, 196], [176, 200], [232, 212], [278, 196], [298, 152], [328, 124]]), b = body(s, (k) => 52 - 44 * k, { fill: '#c0a566' });
  return `<path d="M322 130C304 112 304 88 312 74C324 82 332 92 334 104C344 92 360 86 374 90C370 112 352 128 322 130Z" fill="${RED}" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/>` + fins(b.top, s, (t) => 30 - 18 * t, 8, 12, 12) + b.g +
    `<path d="M150 146C120 126 92 128 72 146C50 150 28 162 22 178C18 190 30 196 44 194C40 204 44 212 54 212C48 222 54 232 66 234C96 252 140 252 166 236C178 208 172 166 150 146Z" fill="#c0a566" stroke="${INK}" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M44 194C64 190 84 200 104 196M54 212C70 206 88 216 106 208" fill="none" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="M50 195l5 10l6-10l5 11l6-9l5 10l7-8" fill="#fbf3dd" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>${pen('M28 176q6-6 10 0M36 168q5-5 9 0', 2.4)}${eye(98, 160, 11)}
    <path d="M150 170C164 160 184 164 192 178C182 178 184 186 176 190C172 200 158 202 150 198Z" fill="${RED}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>${pen('M158 172L178 178M156 184L172 188', 1.8)}<path d="M148 230C156 254 178 262 200 258C196 244 186 230 174 224Z" fill="${RED}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>
    <path d="M104 128L100 108L112 106L116 126ZM126 126L128 106L140 108L138 130Z" fill="#c0a566" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>${pen('M104 106C98 78 82 66 66 72C58 76 60 86 68 86M108 104C108 82 104 66 96 56M134 104C138 76 154 62 172 68C180 72 178 82 170 82M132 104C130 82 134 64 144 54', 3)}` + hatch(120, 226, 40, 8, 14) + swash(110, 254, 70) + swash(236, 250, 64);
}
/** What the sea is drawn with: [name, drawing]. The first are monsters, then whales, then ships. */
export const sea = { monster: [serpent, kraken, beast], whale: [whale, whaleTail], ship: [() => ship(0), () => ship(1)] };
