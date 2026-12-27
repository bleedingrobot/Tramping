// Te Araroa, the national trail from Cape Reinga to Bluff: its sections, and how much of each the recorded tramps have covered.
// The line is src/data/araroa.json, made by scripts/araroa.py from Te Araroa Trust's own files. It comes with the site, so it
// works with no reception. Like the other tracks walked, nothing is stored: it is worked out from the recordings each time.
import { fromWorld, onMap, regionById, sheetOf, toWorld } from './geo.js';
import { decode } from './network.js';
import { newKm, percent, walkedOf, warm } from './walked.js';

/** Stretches to list the sections under: the last section in each, and what to call it. */
const PARTS = [[25, 'Cape Reinga to Auckland'], [41, 'Auckland to Taumarunui'], [53, 'Taumarunui to Palmerston North'], [63, 'Palmerston North to Wellington'], [70, 'Queen Charlotte Sound to Lewis Pass'], [77, 'Lewis Pass to Lake Tekapo'], [85, 'Lake Tekapo to Queenstown'], [Infinity, 'Mavora Lakes to Bluff']];
const LEAST = 0.2; // km: less than this on one tramp is only crossing the trail
const WALKED = '#f2622e', LEFT = '#2f86e0';

/** A network of its own for each section, as walked.js measures all of a network at the scale of one latitude and this trail runs through twelve degrees of it. */
export function unpack({ season, sections }) {
  return { season, sections: sections.map((s) => { const points = decode(s.line); return { ...s, points, net: { lines: [{ points, km: s.km, kind: 'track', name: s.name }] } }; }) };
}
/** What some recordings cover: { km, done, extra, of }, in km, where extra is on the bypasses and of has walkedOf's answer for each section. */
export function progress(sections, recordings) {
  const out = { km: 0, done: 0, extra: 0, of: new Map() };
  for (const s of sections) {
    const w = walkedOf(s.net, recordings);
    out.of.set(s, w);
    if (s.bypass) out.extra += w.done; else { out.km += s.km; out.done += w.done; }
  }
  return out;
}
/** The pieces of a line on one area's map, as the 3D map has no ground beyond its edge. */
export function within(id, points) {
  const out = [];
  let piece = null;
  points.forEach((p, i) => {
    const on = onMap(id, p[0], p[1]), was = points[i - 1];
    if (on && !piece) out.push(piece = was ? [onEdge(id, was, p)] : []);
    if (on) piece.push(p);
    else if (piece) { piece.push(onEdge(id, p, was)); piece = null; }
  });
  return out.filter((x) => x.length > 1);
}
/** Where a line from a place off an area's map to one on it comes over the edge. */
function onEdge(id, off, on) {
  const r = regionById(id), a = toWorld(r, off[0], off[1]), b = toWorld(r, on[0], on[1]), wide = r.w / 2 * r.mpp, high = r.h / 2 * r.mpp;
  const f = Math.max(0, ...[[a.x, b.x, wide], [a.z, b.z, high]].map(([p, q, edge]) => (Math.abs(p) > edge ? (Math.sign(p) * edge - p) / (q - p) : 0)));
  const at = fromWorld(r, a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f);
  return [at.lat, at.lon];
}

/** The whole trail drawn small, with what is walked in orange. It has the shape of the country without needing a map. */
export function drawing(sections, of) {
  const all = sections.filter((s) => !s.bypass), H = 420, [n, s, w, e] = all.reduce((b, { points }) => points.reduce((c, [lat, lon]) => [Math.max(c[0], lat), Math.min(c[1], lat), Math.min(c[2], lon), Math.max(c[3], lon)], b), [-90, 90, 180, -180]);
  const tall = (lat) => Math.asinh(Math.tan(lat * Math.PI / 180)) * 180 / Math.PI, size = (H - 28) / (tall(n) - tall(s)), W = Math.ceil((e - w) * size + 28);
  const at = ([lat, lon]) => [(lon - w) * size + 14, (tall(n) - tall(lat)) * size + 14];
  const path = (points) => {
    let last = null;
    return points.map(at).filter((p, i) => { const keep = !last || i === points.length - 1 || Math.hypot(p[0] - last[0], p[1] - last[1]) > 1; if (keep) last = p; return keep; }).map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
  };
  const done = all.flatMap((x) => of.get(x).lines[0].done), [ax, ay] = at(all[0].points[0]), [bx, by] = at(all.at(-1).points.at(-1));
  return `<svg class="longway" viewBox="0 0 ${W} ${H}" role="img" aria-label="The trail from Cape Reinga to Bluff, with what you have walked in orange"><path class="all" d="${all.map((x) => path(x.points)).join('')}"/><path class="edge" d="${done.map(path).join('')}"/><path class="done" d="${done.map(path).join('')}"/><circle cx="${ax.toFixed(1)}" cy="${ay.toFixed(1)}" r="4"/><circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="4"/></svg>`;
}

export function createAraroa({ esc, plural, kms, ui, look, tramps, card, go, show, redraw, drawLines, goThere, here, flat }) {
  let trail = null, asked = null;
  const recordings = () => tramps().map((t) => t.points), now = () => progress(trail.sections, recordings());
  /** Loads the trail, and does the slow part of the working out a little at a time. */
  const load = () => (asked ??= import('./data/araroa.json').then(async (d) => {
    const got = unpack(d.default), all = recordings();
    for (const s of got.sections) await warm(s.net, all);
    trail = got;
    redraw();
  }).catch(() => { asked = null; }));
  /** Kilometres to a tenth while there are few of them. */
  const share = (done, km) => (done > 0 && done / km < 0.1 ? `${Math.max(0.1, done / km * 100).toFixed(1)}%` : `${percent(done, km)}%`);
  const meter = (done, km) => `<span class="meter"><i style="width:${done > 0 ? Math.max(1, done / km * 100).toFixed(1) : 0}%"></i></span>`;
  const isDone = (w) => percent(w.done, w.km) === 100;

  function button() {
    if (!look.araroa) return '';
    const w = trail && now();
    return `<button class="lines" data-araroa><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M8 2c1 5 7 4 8 8s-3 6 1 8M40 22c-4-2-3-6-8-7s-5 3-9 5M8 2h.01M40 22h.01"/></svg><span>Te Araroa<small>${!w ? 'The trail from Cape Reinga to Bluff' : w.done ? `${kms(w.done)} of ${kms(w.km)} km walked` : `${kms(w.km)} km, none walked yet`}</small></span></button>`;
  }
  const CREDIT = () => `Trail: <a href="https://www.teararoa.org.nz/trail-maps" target="_blank" rel="noopener">Te Araroa Trust, teararoa.org.nz</a>, ${esc(trail.season)}, simplified, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.`;
  const ALERTS = '<a href="https://www.teararoa.org.nz/trail-alerts" target="_blank" rel="noopener">The Trust\'s trail alerts</a> say what is closed or has moved. That link needs reception.';
  function row(s, w) {
    return `<li><button class="walk" data-stage="${s.n}"><strong>${esc(s.name)}</strong><b>${isDone(w) ? 'Done' : w.done ? `${kms(w.km - w.done)} km to go` : `${kms(s.km)} km`}</b>${w.done && !isDone(w) ? meter(w.done, w.km) : ''}${w.done || s.by ? `<small>${[w.done ? (isDone(w) ? `${kms(s.km)} km` : `${kms(w.done)} of ${kms(s.km)} km`) : '', s.by && 'By boat'].filter(Boolean).join(' · ')}</small>` : ''}</button></li>`;
  }
  const waiting = (title) => `<button class="back" data-back>Done</button><h2>${title}</h2><p role="status">Loading the trail…</p>`;
  function view() {
    if (!trail) { load(); return waiting('Te Araroa'); }
    const w = now(), main = trail.sections.filter((s) => !s.bypass), begun = main.filter((s) => w.of.get(s).done);
    let from = 0;
    const parts = PARTS.map(([to, name]) => { const some = main.filter((s) => s.n > from && s.n <= to); from = to; return { name, some, km: some.reduce((n, s) => n + s.km, 0), done: some.reduce((n, s) => n + w.of.get(s).done, 0) }; });
    return `<button class="back" data-back>Done</button><h2>Te Araroa</h2>
      <p>The long pathway, from Cape Reinga to Bluff.</p>
      <div class="longbox">${drawing(trail.sections, w.of)}<div><div class="won"><b>${kms(w.done)} km</b></div><p>walked of ${kms(w.km)} km${w.done ? `. That is ${share(w.done, w.km)} of the trail` : ''}.</p>
        <p>${begun.length ? `You have been on ${plural(begun.length, 'section')} of ${main.length}${begun.some((s) => isDone(w.of.get(s))) ? `, and finished ${begun.filter((s) => isDone(w.of.get(s))).length}` : ''}.` : tramps().length ? 'None of your recorded tramps has been on it yet.' : 'Add your tramps from Garmin and the parts on the trail are counted here.'}</p></div></div>
      ${w.done ? meter(w.done, w.km) : ''}
      ${begun.length ? `<h3>Sections you have started</h3><ul>${begun.map((s) => row(s, w.of.get(s))).join('')}</ul>` : ''}
      <h3>The whole trail</h3>
      ${parts.map((p) => `<details class="reach"><summary><span>${p.name}</span><small>${p.done ? `${kms(p.done)} of ` : ''}${kms(p.km)} km</small></summary><ul>${p.some.map((s) => row(s, w.of.get(s))).join('')}</ul></details>`).join('')}
      <p><small>It comes from your recorded tramps, so walks without a recording are not counted. A recording counts where it is within 60 m of the trail. The ferries are left out of the total, and so are the Trust's other ways around${w.extra >= 0.1 ? `, of which you have walked ${kms(w.extra)} km` : ''}.</small></p>
      <p><small>${ALERTS}</small></p><p><small>${CREDIT()}</small></p>`;
  }
  function stageView(s) {
    const w = now().of.get(s), main = trail.sections.filter((x) => !x.bypass), k = main.indexOf(s), of = s.bypass && trail.sections.find((x) => x.n === s.bypass);
    const mine = tramps().map((t) => ({ t, km: newKm(s.net, t.points, []) })).filter((x) => x.km >= LEAST).sort((a, b) => (b.t.date || '').localeCompare(a.t.date || ''));
    const around = trail.sections.filter((x) => x.bypass === s.n), step = (x, word) => (x ? `<button class="alt" data-stage="${x.n}">${word}: ${esc(x.name)}</button>` : '');
    return `<button class="back" data-araroa>Te Araroa</button><h2>${esc(s.name)}</h2>
      <div class="figs"><div><b>${kms(s.km)} km</b><span>long</span></div><div><b>${kms(w.done)} km</b><span>walked</span></div><div><b>${isDone(w) ? 'Done' : `${kms(w.km - w.done)} km`}</b><span>${isDone(w) ? 'end to end' : 'to go'}</span></div></div>
      ${meter(w.done, w.km)}
      <p>${of ? `Another way around part of ${esc(of.name)}. It is not in the trail's total. ` : ''}${s.by ? 'Some or all of this section is on the water. ' : ''}${w.done ? 'On the map, orange is walked and blue is still to go.' : 'It is the blue line on the map.'}</p>
      ${mine.length ? `<h3>Your tramps on it</h3>${mine.map(({ t, km }) => card(t, `${kms(km)} km on the trail`)).join('')}` : ''}
      ${around.length ? `<h3>Other ways around</h3><ul>${around.map((x) => row(x, now().of.get(x))).join('')}</ul>` : ''}
      ${of ? step(of, 'The trail') : `<h3>Along the trail</h3>${step(main[k - 1], 'North')}${step(main[k + 1], 'South')}`}
      <p><small>${ALERTS}</small></p><p><small>${CREDIT()}</small></p>`;
  }
  /** The open page's lines for showPlan. The overview is cut to the area in view on the 3D map, and whole on the flat one. */
  function lines(open, whole) {
    if (!trail) return [];
    const some = open.stage ? [open.stage] : trail.sections.filter((s) => !s.bypass), w = now(), left = [], done = [];
    for (const s of some) { left.push(...w.of.get(s).lines[0].todo); done.push(...w.of.get(s).lines[0].done); }
    return [[left, LEFT], [done, WALKED]].map(([list, tint]) => ({ tint, way: { parts: (whole ? list : list.flatMap((p) => within(here(), p))).map((points) => ({ points, formed: true })) } })).filter((l) => l.way.parts.length);
  }
  async function openStage(s) {
    go({ stage: s });
    const region = sheetOf(s.points) ?? sheetOf(s.points.slice(0, Math.ceil(s.points.length / 2)));
    if (region) await goThere({ region });
    if (ui.open?.stage !== s) return;
    drawLines();
    const inSight = flat() ? s.points : within(here(), s.points).flat();
    if (inSight.length) show('frame', inSight);
  }
  /** For a tramp's page: how much of it was on the trail. */
  function onTramp(t) {
    if (!look.araroa || !trail) return '';
    const some = trail.sections.filter((s) => !s.bypass).map((s) => ({ s, km: newKm(s.net, t.points, []) })).filter((x) => x.km >= LEAST), km = some.reduce((n, x) => n + x.km, 0);
    return km ? `<p><strong>${kms(km)} km of it was on Te Araroa:</strong></p><div class="mine">${some.map(({ s }) => `<button data-stage="${s.n}">${esc(s.name)}</button>`).join('')}</div>` : '';
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(d) {
    if (d.stage) { const s = trail?.sections.find((x) => x.n === +d.stage); if (s) openStage(s); } else if ('araroa' in d) { go({ araroa: true }); drawLines(); } else return false;
    return true;
  }
  return { load, button, view, stageView, lines, onTramp, press };
}
