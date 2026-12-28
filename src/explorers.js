// Follow the explorers: early journeys over the ranges, each with a line on both maps and its story told place by place.
// They are src/data/explorers.json, drawn by scripts/explorers.py from the places each account names. They come with the site,
// so they work with no reception.
import { climbSign } from './steep.js';
import { distance, regionById } from './geo.js';
import { decode } from './network.js';

const INK = '#1d1a16'; // the line's colour, unlike any track or plan
const GAP = 60; // metres: a line is filled in to this, so that it lies on the ground
/** A journey with its line as points and the distance along it at each, in km. */
export function unpack(j) {
  const ends = decode(j.line), points = [ends[0]], km = [0];
  ends.slice(1).forEach((b, i) => {
    const a = ends[i], m = distance(a[0], a[1], b[0], b[1]), n = Math.max(1, Math.ceil(m / GAP)), from = km.at(-1);
    for (let k = 1; k <= n; k++) { points.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); km.push(from + m * k / n / 1000); }
  });
  const scale = km.at(-1) / j.km;
  return { ...j, points, along: km, stops: j.stops.map((s, i, all) => ({ ...s, id: `explorer/${j.id}/${i}`, no: i + 1, step: true, lat: s.at[0], lon: s.at[1], km: i === all.length - 1 ? km.at(-1) : s.km * scale })) };
}
/** Which stop someone this far along has come to, from 0. */
export const stopAt = (stops, km) => Math.max(0, stops.findLastIndex((s) => s.km <= km + 0.02));
/** Seconds the flight waits at a stop, so that most of its words can be read before the map moves on. */
export const waitFor = (s) => Math.min(15, Math.max(4, `${s.text} ${s.quote?.[0] ?? ''}`.split(/\s+/).length / 4));
/** How long the moving part of a flight takes, and how far off the camera keeps. */
export const flightOf = (km) => ({ secs: Math.min(110, Math.max(35, km * 1.5)), far: Math.min(7500, 4300 + km * 28) });
/** The number of a stop, for both maps and the page. */
export const stepSign = (s) => (s.climb ? climbSign(s) : `<svg viewBox="0 0 24 24" class="stepsign" aria-hidden="true"><circle class="b" cx="12" cy="12" r="10.4"/><text x="12" y="16.8" text-anchor="middle">${s.no}</text></svg>`);
export const stepTitle = (s) => s.name;

/** The shape of a journey's line, small. */
export function sketch({ points }) {
  const wide = Math.cos(points[0][0] * Math.PI / 180), xy = points.map(([lat, lon]) => [lon * wide, -lat]), xs = xy.map((p) => p[0]), ys = xy.map((p) => p[1]);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0, k = 36 / Math.max(w, h);
  const at = ([x, y]) => `${((x - x0 - w / 2) * k + 24).toFixed(1)} ${((y - y0 - h / 2) * k + 24).toFixed(1)}`, every = Math.max(1, Math.floor(xy.length / 60));
  const some = xy.filter((_, i) => i % every === 0 || i === xy.length - 1), [ax, ay] = at(xy[0]).split(' '), [bx, by] = at(xy.at(-1)).split(' ');
  return `<svg viewBox="0 0 48 48" class="jsketch" aria-hidden="true"><path d="M${some.map(at).join('L')}"/><circle cx="${ax}" cy="${ay}" r="2.6"/><circle class="to" cx="${bx}" cy="${by}" r="3.4"/></svg>`;
}

export function createExplorers({ esc, kms, ui, look, here, areaName, go, goThere, show, redraw, drawLines, fly }) {
  let all = null, asked = null;
  const load = () => (asked ??= import('./data/explorers.json').then((d) => { all = d.default.map(unpack); redraw(); }, () => { asked = null; }));
  const nameOf = (id) => regionById(id).gap ? regionById(id).name : areaName(id);
  const row = (j) => `<li><button class="journey" data-journey="${j.id}">${sketch(j)}<span><strong>${esc(j.name)}</strong><small>${esc(j.who)}, ${j.year}</small><small>${esc(nameOf(j.region))} · ${kms(j.km)} km</small></span></button></li>`;
  const button = () => (look.explorers ? '<button class="lines" data-journeys><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5"/><path d="M15.8 8.2 13.6 13.6 8.2 15.8 10.4 10.4z"/></svg><span>Follow the explorers</span></button>' : '');
  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Follow the explorers</h2>';
    if (!all) { load(); return `${head}<p role="status">Loading the journeys…</p>`; }
    const near = all.filter((j) => j.region === here()), rest = all.filter((j) => !near.includes(j)), list = (l) => `<ul class="journeys">${l.map(row).join('')}</ul>`;
    return `${head}<p>Fly over the ranges with the people who crossed them early on, and read what happened as you go. Most followed ways that Māori already knew, and many had Māori guides.</p>
      ${near.length ? `<h3>In ${esc(nameOf(here()))}</h3>${list(near)}<h3>Elsewhere</h3>` : ''}${list(rest)}`;
  }
  const quote = (s) => (s.quote ? `<blockquote>“${esc(s.quote[0])}”<cite>${esc(s.quote[1])}</cite></blockquote>` : '');
  function page(j) {
    return `<button class="back" data-journeys>All journeys</button><h2>${esc(j.name)}</h2><p class="jwho">${esc(j.who)}<br>${esc(j.when)} · about ${kms(j.km)} km</p>
      <button class="go" data-jfly>Follow the journey</button>
      <p>${esc(j.about)}</p>
      <ol class="jstops">${j.stops.map((s, i) => `<li><button data-jstop="${i}" aria-label="Show ${esc(s.name)} on the map">${stepSign(s)}<strong>${esc(s.name)}</strong></button>${s.when ? `<small>${esc(s.when)}</small>` : ''}<p>${esc(s.text)}</p>${quote(s)}</li>`).join('')}</ol>
      <p class="fine"><b>About the line.</b> Nobody drew one at the time. This is the easiest way on foot between the places in the story. ${esc(j.line)} Don't use it to plan a trip.</p>
      <p class="from">From ${j.sources.map(([name, url]) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>`).join('; ')}. Told in our own words, apart from the quotes.</p>
      ${j.sources.some(([name]) => /^Tararua Tramping Club/.test(name)) ? '<p class="fine">With thanks to the Tararua Tramping Club, who let us draw on what they have published.</p>' : ''}`;
  }
  /** What the flight's card says at a stop. */
  const card = (j, i) => {
    const s = j.stops[i];
    return `<div class="jtop"><small>${i + 1} of ${j.stops.length}${s.when ? ` · ${esc(s.when)}` : ''}</small><button data-jgo="-1" aria-label="The place before"${i ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button data-jgo="1" aria-label="The next place"${i < j.stops.length - 1 ? '' : ' disabled'}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></div><div class="jsay" tabindex="0"><strong>${esc(s.name)}</strong><p>${esc(s.text)}</p>${quote(s)}</div>`;
  };
  const lines = (j) => [{ from: j.stops[0], to: j.stops.at(-1), tint: INK, way: { parts: [{ points: j.points, formed: true }] } }];
  const drawMarks = () => show('setSteps', ui.open?.journey?.stops ?? []);
  async function open(j) {
    go({ journey: j }, 'explore');
    await goThere(j);
    if (ui.open?.journey === j) { drawLines(); show('frame', j.points); }
  }
  /** A stop's sign was tapped on a map: its words come into view. */
  function pick(s) {
    show('setOpenEnd', s.id);
    document.querySelector(`.jstops li:nth-child(${s.no})`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if ('journeys' in d) go({ journeys: true }, 'explore');
    else if (d.journey) { const j = all?.find((x) => x.id === d.journey); if (j) open(j); }
    else if (d.jstop) { const s = ui.open.journey.stops[d.jstop]; show('setOpenEnd', s.id); show('focus', s.lat, s.lon); }
    else if ('jfly' in d) fly(ui.open.journey);
    else return false;
    return true;
  }
  return { load, button, view, page, card, lines, drawMarks, pick, press };
}
