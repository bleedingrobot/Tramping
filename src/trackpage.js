// The page for a track tapped on either map: how long it is, the huts and road ends on it, DOC's alerts and DOC's own walks along it.
// Everything but the alerts and the links comes with the site, so it works with no reception.
import { distance } from './geo.js';
import { plain } from './names.js';
import { isFormed, isUnofficial, kindName } from './network.js';
import { against } from './pins.js';
import { endRow } from './roadends.js';
import docWalks from './data/walks.json' with { type: 'json' };

const BREAK = 500; // metres: pieces of a track with one name can be this far apart where it runs along a road or a river bed
const BESIDE = 300; // metres: a hut or road end this close to a track is on it
const CLOSE = 80, SPOT = 50, SHARED = 400; // metres: how far DOC's line may be from the map's, the steps looked at, and how much they must share
const FAR = 3000; // metres from a hut or road end on one of DOC's trips to a track with the trip's name

/** The numbers of the lines that make up the track that line `i` is part of: those of the same name that carry on from each other. One with no name is only itself. */
export function wholeTrack(net, i) {
  const { name } = net.lines[i];
  if (!name) return [i];
  const same = net.lines.flatMap((l, k) => (l.name === name && k !== i ? [k] : [])), on = [i], tips = (k) => { const l = net.lines[k]; return [l.points[0], l.points.at(-1)]; };
  for (let n = 0; n < on.length; n++) {
    const mine = net.lines[on[n]], ends = tips(on[n]);
    for (const k of [...same]) {
      const l = net.lines[k];
      if (![l.a, l.b].some((x) => x === mine.a || x === mine.b) && !tips(k).some((p) => ends.some((q) => distance(p[0], p[1], q[0], q[1]) <= BREAK))) continue;
      on.push(k); same.splice(same.indexOf(k), 1);
    }
  }
  return on.sort((a, b) => a - b);
}

/** Hours each way along one line, or null where plans never go: { there, back }. */
function hoursOn(net, l) {
  const step = (from, back) => net.steps.get(from)?.find((s) => s.e === l && s.back === back)?.hours, there = step(l.a, false), back = step(l.b, true);
  return there === undefined || back === undefined ? null : { there, back };
}
/**
 * The climb and hours from one end of some lines to the other, or null where they branch, loop, have a gap or are closed, as there is then no one way along.
 * { km, up, down, there, back, from, to }, where from and to are the ends, as [lat, lon].
 */
export function throughWay(net, parts) {
  const at = new Map();
  for (const i of parts) for (const n of [net.lines[i].a, net.lines[i].b]) at.set(n, [...(at.get(n) ?? []), i]);
  const tips = [...at].filter(([, on]) => on.length === 1).map(([n]) => n);
  if (tips.length !== 2 || [...at.values()].some((on) => on.length > 2)) return null;
  const out = { km: 0, up: 0, down: 0, there: 0, back: 0 }, left = new Set(parts);
  let n = tips[0];
  while (left.size) {
    const i = at.get(n).find((k) => left.has(k));
    if (i === undefined) return null;
    left.delete(i);
    const l = net.lines[i], h = hoursOn(net, l), turned = l.a !== n;
    if (!h) return null;
    out.from ??= turned ? l.points.at(-1) : l.points[0];
    out.to = turned ? l.points[0] : l.points.at(-1);
    out.km += l.km; out.up += turned ? l.down : l.up; out.down += turned ? l.up : l.down;
    out.there += turned ? h.back : h.there; out.back += turned ? h.there : h.back;
    n = turned ? l.a : l.b;
  }
  return out;
}

const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Which way it is from one end to the other, and back, or null where they are too close to say. */
export function heading(p, q) {
  if (distance(p[0], p[1], q[0], q[1]) < 50) return null;
  const i = (Math.round(Math.atan2((q[1] - p[1]) * Math.cos(p[0] * Math.PI / 180), q[0] - p[0]) / (Math.PI / 4)) + 8) % 8;
  return [WINDS[i], WINDS[(i + 4) % 8]];
}

const boxOf = (lines) => lines.flat().reduce((b, [lat, lon]) => [Math.min(b[0], lat), Math.max(b[1], lat), Math.min(b[2], lon), Math.max(b[3], lon)], [Infinity, -Infinity, Infinity, -Infinity]);
const PAD = 0.004; // degrees, over 300 m
const inBox = (b, lat, lon) => lat > b[0] - PAD && lat < b[1] + PAD && lon > b[2] - PAD && lon < b[3] + PAD;
/** Whether some lines go along others and do not only cross them: 400 m of the way, or half of a shorter one. */
export function goesAlong(lines, others) {
  const box = boxOf(others);
  let on = 0, all = 0;
  for (const l of lines) for (let i = 1; i < l.length; i++) {
    const [a, b] = [l[i - 1], l[i]], long = distance(a[0], a[1], b[0], b[1]), n = Math.max(1, Math.round(long / SPOT));
    all += long;
    for (let k = 0; k < n; k++) {
      const lat = a[0] + (b[0] - a[0]) * (k + 0.5) / n, lon = a[1] + (b[1] - a[1]) * (k + 0.5) / n;
      if (inBox(box, lat, lon) && others.some((o) => against(o, lat, lon).m <= CLOSE)) on += long / n;
    }
  }
  return on > 0 && on >= Math.min(SHARED, all / 2);
}
const same = (name) => plain(name).replace(/[^a-z0-9]+/g, ' ').trim();
/** Metres from a place to the nearest of some lines. */
const gapTo = (lines, lat, lon) => Math.min(...lines.map((l) => against(l, lat, lon).m));
/**
 * DOC's longer trips on a track. The site has no line for these, only the huts and road ends they pass, so they go by name (named)
 * or by a hut that is on both (past), which does not promise that the trip takes this track.
 */
export function longTrips(name, lines, huts, on, days) {
  const known = new Set(days.map((w) => w.link)), here = new Set(on.map((h) => h.id)), spot = new Map(huts.map((h) => [h.id, [h.lat, h.lon]]));
  const out = { named: [], past: [] };
  for (const w of docWalks) {
    if (known.has(w.link)) continue;
    if (name && same(w.name) === same(name) && [...w.huts.map((id) => spot.get(id)).filter(Boolean), ...w.ends].some((p) => gapTo(lines, p[0], p[1]) <= FAR)) out.named.push(w);
    else if (w.huts.some((id) => here.has(id))) out.past.push(w);
  }
  return out;
}

export function createTrackPage({ esc, kms, hrs, metres, ui, networks, huts, places, alerts, walks, pace, walked }) {
  /** What to have open for a tapped line, or null if its tracks are not here. */
  function find(region, line) {
    const net = networks[region], l = net?.lines[line];
    return l ? { region, line, name: l.name, parts: wholeTrack(net, line) } : null;
  }
  const linesOf = (t) => t.parts.map((i) => networks[t.region].lines[i]);
  const points = (t) => linesOf(t).map((l) => l.points);
  const facts = new WeakMap(); // track -> what is on it, as the page is drawn again and again
  function factsOf(t) {
    const days = walks.all();
    if (facts.get(t)?.days === days) return facts.get(t);
    const lines = points(t), box = boxOf(lines), near = (p) => inBox(box, p.lat, p.lon) && gapTo(lines, p.lat, p.lon) <= BESIDE;
    const on = huts.filter(near), touch = ([lat, lon]) => inBox(box, lat, lon);
    const mine = (days ?? []).filter((w) => w.lines.some((l) => l.some(touch)) && goesAlong(lines, w.lines));
    const f = { days, huts: on, ends: places.filter((p) => p.region === t.region && !on.some((h) => h.id === p.id) && !p.camp && near(p)), walks: mine, trips: longTrips(t.name, lines, huts, on, days ?? []) };
    facts.set(t, f);
    return f;
  }
  const docLink = (w) => `<li><span><a href="https://www.doc.govt.nz/link/${w.link}.aspx" target="_blank" rel="noopener">${esc(w.name)}</a>${w.time ? `<br><small>${esc(w.time)}</small>` : ''}</span></li>`;
  function way(net, parts) {
    const w = throughWay(net, parts), p = pace() ?? 1;
    if (!w) return '';
    const time = (h) => hrs(Math.max(1, Math.round(h * p * 12)) / 12), wind = heading(w.from, w.to); // to 5 minutes, as it is only a guide
    const say = (to, h, up) => `<li>${to}: about <b>${time(h)}</b>, climbing ${metres(up)}</li>`;
    return `<ul class="ways">${say(wind ? `Heading ${wind[0]}` : 'One way', w.there, w.up)}${say(wind ? `Heading ${wind[1]}` : 'The other way', w.back, w.down)}</ul>`;
  }
  function view(t) {
    const net = networks[t.region], back = '<button class="back" data-back>Done</button>';
    if (!net) return `${back}<p role="status">Loading the tracks…</p>`;
    if (!walks.all()) walks.load().then(() => { if (ui.open?.path === t) walks.redraw(); });
    const lines = linesOf(t), tapped = net.lines[t.line], f = factsOf(t), km = lines.reduce((n, l) => n + l.km, 0);
    const top = lines.map((l) => l.top).reduce((a, b) => (b && (!a || b[2] > a[2]) ? b : a), null), done = walked(t.region, t.parts);
    const all = way(net, t.parts), piece = t.parts.length > 1 && way(net, [t.line]), shut = lines.filter((l) => l.kind === 'closed').length, rough = lines.some((l) => !isFormed(l.kind) && l.kind !== 'closed' && !isUnofficial(l.kind));
    const unofficial = [...new Set(lines.map((l) => l.kind).filter(isUnofficial))];
    return `${back}<h2>${esc(t.name || (isFormed(tapped.kind) ? 'Track with no name' : 'Route with no name'))}</h2>
      <div class="figs"><div><b>${kms(km)} km</b><span>of track</span></div>${top ? `<div><b>${metres(top[2])}</b><span>highest point</span></div>` : ''}${done >= 0.1 ? `<div><b>${kms(done)} km</b><span>walked</span></div>` : ''}</div>
      ${shut ? `<p class="access"><b>${shut === lines.length ? 'Closed or no longer kept up.' : 'Part of this is closed or no longer kept up.'}</b> Check with DOC before you go.</p>` : ''}
      ${rough ? `<p>${lines.every((l) => l.kind === 'route') ? 'This is a route' : 'Some of this is a route'}, so it may be unmarked.</p>` : ''}${unofficial.map((k) => `<p>${kindName(k)}.</p>`).join('')}
      ${all}${t.parts.length > 1 ? `<h3>The piece you tapped</h3><p>${kms(tapped.km)} km, from one junction to the next.</p>${piece || ''}` : ''}
      ${alerts().onTrack(points(t), [t.name, ...f.trips.named.map((w) => w.name)].filter(Boolean))}
      ${f.walks.length ? `<h3>DOC walks along here</h3>${walks.rows(f.walks)}` : f.days ? '' : '<p role="status">Loading DOC\'s walks…</p>'}
      ${f.trips.named.length ? `<h3>DOC's page</h3><ul class="links">${f.trips.named.map(docLink).join('')}</ul>` : ''}
      ${f.huts.length ? `<h3>Huts on it</h3><div class="mine">${f.huts.map((h) => `<button data-hut="${h.id}">${esc(h.name)}</button>`).join('')}</div>` : ''}
      ${f.ends.length ? `<h3>Road ends</h3>${f.ends.map((e) => endRow(e, 'Access notes and huts from here', esc)).join('')}` : ''}
      ${f.trips.past.length ? `<h3>Longer DOC trips past its huts</h3><ul class="links">${f.trips.past.map(docLink).join('')}</ul><p><small>These go to a hut on this track, but may come and go another way.</small></p>` : ''}
      <p><small>${all || piece ? 'Times are worked out from distance and climb, and are a guide only. ' : ''}DOC's pages need reception. Track lines: LINZ and the Department of Conservation, CC BY 4.0${unofficial.length ? ', and the source named above' : ''}.</small></p>`;
  }
  /** Its lines for the maps. */
  const drawn = (t) => (networks[t.region] ? [{ way: { parts: linesOf(t).map((l) => ({ points: l.points, formed: isFormed(l.kind), unofficial: isUnofficial(l.kind) })) } }] : []);
  return { find, view, lines: drawn, points };
}
