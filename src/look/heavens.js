// Where the stars, moon and planets are from one place on one night, and when the moon and the Milky Way clear the ridges.
import * as A from 'astronomy-engine';
import { nzTime } from './sun.js';

const RAD = Math.PI / 180;
const DARK = -18, STEP = 4 * 60000; // astronomical darkness; how often the night is looked at
const CORE = [266.417, -29.008]; // the middle of the galaxy, east and north in degrees
export const PLANETS = [['Venus', '#fff6dc'], ['Jupiter', '#ffeccb'], ['Saturn', '#f6dca4'], ['Mars', '#ffb27d'], ['Mercury', '#e9dccb']];

/** A direction from its place among the stars: right ascension and declination of 2000, in degrees. */
export const starVector = (ra, dec) => [Math.cos(dec * RAD) * Math.cos(ra * RAD), Math.cos(dec * RAD) * Math.sin(ra * RAD), Math.sin(dec * RAD)];
/** Directions on the ground are [east, north, up]. */
export const toward = (az, alt) => [Math.sin(az * RAD) * Math.cos(alt * RAD), Math.cos(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD)];
export const bearing = ([e, n, u]) => ({ az: (Math.atan2(e, n) / RAD + 360) % 360, alt: Math.asin(Math.max(-1, Math.min(1, u))) / RAD });
export const turned = (m, v) => [0, 1, 2].map((i) => m[i] * v[0] + m[3 + i] * v[1] + m[6 + i] * v[2]);

/** The turn from the sky of 2000 to the ground here and now, as nine numbers, column by column. */
export function skyTurn(date, lat, lon, alt = 0) {
  const { rot } = A.Rotation_EQJ_HOR(A.MakeTime(date), new A.Observer(lat, lon, alt)); // gives north, west, up
  return [0, 1, 2].flatMap((c) => [-rot[c][1], rot[c][0], rot[c][2]]);
}
const place = (body, t, o) => { const q = A.Equator(body, t, o, true, true); return A.Horizon(t, o, q.ra, q.dec, 'normal'); };

/** The moon in full: where it is, how much is lit, and the ways its light and its north lie, all as seen from the ground here. */
export function moonAt(date, lat, lon, alt = 0) {
  const t = A.MakeTime(date), o = new A.Observer(lat, lon, alt), m = skyTurn(date, lat, lon, alt), h = place(A.Body.Moon, t, o);
  const moon = A.GeoVector(A.Body.Moon, t, true), sun = A.GeoVector(A.Body.Sun, t, true), north = A.RotationAxis(A.Body.Moon, t).north;
  const gap = [sun.x - moon.x, sun.y - moon.y, sun.z - moon.z], len = Math.hypot(...gap);
  return { az: h.azimuth, alt: h.altitude, dir: toward(h.azimuth, h.altitude), lit: A.Illumination(A.Body.Moon, t).phase_fraction, light: turned(m, gap.map((v) => v / len)), north: turned(m, [north.x, north.y, north.z]) };
}
export function planetsAt(date, lat, lon, alt = 0) {
  const t = A.MakeTime(date), o = new A.Observer(lat, lon, alt);
  return PLANETS.map(([name, colour]) => { const h = place(A.Body[name], t, o); return { name, colour, az: h.azimuth, alt: h.altitude, dir: toward(h.azimuth, h.altitude), mag: A.Illumination(A.Body[name], t).mag }; });
}
export function sunNow(date, lat, lon, alt = 0) { const h = place(A.Body.Sun, A.MakeTime(date), new A.Observer(lat, lon, alt)); return { az: h.azimuth, alt: h.altitude }; }

/** Stretches of the night when test(sample) holds, as [first, last] times in ms. */
function spells(list, test) {
  const out = [];
  let from = null;
  list.forEach((s, i) => { if (test(s)) from ??= i; else if (from !== null) { out.push([list[from].t, s.t]); from = null; } });
  if (from !== null) out.push([list[from].t, list.at(-1).t]);
  return out;
}
/**
 * The night that begins on `day`, an NZ date. ridge(az) is how high the land stands that way, in degrees.
 * Times are in ms: { from, to } sunset to sunrise, dark and black (dark with the moon down, as it lights the sky even from behind a ridge) as spells, moon.up as spells, and best, the time to look.
 */
export function nightOf(day, { lat, lon, alt = 0 }, ridge = () => 0) {
  const o = new A.Observer(lat, lon, alt), noon = nzTime(day, 12).getTime(), all = [];
  const crest = (az) => Math.max(0, ridge(az));
  for (let t = noon; t <= noon + 86400000; t += STEP) {
    const at = A.MakeTime(new Date(t)), sun = place(A.Body.Sun, at, o);
    if (sun.altitude > 6) continue;
    const moon = place(A.Body.Moon, at, o), core = bearing(turned(skyTurn(new Date(t), lat, lon, alt), starVector(...CORE)));
    all.push({ t, sun: sun.altitude, sunAz: sun.azimuth, moon: moon.altitude, moonAz: moon.azimuth, moonUp: moon.altitude > crest(moon.azimuth), core: core.alt, coreUp: core.alt > crest(core.az) + 2 });
  }
  const night = all.filter((s) => s.sun < -0.8), dark = spells(all, (s) => s.sun < DARK), black = spells(all, (s) => s.sun < DARK && s.moon < 0), up = spells(night, (s) => s.moonUp);
  const mid = night[night.length >> 1], lit = A.Illumination(A.Body.Moon, A.MakeTime(new Date(mid.t))).phase_fraction;
  // The best time is dark, without the moon if that can be had, with the Milky Way's middle high, and not too late to be up.
  const late = noon + 11 * 3600000, worth = (s) => (s.sun < DARK ? 60 : s.sun * -1.5) - (s.moon > 0 ? 45 * lit : 0) + Math.max(0, s.coreUp ? s.core : 0) * 0.5 - Math.max(0, s.t - late) / 3600000 * 12;
  const best = night.reduce((a, b) => (worth(b) > worth(a) ? b : a), night[0]).t;
  return { day, from: night[0].t, to: night.at(-1).t, all, dark, black, moon: { up, lit }, best };
}
/** The next new moon at or after a date. Nights around it are the darkest. */
export const newMoon = (date) => A.SearchMoonPhase(0, A.MakeTime(date), 32)?.date ?? null;
export const moonName = (date) => { const p = A.MoonPhase(A.MakeTime(date)); return p < 7 || p > 353 ? 'new' : p < 173 ? 'growing' : p <= 187 ? 'full' : 'shrinking'; };

/** What to expect of a night, in a sentence or two. clock(ms) writes a time. */
export function nightWords(n, clock) {
  const longest = (l) => l.reduce((a, b) => (b[1] - b[0] > (a ? a[1] - a[0] : 0) ? b : a), null), dark = longest(n.dark), black = longest(n.black), lit = Math.round(n.moon.lit * 100);
  if (!dark) return 'It does not get fully dark this night.';
  const span = (s) => `from ${clock(s[0])} to ${clock(s[1])}`, hour = 3600000;
  if (!n.moon.up.length || (n.moon.lit < 0.04)) return `Fully dark ${span(dark)}, with no moon to speak of. As good as it gets for stars.`;
  if (black && black[1] - black[0] > dark[1] - dark[0] - hour / 4) return `Fully dark ${span(dark)}, with the moon out of the way.`;
  const [rise] = n.moon.up.find(([a]) => a > n.from + STEP) ?? [], over = lit > 97 ? 'The moon is full' : `The moon is ${lit}% lit`;
  if (black && black[1] - black[0] > hour / 2) return black[0] - dark[0] < STEP ? `Darkest ${span(black)}, before the moon rises. ${over}${rise ? ` and clears the ridge at ${clock(rise)}` : ''}.` : `Darkest ${span(black)}, once the moon has set. ${over}.`;
  return `${over}${rise ? `, clears the ridge at ${clock(rise)}` : ''} and is up for the dark hours${n.moon.lit > 0.5 ? ', so expect moonlit hills and only the brighter stars' : ''}.`;
}

const POLE = starVector(192.859, 27.128), MID = starVector(...CORE); // the galaxy's north pole and its middle
const SIDE = [POLE[1] * MID[2] - POLE[2] * MID[1], POLE[2] * MID[0] - POLE[0] * MID[2], POLE[0] * MID[1] - POLE[1] * MID[0]];
export const GALAXY = { mid: MID, side: SIDE, pole: POLE };
/** The way to look at a time: where the Milky Way stands brightest over the land, or the moon when that washes it out. */
export function bestWay(date, { lat, lon, alt }, ridge = () => 0) {
  const m = skyTurn(date, lat, lon, alt), moon = moonAt(date, lat, lon, alt), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (moon.lit > 0.6 && moon.alt > ridge(moon.az) + 1 && moon.alt < 42) return moon.az;
  const g = Object.values(GALAXY).map((v) => turned(m, v));
  let best = 0, most = -1;
  for (let az = 0; az < 360; az += 6) {
    let sum = 0;
    for (let a = az - 18; a <= az + 18; a += 6) for (let e = Math.max(5, ridge((a + 360) % 360)); e < 55; e += 5) {
      const v = toward(a, e), b = Math.asin(dot(v, g[2])) / RAD, l = Math.atan2(dot(v, g[1]), dot(v, g[0])) / RAD;
      sum += Math.exp(-((b / 9) ** 2)) * (0.3 + Math.exp(-((l / 45) ** 2)));
    }
    if (sum > most) { most = sum; best = az; }
  }
  return best;
}
