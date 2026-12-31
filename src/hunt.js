// Where DOC lets people hunt with a permit, baked by scripts/bake_hunt.py from DOC's hunting permit areas.
import { regionById } from './geo.js';
import { project, shape, within } from './land.js';

/** The kinds of area, in the order they are drawn. The ones that ask more of a hunter are striped. */
export const KINDS = {
  p: { name: 'Open with a permit', color: '#c98a00', say: 'You need DOC\'s open area permit, which is free, and to keep to its conditions.' },
  r: { name: 'Restricted', color: '#7a3fb0', striped: true, say: 'The open area permit does not cover this. Ask DOC\'s local office which permit you need.' },
  x: { name: 'No hunting', color: '#c4202f', striped: true, say: 'DOC does not allow hunting here.' },
};
const FIRST = 'xrp'; // the strictest first
export const TYPES = {
  roar: 'A roar block. Rules may change for the roar, so check DOC\'s page.', ballot: 'Balloted for the roar. Then only those who drew this block may hunt it.',
  rha: 'A Recreational Hunting Area, kept for recreational hunters.', bird: 'Game birds. You also need a Fish & Game licence and DOC\'s game bird permit.',
};
export const DOGS = {
  none: 'No dogs.', yes: 'Allowed, under control at all times.', few: 'Allowed, in limited numbers.', permit: 'Only with a DOC dog permit.', kiwi: 'Only with a current kiwi aversion certificate.',
  'permit kiwi': 'Only with a DOC dog permit and a current kiwi aversion certificate.', 'few permit': 'Only with a DOC dog permit, in limited numbers.',
};
/** Unpacks an area's file: { id, date, edge, areas: [{ kind, name, type, animals, dogs, season, about, page, polygons: [{ rings, box }] }] }. */
export function readHunt(id, { read, words, areas }) {
  const { x0, y0, w, h } = regionById(id);
  return {
    id, date: read, edge: [x0, y0, x0 + w, y0 + h],
    areas: areas.map(([kind, name, type, animals, dogs, season, about, page, polygons]) => ({
      kind, name: words[name], type: words[type], animals: words[animals], dogs: words[dogs], season: words[season], about: words[about], page: words[page],
      polygons: polygons.map((p) => {
        const rings = p.map((r) => shape(r)), box = [Infinity, Infinity, -Infinity, -Infinity], a = rings[0];
        for (let i = 0; i < a.length; i += 2) { box[0] = Math.min(box[0], a[i]); box[1] = Math.min(box[1], a[i + 1]); box[2] = Math.max(box[2], a[i]); box[3] = Math.max(box[3], a[i + 1]); }
        return { rings, box };
      }),
    })),
  };
}
const got = new Map();
/** An area's hunting. Throws if it is not on this device and there is no reception. */
export function loadHunt(id) {
  if (!got.has(id)) {
    const job = fetch(`${import.meta.env?.BASE_URL ?? '/'}hunt/${id}.json`).then((r) => { if (!r.ok) throw new Error('The hunting areas did not load'); return r.json(); }).then((d) => readHunt(id, d));
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}
/** The hunting areas at a place, the strictest first, or null if no loaded map takes it in. */
export function huntAt(maps, lat, lon) {
  const [x, y] = project(lat, lon), here = maps.filter(({ edge }) => x >= edge[0] && x <= edge[2] && y >= edge[1] && y <= edge[3]);
  if (!here.length) return null;
  const found = new Map();
  for (const m of here) for (const a of m.areas) if (a.polygons.some((p) => x >= p.box[0] && x <= p.box[2] && y >= p.box[1] && y <= p.box[3] && within(p, x, y))) found.set([a.kind, a.name, a.type].join('|'), a);
  return [...found.values()].sort((a, b) => FIRST.indexOf(a.kind) - FIRST.indexOf(b.kind));
}

/** Paints the areas onto a canvas, taking the same settings as paintLand in land.js. */
export function paintHunt(ctx, maps, { x, y, scale, dot = 1, wash = 0.32 }) {
  const { width: w, height: h } = ctx.canvas, view = [x, y, x + w / scale, y + h / scale];
  const whole = maps.find(({ edge }) => edge[0] <= x + 0.01 && edge[1] <= y + 0.01 && edge[2] >= view[2] - 0.6 && edge[3] >= view[3] - 0.6);
  const seen = (whole ? [whole] : maps).flatMap(({ edge, areas }) => areas.map((a) => ({ a, edge, polygons: a.polygons.filter(({ box }) => box[0] < view[2] && box[2] > view[0] && box[1] < view[3] && box[3] > view[1]) }))).filter((s) => s.polygons.length);
  if (!seen.length) return false;
  /** Follows an area's outline. With `edge`, the sides that are only where the map was cut are left out. */
  const trace = ({ polygons }, edge) => {
    ctx.beginPath();
    for (const { rings } of polygons) for (const r of rings) for (let i = 0; i < r.length; i += 2) {
      const cut = edge && i && ((Math.abs(r[i] - r[i - 2]) < 0.05 && (Math.abs(r[i] - edge[0]) < 0.1 || Math.abs(r[i] - edge[2]) < 0.1)) || (Math.abs(r[i + 1] - r[i - 1]) < 0.05 && (Math.abs(r[i + 1] - edge[1]) < 0.1 || Math.abs(r[i + 1] - edge[3]) < 0.1)));
      ctx[i && !cut ? 'lineTo' : 'moveTo']((r[i] - x) * scale, (r[i + 1] - y) * scale);
    }
  };
  // Painted solid and then thinned together, so that areas that overlap do not show darker.
  for (const k of 'prx') for (const s of seen) if (s.a.kind === k) { trace(s); ctx.fillStyle = KINDS[k].color; ctx.fill('evenodd'); }
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = `rgba(0,0,0,${wash})`;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'source-over';
  const gap = 9 * dot, from = -(((x + y) * scale) % gap); // stripes that meet from one tile to the next
  for (const s of seen) if (KINDS[s.a.kind].striped) {
    ctx.save(); trace(s); ctx.clip('evenodd');
    ctx.beginPath();
    for (let d = from; d < w + h; d += gap) { ctx.moveTo(d, 0); ctx.lineTo(d - h, h); }
    ctx.strokeStyle = KINDS[s.a.kind].color; ctx.globalAlpha = 0.6; ctx.lineWidth = 2 * dot; ctx.stroke();
    ctx.restore();
  }
  ctx.lineJoin = 'round'; ctx.globalAlpha = 0.9; ctx.lineWidth = 1.5 * dot;
  for (const s of seen) { trace(s, s.edge); ctx.strokeStyle = KINDS[s.a.kind].color; ctx.stroke(); }
  ctx.globalAlpha = 1;
  return true;
}

// ---- The pop-up and the page -----------------------------------------------
const DOC = 'https://www.doc.govt.nz', HUNTING = `${DOC}/parks-and-recreation/things-to-do/hunting`;
const PERMIT = 'https://permits-licences.doc.govt.nz/open-area-hunting/pick-regions/', link = (href, text) => `<a href="${href}" target="_blank" rel="noopener">${text}</a>`;
const cap = (s) => s && s[0].toUpperCase() + s.slice(1);
export function createHunt({ esc, when, look }) {
  const chip = (k) => `<i class="lot${KINDS[k].striped ? ' striped' : ''}" style="--c:${KINDS[k].color}"></i>`;
  const row = (what, says) => (says ? `<div><dt>${what}</dt><dd>${esc(says)}</dd></div>` : '');
  function card(a, date) {
    const k = KINDS[a.kind], animals = a.animals || (/\b(deer|pigs?|goats?|chamois|tahr|wallab|sika|wapiti)\b/i.test(a.about) ? a.about : '');
    return `<b>${chip(a.kind)}${esc(k.name)}</b><small>${esc(a.name)}</small><p>${k.say}</p>${a.kind === 'x' ? '' : `<dl class="huntfacts">${row('Animals', cap(animals) || 'DOC does not say.')}${row('Dogs', DOGS[a.dogs] ?? 'DOC does not say. A permit alone does not let you take one.')}${row('Seasons', a.season)}${row('Note', TYPES[a.type])}</dl>`}
      <p class="huntlinks">${a.kind === 'p' ? link(PERMIT, 'Get a permit') : ''}${link(a.page ? DOC + a.page : `${HUNTING}/`, a.page ? 'DOC\'s page' : 'DOC on hunting')}</p><small>From DOC, ${esc(when(date))}. It may have changed.</small>`;
  }
  /** What the pop-up says about a place. found is from huntAt. */
  function spot(found, date) {
    if (!found) return '<b>Not checked here</b><p>The hunting areas for this spot have not loaded.</p>';
    const more = '<button class="rockmore" data-hunt>What the colours mean</button>';
    if (!found.length) return `<b>Not a DOC hunting area</b><p>DOC does not list this spot for hunting. If it is private or council land, you need the owner's permission.</p>${more}`;
    return found.slice(0, found[0].kind === 'x' ? 1 : 3).map((a) => card(a, date)).join('<hr>') + more;
  }
  function view(date) {
    return `<button class="back" data-back>Done</button><h2>Hunting areas</h2>
      <p>Where the Department of Conservation lets people hunt. If you are tramping, it also shows where you may meet hunters.</p>
      <button class="switch" role="switch" aria-checked="${look.hunting}" data-switch="hunting"><span>Show them on the maps<small>Tap a spot to see its animals, dog rules and permit</small></span><i></i></button>
      <button class="alt" data-huntlog>My hunts and private spots</button>
      <h3>What the colours mean</h3><ul class="landkey">${Object.keys(KINDS).map((k) => `<li>${chip(k)}<span><b>${KINDS[k].name}</b><small>${KINDS[k].say}</small></span></li>`).join('')}</ul>
      <h3>No colour</h3><p>DOC does not list it, so it is not open to hunt on a DOC permit. On private land, ask the owner.</p>
      <p class="access"><b>Check with DOC before every hunt.</b> Areas close, rules change, and these edges can be some metres out, so do not judge a boundary by them.</p>
      <h3>DOC's main rules</h3><ul><li>Carry a permit for the area you are in. With a firearm, you need a firearms licence too.</li><li>Identify your target beyond all doubt.</li><li>No shooting near huts, tracks, campsites, road ends or other public places, or within 500 m of a Great Walk hut or track.</li><li>No hunting in the dark: from half an hour after sunset to half an hour before sunrise.</li><li>No dogs unless the area's own rules allow them.</li></ul>
      <p>${link(PERMIT, 'Get an open area permit')}<br>${link(`${HUNTING}/permits-and-licences/permit-conditions/`, 'All the permit conditions')}<br>${link('https://www.doc.govt.nz/nature/pests-and-threats/pesticide-summaries/', 'Where poison has been laid')}</p>
      <p><small>Source: ${link('https://doc-deptconservation.opendata.arcgis.com/', 'Department of Conservation')}, CC BY 4.0, with outlines eased slightly.${date ? ` Taken from DOC on ${esc(when(date))}, so it may be out of date.` : ''} The areas work without reception where you keep the map. The links need a connection.</small></p>`;
  }
  return { spot, view };
}
