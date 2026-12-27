// The compass of the treasure map, 512 by 512 with north at the top.
const INK = '#3a2212', RED = '#a8432b', PALE = '#f2e3bb', TEAL = '#5f7f78', GOLD = '#c9973f';
const at = (deg, r) => { const a = deg * Math.PI / 180; return `${(256 + Math.sin(a) * r).toFixed(1)} ${(256 - Math.cos(a) * r).toFixed(1)}`; };
/** A point of the star, half light and half dark. */
const point = (deg, long, wide, light, dark) => `<path d="M256 256L${at(deg - 45 * wide, long * 0.27)}L${at(deg, long)}Z" fill="${light}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/><path d="M256 256L${at(deg + 45 * wide, long * 0.27)}L${at(deg, long)}Z" fill="${dark}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
const ring = (r, w, c = INK) => `<circle cx="256" cy="256" r="${r}" fill="none" stroke="${c}" stroke-width="${w}"/>`;
export const rose = () => {
  let g = `<circle cx="256" cy="256" r="176" fill="${PALE}" opacity=".72"/>` + ring(176, 3) + ring(164, 1.6) + ring(142, 1.6) + ring(84, 1.6);
  for (let i = 0; i < 64; i++) if (i % 2) g += `<path d="M${at(i * 5.625 - 2.81, 164)}L${at(i * 5.625 - 2.81, 176)}L${at(i * 5.625 + 2.81, 176)}L${at(i * 5.625 + 2.81, 164)}Z" fill="${INK}"/>`;
  for (let i = 0; i < 32; i++) g += `<path d="M${at(i * 11.25, 142)}L${at(i * 11.25, i % 2 ? 150 : 158)}" stroke="${INK}" stroke-width="2"/>`;
  for (let i = 0; i < 8; i++) g += point(22.5 + i * 45, 132, 0.5, PALE, GOLD);
  for (let i = 0; i < 4; i++) g += point(45 + i * 90, 162, 0.72, PALE, TEAL);
  for (let i = 0; i < 4; i++) g += point(i * 90, 206, 1, PALE, RED);
  g += `<circle cx="256" cy="256" r="17" fill="${GOLD}" stroke="${INK}" stroke-width="3"/><circle cx="256" cy="256" r="6" fill="${INK}"/>`;
  // The lily that marks north, and letters for the rest.
  g += `<path d="M256 6C264 18 270 26 264 40C274 28 290 32 288 46C286 56 274 56 272 49C270 56 264 58 260 58L252 58C248 58 242 56 240 49C238 56 226 56 224 46C222 32 238 28 248 40C242 26 248 18 256 6Z" fill="${RED}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
  const word = (t, x, y) => `<text x="${x}" y="${y}" text-anchor="middle" font-family="Fondamento" font-size="44" fill="${INK}">${t}</text>`;
  return g + word('E', 484, 271) + word('W', 27, 271) + word('S', 256, 505);
};
