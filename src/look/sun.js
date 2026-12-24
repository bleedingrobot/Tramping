// Where the sun is over New Zealand, and the shadows the ridges throw.
const RAD = Math.PI / 180;
const NZ = 'Pacific/Auckland';

/** The moment an NZ clock shows `hour` (6.5 is half past six) on `day`, an ISO date. */
export function nzTime(day, hour) {
  const guess = new Date(`${day}T00:00:00Z`).getTime() + hour * 3600000;
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: NZ, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
    .formatToParts(new Date(guess - 12 * 3600000)).map((p) => [p.type, +p.value]));
  const shown = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return new Date(guess - 12 * 3600000 + Math.round((guess - shown) / 1800000) * 1800000);
}

/** Bearing (clockwise from north) and height above the horizon, in degrees. Good to about a tenth of a degree. */
export function sunAt(date, lat, lon) {
  const d = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * RAD, q = 280.459 + 0.98564736 * d;
  const l = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, tilt = (23.439 - 0.00000036 * d) * RAD;
  const ra = Math.atan2(Math.cos(tilt) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(tilt) * Math.sin(l));
  const hour = ((18.697374558 + 24.06570982441908 * d) * 15 + lon) * RAD - ra, f = lat * RAD;
  const alt = Math.asin(Math.sin(f) * Math.sin(dec) + Math.cos(f) * Math.cos(dec) * Math.cos(hour));
  const az = Math.atan2(-Math.sin(hour), Math.tan(dec) * Math.cos(f) - Math.sin(f) * Math.cos(hour));
  return { az: (az / RAD + 360) % 360, alt: alt / RAD };
}

/** Clock hours of sunrise and sunset on an open horizon. */
export function daylight(day, lat, lon) {
  const up = (h) => sunAt(nzTime(day, h), lat, lon).alt > -0.83;
  const edge = (a, b) => { for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (up(m) === up(a)) a = m; else b = m; } return (a + b) / 2; };
  return { rise: edge(3, 12.5), set: edge(12.5, 23) };
}

/**
 * How lit each point of the height grid is, 0 to 255. One pass away from the sun carries
 * the edge of the shadow along, so it is quick enough to redo while a slider moves.
 */
export function castShadows({ data, w, h }, cell, lift, az, alt, out = new Uint8Array(w * h)) {
  if (alt <= 0) return out.fill(0);
  const dx = Math.sin(az * RAD), dy = -Math.cos(az * RAD); // towards the sun, in rows and columns
  const wide = Math.abs(dx) > Math.abs(dy);
  const along = wide ? w : h, across = wide ? h : w;
  const drift = wide ? dy / Math.abs(dx) : dx / Math.abs(dy);
  const fall = Math.hypot(1, drift) * cell * Math.tan(alt * RAD), soft = 14 + 0.6 * cell * Math.tan(alt * RAD);
  const from = (wide ? dx : dy) > 0 ? along - 1 : 0, step = from ? -1 : 1;
  const a = wide ? 1 : w, b = wide ? w : 1;
  let was = new Float32Array(across).fill(-1e6), now = new Float32Array(across);
  for (let i = 0, p = from; i < along; i++, p += step) {
    for (let q = 0; q < across; q++) {
      const k = p * a + q * b, z = data[k] * lift;
      const s = q + drift, c = Math.floor(s), f = s - c;
      const edge = c < 0 || c + 1 >= across ? -1e6 : was[c] * (1 - f) + was[c + 1] * f - fall;
      const t = (z - edge) / soft + 1;
      out[k] = t >= 1 ? 255 : t <= 0 ? 0 : t * t * (3 - 2 * t) * 255;
      now[q] = edge > z ? edge : z;
    }
    [was, now] = [now, was];
  }
  return out;
}
