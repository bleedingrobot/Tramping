// The flat topo map, with this device's position. It takes the same calls as the 3D map in map.js.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MAPS } from './geo.js';
import { WIDEST, nearestTile } from './packs.js';
import { createSweep } from './sweep.js';
import { against, pinKind, pinSign } from './pins.js';
import { nameSign } from './names.js';
import { gather } from './near.js';
import { SIGN } from './roadends.js';
import { paintLand } from './land.js';
import { paintSignal } from './signal.js';
import { paintIce } from './ice.js';
import { TENT } from './camps.js';
import { tideSign } from './tides.js';
import { fallSign } from './falls.js';
import { choose, reach, slant, upright, write } from './waters.js';
import { koreroSign } from './korero.js';
import { lostSign, title as lostTitle } from './lost.js';
import { wreckSign } from './wrecks.js';
import { strangeSign, told as strangeTold } from './strange.js';
import { bridgeSign, KINDS as BRIDGES, title as bridgeTitle } from './bridges.js';
import { stepSign } from './explorers.js';
import { dipSign, title as dipTitle } from './dips.js';
import { caveSign, what as caveKind } from './caves.js';
import { KINDS as RELICS, relicSign } from './relics.js';
import { treeSign } from './trees.js';
import { spotSign, title as spotTitle } from './mystery.js';
import { troutSign } from './trout.js';
import { coastSign, title as coastTitle, what as coastWhat } from './coast.js';
import { arrows } from './routes.js';
import { GLOW, createGlow } from './glow.js';
import { AQUA } from './mapkey.js';
import { createTurner } from './turn.js';
import { fit } from './angles.js';
import { onRest } from './hover.js';

const SHARP = devicePixelRatio > 1 ? 1 : 0; // draw the next zoom's tiles at half size on phone screens
const NATIVE = 15; // the closest zoom there are tiles for
const SEA = '#d0e7f4'; // as LINZ draws it. Tiles of open sea are not packed

const TopoLayer = L.GridLayer.extend({
  createTile({ x, y, z }, done) {
    const { year } = this.options, box = document.createElement('div');
    box.stop = new AbortController();
    nearestTile(z + SHARP, x, y, box.stop.signal, year).then((got) => {
      if (!got) { if (!year) box.style.background = SEA; return done(null, box); }
      const img = document.createElement('img'), url = URL.createObjectURL(got.blob), wide = 100 * 2 ** got.up;
      img.alt = '';
      img.style.cssText = `position:absolute;width:${wide}%;height:${wide}%;left:${-100 * (x % 2 ** got.up)}%;top:${-100 * (y % 2 ** got.up)}%`;
      box.style.overflow = 'hidden';
      img.onload = () => { URL.revokeObjectURL(url); done(null, box); };
      img.onerror = () => { URL.revokeObjectURL(url); img.remove(); done(new Error('Not a picture'), box); }; // or the browser shows its broken-picture sign
      img.src = url;
      box.append(img);
    }, (e) => done(e, box));
    return box;
  },
});
/** Public access land or rock, painted between the map and the tracks. */
const LandLayer = L.GridLayer.extend({
  createTile({ x, y, z }) {
    const c = document.createElement('canvas'), dot = Math.min(devicePixelRatio, 2), wide = 256 * 2 ** (12 - z);
    c.width = c.height = 256 * dot;
    (this.paint ?? paintLand)(c.getContext('2d'), this.lands ?? [], { x: x * wide, y: y * wide, scale: 256 * dot / wide, dot });
    return c;
  },
});
/** The ice of the Ice Age, under them both. */
const IceLayer = L.GridLayer.extend({
  createTile({ x, y, z }) {
    const c = document.createElement('canvas'), dot = Math.min(devicePixelRatio, 2), wide = 256 * 2 ** (12 - z);
    c.width = c.height = 256 * dot;
    paintIce(c.getContext('2d'), this.areas ?? [], { x: x * wide, y: y * wide, scale: 256 * dot / wide });
    return c;
  },
});
/** Where a phone is likely to have a signal, over that. */
const SignalLayer = L.GridLayer.extend({
  createTile({ x, y, z }) {
    const c = document.createElement('canvas'), dot = Math.min(Math.ceil(devicePixelRatio), 2), wide = 256 * 2 ** (12 - z);
    c.width = c.height = 256 * dot;
    paintSignal(c.getContext('2d'), this.areas ?? [], { x: x * wide, y: y * wide, scale: 256 * dot / wide, dot });
    return c;
  },
});

export function createTopo({ box, panel, icon, onTap, onHover, onTramp, onTrack, onPick, onEnd, onCamp, onTide, onName, onFall, onDip, onBridge, onCave, onCoast, onRelic, onLost, onKorero, onStep, onWreck, onTree, onStrange, onSecret, onTrout, onDrag, onMove, onLook, onTurn, onPhotos, onPins, setThumb }) {
  // The panel covers part of the map, so "the middle" is the middle of what can be seen.
  const height = () => (document.body.classList.contains('placing') ? 0 : parseFloat(panel.style.getPropertyValue('--ph')) || panel.offsetHeight); // where it is heading, if it is still moving
  const map = L.map(box, { zoomControl: false, attributionControl: false, minZoom: 6, maxZoom: 18, zoomSnap: 0.5, center: [-40.8, 175.4], zoom: 10 });
  /** The middle of what the panel leaves in sight, on the screen. */
  function middle() {
    const { width: w, height: h } = turner.screen(), phone = innerWidth <= 760;
    return [(w + (phone ? 0 : panel.offsetWidth)) / 2, (h - (phone ? Math.min(height(), h * 0.56) : 0)) / 2];
  }
  const turner = map.turner = createTurner(map, { middle, onTurn, onRest: () => { drawWaters(); pitch(); } });
  const layer = new TopoLayer({ tileSize: 256 >> SHARP, maxNativeZoom: NATIVE - SHARP, minNativeZoom: WIDEST - SHARP, keepBuffer: 3 }).addTo(map);
  layer.on('tileunload', (e) => e.tile.stop.abort());
  const land = new LandLayer({ tileSize: 256, minZoom: 6, keepBuffer: 1, updateWhenZooming: false, zIndex: 2 });
  const ice = new IceLayer({ tileSize: 256, minZoom: 6, keepBuffer: 1, updateWhenZooming: false, zIndex: 2 });
  const signal = new SignalLayer({ tileSize: 256, minZoom: 6, keepBuffer: 1, updateWhenZooming: false, zIndex: 3 });
  const tapped = ({ latlng: { lat, lng: lon } }) => { const m = 156543 * Math.cos(lat * Math.PI / 180) / 2 ** map.getZoom(); return { lat, lon, reach: 10 * m, gap: (points) => against(points, lat, lon).m / m }; };
  map.on('click', (e) => onTap(tapped(e)));
  // A mouse over a planned or recorded tramp is an arrow. Leaflet marks the signs and the lines that take their own taps.
  onRest(box, (e) => box.classList.toggle('over', !e.buttons && onHover(tapped({ latlng: map.mouseEventToLatLng(e) }))));
  /** A tap on a track is for the tramp that went along it. Where there is none, it says what the track is. */
  function sayTrack(layer, label, first = onTramp, room = {}) {
    const words = L.popup({ autoPanPaddingTopLeft: [20, 60], ...room }).setContent(label);
    return layer.on('click', (e) => { L.DomEvent.stop(e); if (!first(tapped(e))) words.setLatLng(e.latlng).openOn(map); }).on('remove', () => words.close());
  }
  const old = createSweep({ map, turner, height, tiles: (year) => new TopoLayer({ tileSize: 256 >> SHARP, maxNativeZoom: NATIVE - SHARP, minNativeZoom: WIDEST - SHARP, keepBuffer: 1, pane: 'old', year }) });
  const paths = L.layerGroup().addTo(map), walked = L.layerGroup().addTo(map), led = L.layerGroup().addTo(map), brush = L.canvas({ padding: 0.3, tolerance: 8 });
  const lines = L.layerGroup().addTo(map), marks = new Map();
  // ---- Guided routes -----------------------------------------------------
  // The arrows have a pane of their own over the lines, so that a plan along a route does not hide which way it goes.
  Object.assign(map.createPane('arrows').style, { zIndex: 450, pointerEvents: 'none' });
  const heads = L.layerGroup().addTo(map), nib = L.canvas({ padding: 0.3, pane: 'arrows' });
  let guided = [];
  function drawArrows() {
    heads.clearLayers();
    if (map.getZoom() < 10.5) return;
    for (const r of guided) if (r.pointed) {
      const flat = r.points.map((p) => { const q = map.project([p[0], p[1]]); return [q.x, q.y]; });
      for (const a of arrows(flat, r.way === 'one' ? 46 : 100, 7)) L.polygon(a.map((q) => map.unproject(q)), { renderer: nib, pane: 'arrows', color: '#fff', weight: 2, fillColor: '#00606b', fillOpacity: 1, interactive: false }).addTo(heads);
    }
  }
  map.on('zoomend', drawArrows);

  /** Shows all of some places, in the part of the map the panel leaves clear. */
  function show(points, { most = map.getMaxZoom(), ...opts } = {}) {
    const { width: w, height: h } = turner.screen(), room = innerWidth <= 760 ? [30, 40, w - 70, h - height() - 20] : [panel.offsetWidth + 40, 40, w - 80, h - 40];
    const { zoom, middle: [x, y] } = fit(points.map((p) => { const q = map.project(p, 0); return [q.x, q.y]; }), room, [w, h], turner.angle, { most, least: map.getMinZoom(), step: map.options.zoomSnap });
    map.setView(map.unproject([x, y], 0), zoom, opts);
  }
  function centre(ll, zoom = map.getZoom(), animate = true) {
    const shift = innerWidth <= 760 ? L.point(0, height() / 2) : L.point(-panel.offsetWidth / 2, 0);
    map.setView(map.unproject(map.project(ll, zoom).add(turner.back(shift)), zoom), zoom, { animate });
  }
  const line = (pts, { wide = 1, edge = '#fff', ...opts } = {}) => {
    L.polyline(pts, { color: edge, weight: 8 * wide, opacity: edge === AQUA ? 1 : 0.85, interactive: false }).addTo(lines);
    L.polyline(pts, { color: '#d6400f', weight: 4 * wide, interactive: false, ...opts }).addTo(lines);
  };

  /** Two stops, or more pairs of them, with no known track between: dots in no colour that a way has. */
  function noTrack(pts) { for (const o of [{ color: '#fff', weight: 5, opacity: 0.7 }, { color: '#4a545c', weight: 3 }]) L.polyline(pts, { ...o, dashArray: '0.1 9', interactive: false }).addTo(lines); }
  function drawLegs(legs, wide = 1) {
    for (const { from: a, to: b, way, tint } of legs) {
      if (way) for (const p of way.parts) line(p.points, { wide, ...(p.guides && { edge: AQUA }), ...(tint && { color: tint }), ...(p.unofficial ? { dashArray: '1 8' } : p.formed ? {} : { dashArray: '7 7' }) });
      else noTrack([[a.lat, a.lon], [b.lat, b.lon]]);
    }
  }

  // ---- The plan that is open ----------------------------------------------
  // Its arrows and light are on a canvas in a pane of their own, over the lines and under the signs.
  Object.assign(map.createPane('glow').style, { zIndex: 460, pointerEvents: 'none' });
  const shine = map.getPane('glow').appendChild(document.createElement('canvas'));
  let frame = 0, zooming = false;
  const glow = createGlow({
    canvas: shine,
    size: () => { const s = map.getSize(); return [s.x, s.y]; },
    place(pts, xy) {
      L.DomUtil.setPosition(shine, map.containerPointToLayerPoint([0, 0]));
      pts.forEach((p, i) => { const q = map.latLngToContainerPoint(p); xy[i * 2] = q.x; xy[i * 2 + 1] = q.y; });
      const c = map.getCenter();
      return 156543 * Math.cos(c.lat * Math.PI / 180) / 2 ** map.getZoom();
    },
  });
  /** Runs only while there is something to move and this map is the one in sight. */
  function run(now) {
    frame = 0;
    if (!document.body.classList.contains('topo')) return;
    if (!zooming) glow.tick(now);
    if (glow.moves) frame = requestAnimationFrame(run);
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(run); };
  map.on('zoomstart', () => { zooming = true; shine.style.visibility = 'hidden'; });
  map.on('zoomend', () => { zooming = false; shine.style.visibility = ''; wake(); });
  map.on('move zoomend viewreset resize', () => { if (zooming || !glow.on) return; glow.moved(); glow.tick(performance.now()); });
  /** The still part of it: a wide soft edge, a white one, and the line. Each is one path, so that where it is walked twice it is no darker. */
  function drawGlow(legs) {
    glow.set(legs); wake();
    const kinds = { formed: [], route: [], unofficial: [], none: [] }, guides = [];
    for (const { from: a, to: b, way } of legs) {
      for (const p of way?.parts ?? []) if (p.guides) guides.push(p.points.map((q) => [q[0], q[1]]));
      if (way) for (const p of way.parts) kinds[p.unofficial ? 'unofficial' : p.formed ? 'formed' : 'route'].push(p.points.map((q) => [q[0], q[1]]));
      else kinds.none.push([[a.lat, a.lon], [b.lat, b.lon]]);
    }
    const tracks = [...kinds.formed, ...kinds.route, ...kinds.unofficial], add = (pts, opts) => { if (pts.length) L.polyline(pts, { color: GLOW, interactive: false, ...opts }).addTo(lines); };
    add(tracks, { weight: 34, opacity: 0.2 });
    add(tracks, { weight: 23, opacity: 0.38 });
    add(tracks, { weight: 11, color: '#fff' });
    add(guides, { weight: 13, color: AQUA });
    add(kinds.formed, { weight: 6.5 });
    add(kinds.route, { weight: 6.5, dashArray: '11 10' });
    add(kinds.unofficial, { weight: 6.5, dashArray: '1 10' });
    if (kinds.none.length) noTrack(kinds.none);
  }

  // ---- Position ----------------------------------------------------------
  let dot = null, ring = null;
  /** Shows where this device is, or stops showing it. With `follow` the map keeps to it, and with `go` it closes in on it. */
  function setHere(fix, follow = false, go = false) {
    if (!fix) { dot?.remove(); ring?.remove(); dot = ring = null; return; }
    const at = [fix.lat, fix.lon];
    if (!dot) {
      ring = L.circle(at, { radius: fix.accuracy, color: '#1769d2', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(map);
      dot = L.marker(at, { icon: L.divIcon({ className: 'me', html: '<i></i>', iconSize: [22, 22] }), interactive: false, zIndexOffset: 1000 }).addTo(map);
    } else { ring.setLatLng(at).setRadius(fix.accuracy); dot.setLatLng(at); }
    if (go) centre(at, Math.max(map.getZoom(), 14)); else if (follow) centre(at);
    const el = dot.getElement();
    el.classList.toggle('moving', fix.heading !== null);
    if (fix.heading !== null) el.firstChild.style.transform = `rotate(calc(${fix.heading}deg + var(--turn, 0deg)))`;
  }
  // ---- Huts --------------------------------------------------------------
  let all = [], paint = { isBagged: () => false, openId: null };
  function dress(id, m) {
    const el = m.getElement();
    el.querySelector('svg').classList.toggle('v', paint.isBagged(id));
    el.classList.toggle('open', id === paint.openId);
  }
  /** Only the huts in view and just outside it have markers, as there are hundreds in the country. */
  function drawHuts() {
    const near = map.getBounds().pad(0.4);
    for (const h of all) {
      const here = near.contains([h.lat, h.lon]), m = marks.get(h.id);
      if (m && !here) { m.remove(); marks.delete(h.id); }
      if (m || !here) continue;
      const made = L.marker([h.lat, h.lon], { title: h.name, alt: h.name, icon: L.divIcon({ className: 'hutpin', html: icon(false), iconSize: [30, 30] }) }).on('click', () => onPick(h)).addTo(map);
      marks.set(h.id, made);
      dress(h.id, made);
    }
  }
  // ---- Place names with a story, waterfalls, hot springs, swimming spots, bridges and caves
  let tales = [], falls = [], dips = [], bridges = [], caves = [], coast = [], relics = [], losts = [], steps = [], wrecks = [], trees = [], stranges = [], secrets = [], trouts = [], koreros = [], openName = null;
  const told = new Map(), telling = L.layerGroup().addTo(map);
  function drawNames() {
    const near = map.getBounds().pad(0.3), zoom = map.getZoom();
    for (const s of [...steps, ...tales, ...falls, ...dips, ...bridges, ...caves, ...coast, ...relics, ...losts, ...wrecks, ...trees, ...stranges, ...secrets, ...trouts, ...koreros]) {
      const here = (s.step || zoom >= (s.tree || s.korero ? 9 : s.strange ? 9 : (s.fall || s.dip || s.bridge || s.cave || s.coast || s.relic || s.wreck) && s.name ? 11 : 12) || s.id === openName) && near.contains([s.lat, s.lon]), m = told.get(s.id);
      if (m && !here) { m.remove(); told.delete(s.id); }
      if (!m && here) told.set(s.id, L.marker([s.lat, s.lon], { title: s.korero ? s.name : s.trout ? s.name : s.step ? s.name : s.wreck ? s.name : s.strange ? s.name : s.secret ? spotTitle(s) : s.coast ? coastTitle(s) : s.lost ? lostTitle(s) : s.dip ? dipTitle(s) : s.bridge ? bridgeTitle(s) : s.name || 'Waterfall', alt: s.climb ? `Climb ${s.no}, ${s.name}` : s.korero ? `${s.name}, a Māori story` : s.trout ? `${s.name}, trout water` : s.cave ? `${s.name}, ${caveKind(s).toLowerCase()}` : s.step ? `${s.no}, ${s.name}` : s.wreck ? `${s.name}, plane wreck` : s.tree ? `${s.name}, giant or famous tree` : s.strange ? strangeTold(s) : s.secret ? `${spotTitle(s)}, mystery spot you have found` : s.coast ? `${s.name || 'Unnamed'}, ${coastWhat(s).toLowerCase()}` : s.lost ? `${s.name || 'Unnamed'}, lost hut` : s.dip ? `${dipTitle(s)}, ${s.hot ? 'hot spring' : 'swimming spot'}` : s.bridge ? `${bridgeTitle(s)}, ${BRIDGES[s.kind][0]}, ${s.long} metres` : s.relic ? `${s.name}, ${RELICS[s.kind].one.toLowerCase()}` : s.fall ? `${s.name || 'Unnamed'}, waterfall` : `${s.name}, the story of its name`, zIndexOffset: s.step ? 400 : s.strange || s.korero ? -150 : s.fall || s.dip || s.bridge || s.cave || s.coast || s.relic || s.lost || s.wreck || s.secret || s.tree || s.trout ? -250 : -200, icon: L.divIcon({ className: 'namepin', html: s.korero ? koreroSign() : s.trout ? troutSign() : s.cave ? caveSign(s) : s.step ? stepSign(s) : s.wreck ? wreckSign() : s.tree ? treeSign(s) : s.strange ? strangeSign(s) : s.secret ? spotSign(s) : s.coast ? coastSign(s) : s.lost ? lostSign(s) : s.dip ? dipSign(s) : s.bridge ? bridgeSign(s) : s.relic ? relicSign(s) : s.fall ? fallSign(s) : nameSign(s), iconSize: [26, 26], ...(s.strange && s.place === 'spot' && { iconAnchor: [-10, 36] }) }) }).on('click', () => (s.korero ? onKorero : s.trout ? onTrout : s.cave ? onCave : s.step ? onStep : s.wreck ? onWreck : s.strange ? onStrange : s.tree ? onTree : s.secret ? onSecret : s.coast ? onCoast : s.lost ? onLost : s.dip ? onDip : s.bridge ? onBridge : s.relic ? onRelic : s.fall ? onFall : onName)(s)).addTo(telling));
      told.get(s.id)?.getElement().classList.toggle('open', s.id === openName);
    }
    moveClimbs();
  }
  // ---- The names of rivers, lakes and the sea ------------------------------
  // The map has them printed, but too small to read until it is close.
  const PRINTED = 11.5;
  Object.assign(map.createPane('waters').style, { zIndex: 460, pointerEvents: 'none' });
  let waters = [];
  const written = L.layerGroup().addTo(map);
  function drawWaters() {
    written.clearLayers();
    const zoom = map.getZoom();
    if (zoom >= PRINTED || !waters.length) return;
    const size = turner.screen(), near = map.getBounds(), far = 156543 * Math.cos(map.getCenter().lat * Math.PI / 180) / 2 ** zoom * 700; // about how far off the 3D map would be
    const seen = waters.filter((w) => far < reach(w) && near.contains([w.lat, w.lon])).map((w) => {
      const p = turner.toScreen(map.latLngToContainerPoint([w.lat, w.lon])), deg = w.turn === null ? 0 : upright(w.turn - 90 + turner.angle * 180 / Math.PI);
      return { w, deg, p, x: p.x, y: p.y, d: far, state: { on: false, off: -Infinity } };
    });
    const boxes = [...marks.keys()].map((id) => { const p = turner.toScreen(map.latLngToContainerPoint(marks.get(id).getLatLng())); return [p.x - 13, p.y - 13, p.x + 13, p.y + 13, null]; });
    for (const b of document.querySelectorAll('#tools button, #lowbar, #seek')) { const r = b.getBoundingClientRect(); if (r.width) boxes.push([r.left, r.top, r.right, r.bottom, null]); }
    for (const { w, deg, p, x, y } of choose(seen, boxes, { inside: [0, 0, size.width, size.height], most: innerWidth <= 760 ? 22 : 45, now: 0 })) {
      const el = write(w);
      slant(el, deg);
      L.marker([w.lat, w.lon], { pane: 'waters', interactive: false, keyboard: false, icon: L.divIcon({ className: 'waterpin', html: el, iconSize: [0, 0], iconAnchor: [p.x - x, p.y - y] }) }).addTo(written);
    }
  }
  map.on('move zoomend resize', () => onLook());
  map.on('moveend', () => { drawHuts(); drawNames(); drawWaters(); onMove(inView()); });
  const n = 2 ** 20, at = (x, y) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, x / n * 360 - 180];
  const boxOf = (r) => L.latLngBounds(at(r.x0, r.y0), at(r.x0 + r.w, r.y0 + r.h));
  /** The areas on the screen, the nearest to its middle first. Far out there are too many to load, so only the one in the middle. */
  function inView() {
    const c = map.getCenter(), b = map.getBounds(), away = (r) => boxOf(r).getCenter().distanceTo(c);
    return MAPS.filter((r) => (map.getZoom() < 7.5 ? boxOf(r).contains(c) : boxOf(r).intersects(b))).sort((x, y) => away(x) - away(y)).map((r) => r.id);
  }
  // ---- Photos ------------------------------------------------------------
  let photos = [];
  const signs = L.layerGroup().addTo(map), tents = L.layerGroup().addTo(map), shores = L.layerGroup().addTo(map);
  const prints = L.layerGroup().addTo(map);
  // ---- Campsites -----------------------------------------------------------
  let pitched = [], ended = [], posts = []; // the campsites' markers, the road ends, and their markers
  /** Like the huts, only the signs in view and just outside it are on the page. */
  function drawStands() {
    const near = map.getBounds().pad(0.4);
    for (const [list, layer] of [[pitched, tents], [posts, signs]]) for (const t of list) {
      const here = near.contains(t.m.getLatLng());
      if (here !== t.on) { t.on = here; if (here) layer.addLayer(t.m); else layer.removeLayer(t.m); }
    }
  }
  map.on('moveend', drawStands);
  const STEPS = [[0, 0], [28, 0], [-28, 0], [0, -30], [56, 0], [-56, 0]]; // pixels
  const standIcon = (step, html = TENT) => L.divIcon({ className: 'endpin', html, iconSize: [26, 26], iconAnchor: [13 - STEPS[step][0], 25 - STEPS[step][1]] });
  /** Many campsites are right beside a hut or a car park, so a tent steps aside from their signs until the map is close enough to tell them apart. A road end does so from a hut if someone added it, or while a plan is open. */
  function pitch() {
    const close = map.getZoom() >= 11.5; // further out, a step would be kilometres
    const aside = new Map(posts.map((t) => [t.c, t]));
    for (const t of [...posts, ...pitched]) {
      if (t.html && !t.c.own && !planning && !t.step) continue;
      t.by ??= [...all.map((h) => [h, 0]), ...(t.html ? [] : ended.map((e) => [e, 12]))].filter(([p]) => p !== t.c && Math.abs(p.lat - t.c.lat) < 0.03 && Math.abs(p.lon - t.c.lon) < 0.04);
      if (!t.by.length) continue;
      const at = map.project([t.c.lat, t.c.lon]), signs = t.by.map(([p, up]) => { const q = turner.spun(map.project([p.lat, p.lon]).subtract(at)); const [x, y] = STEPS[aside.get(p)?.step ?? 0]; return [q.x + x, q.y - up + 12 + y]; }); // from the middle of the tent to the middle of each
      const step = !close || (t.html && !t.c.own && !planning) ? 0 : Math.max(0, STEPS.findIndex(([x, y]) => signs.every(([a, b]) => Math.abs(a - x) >= 24 || Math.abs(b - y) >= 24)));
      if (step !== t.step) { t.step = step; t.m.setIcon(standIcon(step, t.html)); }
    }
    moveClimbs();
  }
  let planning = false;
  /** The sign at the foot of a climb steps aside from anywhere the plan could stop, as it often starts there. */
  function moveClimbs() {
    const close = map.getZoom() >= 11.5;
    for (const s of steps) {
      const el = s.climb && told.get(s.id)?.getElement();
      if (!el) continue;
      const at = map.project([s.lat, s.lon]), near = (p) => Math.abs(p.lat - s.lat) < 0.03 && Math.abs(p.lon - s.lon) < 0.04;
      const taken = [...all.filter(near).map((p) => [p, 0, 0]), ...[...posts, ...pitched].filter((t) => near(t.c)).map((t) => [t.c, STEPS[t.step][0], STEPS[t.step][1] - 12])].map(([p, x, y]) => { const q = turner.spun(map.project([p.lat, p.lon]).subtract(at)); return [q.x + x, q.y + y]; });
      const [x, y] = (close && STEPS.find(([x, y]) => taken.every(([a, b]) => Math.abs(a - x) >= 25 || Math.abs(b - y) >= 25))) || STEPS[0];
      el.style.marginLeft = `${x - 13}px`; el.style.marginTop = `${y - 13}px`;
    }
  }
  function drawPhotos() {
    prints.clearLayers();
    for (const g of gather(photos.map((p) => ({ ...map.project([p.lat, p.lon]), p })), 46)) {
      const all = g.items.map((x) => x.p), first = all[0], html = `<img alt="">${all.length > 1 ? `<b>${all.length}</b>` : ''}`;
      const m = L.marker([first.lat, first.lon], { title: all.length > 1 ? `${all.length} photos` : 'Photo', icon: L.divIcon({ className: 'print', html, iconSize: [42, 42], iconAnchor: [21, 52] }), zIndexOffset: 200 });
      m.on('click', () => onPhotos(all.map((x) => x.id))).addTo(prints);
      setThumb(m.getElement().querySelector('img'), first.id);
    }
  }
  // ---- Track notes -------------------------------------------------------
  let pins = [];
  const flags = L.layerGroup().addTo(map);
  function drawPins() {
    flags.clearLayers();
    for (const g of gather(pins.map((p) => ({ ...map.project([p.lat, p.lon]), p })), 26)) {
      const all = g.items.map((x) => x.p), first = all[0], name = all.length > 1 ? `${all.length} track notes` : pinKind(first).name;
      L.marker([first.lat, first.lon], { title: name, alt: name, icon: L.divIcon({ className: 'pinflag', html: `${pinSign(first)}${all.length > 1 ? `<b>${all.length}</b>` : ''}`, iconSize: [34, 34], iconAnchor: [17, 40] }), zIndexOffset: 300 })
        .on('click', () => onPins(all.map((x) => x.id))).addTo(flags);
    }
  }
  map.on('zoomend', drawPhotos);
  map.on('zoomend', drawPins);
  map.on('zoomend', pitch);
  const size = () => { box.classList.toggle('far', map.getZoom() < 11.5); box.classList.toggle('farther', map.getZoom() < 8.5); };
  map.on('zoomend', size);
  size();
  map.on('dragstart', () => onDrag());

  const drawn = new Map(); // the points of a track -> { done, label, wipe } for the lines drawn for it
  return {
    setHuts(huts) { all = huts; drawHuts(); },
    setEnds(ends) {
      signs.clearLayers();
      ended = ends;
      for (const t of pitched) t.by = null;
      posts = ends.map((e) => ({ c: e, html: SIGN, step: 0, m: L.marker([e.lat, e.lon], { title: e.name, alt: e.name, zIndexOffset: e.own ? 300 : -100, icon: standIcon(0, SIGN) }).on('click', () => onEnd(e)) }));
      pitch(); drawStands();
    },
    /** While a plan is open, anywhere it could stop lies over all other signs, so that it can be tapped. */
    setPlanning(ids) { if (planning === !!ids) return; planning = !!ids; box.classList.toggle('planning', planning); pitch(); },
    setNames(list) { telling.clearLayers(); told.clear(); tales = list; drawNames(); },
    setWaters(list) { waters = list; drawWaters(); },
    setFalls(list) { telling.clearLayers(); told.clear(); falls = list; drawNames(); },
    setStrange(list) { telling.clearLayers(); told.clear(); stranges = list; drawNames(); },
    setWrecks(list) { telling.clearLayers(); told.clear(); wrecks = list; drawNames(); },
    setKorero(list) { telling.clearLayers(); told.clear(); koreros = list; drawNames(); },
    setLost(list) { telling.clearLayers(); told.clear(); losts = list; drawNames(); },
    setTrees(list) { telling.clearLayers(); told.clear(); trees = list; drawNames(); },
    setTrout(list) { telling.clearLayers(); told.clear(); trouts = list; drawNames(); },
    setSecrets(list) { telling.clearLayers(); told.clear(); secrets = list; drawNames(); },
    /** The swingbridges, footbridges, walkwires and cableways. */
    setBridges(list) { telling.clearLayers(); told.clear(); bridges = list; drawNames(); },
    setCaves(list) { telling.clearLayers(); told.clear(); caves = list; drawNames(); },
    /** The stops of the explorers' journey whose page is open. */
    setSteps(list) { telling.clearLayers(); told.clear(); steps = list; drawNames(); },
    setDips(list) { telling.clearLayers(); told.clear(); dips = list; drawNames(); },
    setCoast(list) { telling.clearLayers(); told.clear(); coast = list; drawNames(); },
    setRelics(list) { telling.clearLayers(); told.clear(); relics = list; drawNames(); },
    /** The place whose page is open: its sign is larger, and stays when the others go. */
    setOpenEnd(id) { openName = id; drawNames(); },
    setTides(list) {
      shores.clearLayers();
      for (const c of list) L.marker([c.lat, c.lon], { title: c.name, alt: `${c.name}, tide times`, zIndexOffset: -150, icon: L.divIcon({ className: 'namepin tidepin', html: tideSign(c), iconSize: [26, 26] }) }).on('click', () => onTide(c)).addTo(shores);
    },
    setCamps(camps) {
      tents.clearLayers();
      pitched = camps.map((c) => ({ c, step: 0, m: L.marker([c.lat, c.lon], { title: c.name, alt: c.name, zIndexOffset: c.own ? 300 : -200, icon: standIcon(0) }).on('click', () => onCamp(c)) }));
      pitch(); drawStands();
    },
    paintHuts(isBagged, openId) { paint = { isBagged, openId }; for (const [id, m] of marks) dress(id, m); },
    setRegion(id) {
      const b = boxOf(MAPS.find((r) => r.id === id));
      show([b.getNorthWest(), b.getNorthEast(), b.getSouthEast(), b.getSouthWest()], { animate: false });
    },
    focus: (lat, lon) => centre([lat, lon], Math.max(map.getZoom(), 14)),
    frame: (points) => show(points.map((p) => [p[0], p[1]]), { most: 15 }),
    /** legs go over the tracks, as in showPlan. */
    showTracks(tracks, faint = false, legs = []) {
      lines.clearLayers(); glow.set([]); wake();
      for (const t of tracks) { const pts = t.map((p) => [p[0], p[1]]); if (faint) L.polyline(pts, { renderer: brush, color: '#d6400f', weight: 1.5, opacity: 0.6, interactive: false }).addTo(lines); else line(pts); }
      drawLegs(legs, 1.4);
    },
    /** The walked tracks are the colour of a plan or a tramp, so they step aside while one is shown. */
    showWalked(on) { if (on) walked.addTo(map); else walked.remove(); },
    /** walk: the legs of the plan that is open, in the order they are walked, which glow under the rest. */
    showPlan(legs, walk = []) {
      lines.clearLayers();
      drawGlow(walk);
      drawLegs(legs);
    },
    /** routes: [{points, formed, unofficial, label, done}], where done is the walked pieces, if any, and label is ready-made HTML for the pop-up. */
    setRoutes(routes) {
      // Every area that arrives brings its tracks along, so the ones already here stay as they are.
      const now = new Set(routes.map((r) => r.points));
      for (const [points, d] of drawn) if (!now.has(points)) { d.wipe(); drawn.delete(points); }
      const news = routes.filter((r) => { const d = drawn.get(r.points); if (d && d.done === r.done && d.label === r.label) return false; d?.wipe(); return true; });
      for (const r of news) {
        const under = [], over = [];
        drawn.set(r.points, { done: r.done, label: r.label, wipe() { under.forEach((l) => paths.removeLayer(l)); over.forEach((l) => walked.removeLayer(l)); } });
        under.push(sayTrack(L.polyline(r.points, { renderer: brush, ...(r.unofficial ? { color: '#14202b', weight: 4, opacity: 0.85, dashArray: '0.1 8' } : { color: '#8a1d6b', weight: 3, opacity: 0.6, dashArray: r.formed ? null : '6 6' }) }), r.label).addTo(paths));
        for (const piece of r.done ?? []) {
          over.push(L.polyline(piece, { renderer: brush, color: '#fff', weight: 7, opacity: 0.9, interactive: false }).addTo(walked));
          over.push(sayTrack(L.polyline(piece, { renderer: brush, color: '#d6400f', weight: 4.5, dashArray: r.unofficial ? '0.1 8' : r.formed ? null : '7 7' }), r.label).addTo(walked));
        }
      }
      if (news.length) walked.eachLayer((l) => l.bringToFront());
    },
    /** routes: [{ points, way, pointed, label }], the way the guide goes. Only the ones that are pointed have arrows. */
    setGuided(routes) {
      guided = routes; led.clearLayers();
      for (const r of routes) {
        const pts = r.points.map((p) => [p[0], p[1]]);
        L.polyline(pts, { renderer: brush, color: '#fff', weight: 8, opacity: 0.8, interactive: false }).addTo(led);
        sayTrack(L.polyline(pts, { renderer: brush, color: '#00606b', weight: 4 }), r.label, onTrack, { autoPanPaddingBottomRight: [70, height() + 20] }).addTo(led); // an open plan has the tap first
      }
      drawArrows();
    },
    /** The access land to shade, or none. The rock comes this way too, with a painter of its own. */
    setLand(lands, paint) { land.lands = lands; land.paint = paint; if (!lands.length) land.remove(); else if (map.hasLayer(land)) land.redraw(); else land.addTo(map); },
    /** The areas whose Ice Age ice to show, or none. */
    setIce(areas) { ice.areas = areas; if (!areas.length) ice.remove(); else if (map.hasLayer(ice)) ice.redraw(); else ice.addTo(map); },
    /** Where a phone has a signal, or none to hide it. */
    setSignal(areas) { signal.areas = areas; if (!areas.length) signal.remove(); else if (map.hasLayer(signal)) signal.redraw(); else signal.addTo(map); },
    /** Shows some words at a place, or puts them away. */
    tell(lat, lon, html) { if (html) L.popup({ className: 'landtip', maxWidth: 290, autoPanPaddingTopLeft: [20, 60], autoPanPaddingBottomRight: [70, height() + 20] }).setLatLng([lat, lon]).setContent(html).openOn(map); else map.closePopup(); },
    setPhotos(list) { photos = list; drawPhotos(); },
    setPins(list) { pins = list; drawPins(); },
    middle: () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, zoom: map.getZoom() }; },
    /** Whether any of a line is on the part of the screen the panel leaves clear. */
    sees(points) {
      const { width: w, height: h } = turner.screen(), phone = innerWidth <= 760, left = phone ? 0 : panel.offsetWidth, foot = phone ? h - height() : h;
      const at = points.map((p) => turner.toScreen(map.latLngToContainerPoint([p[0], p[1]])));
      return at.some((q, i) => {
        const a = at[i - 1] ?? q, n = Math.min(200, Math.max(1, Math.ceil(a.distanceTo(q) / 20))); // a long straight piece can cross the screen with both ends off it
        for (let k = 1; k <= n; k++) { const x = a.x + (q.x - a.x) * k / n, y = a.y + (q.y - a.y) * k / n; if (x > left && x < w && y > 0 && y < foot) return true; }
        return false;
      });
    },
    /** The place in the middle of what the panel leaves in sight, and how many metres of land are in view. */
    inSight() {
      const at = (x, y) => map.containerPointToLatLng(turner.toBox([x, y])), c = at(...middle()), { width: w, height: h } = turner.screen();
      return { lat: c.lat, lon: c.lng, wide: map.distance(at(0, h / 2), at(w, h / 2)) };
    },
    /** Whether it is near enough to need the areas' own steepness, not only the country's. */
    close: () => map.getZoom() >= 9.5,
    jump: (lat, lon) => map.setView([lat, lon], 15, { animate: false }),
    /** Puts a place in the middle of the whole screen, as near in as it is now or with so many metres of land across the shorter side. */
    lookAt({ lat, lon, wide }, same) {
      const { width: w, height: h } = turner.screen();
      map.setView([lat, lon], same ? map.getZoom() : Math.log2(156543 * Math.cos(lat * Math.PI / 180) * Math.min(w, h) / wide), { animate: false });
    },
    zoom: (by) => map.zoomIn(by),
    resize() { turner.size(); glow.moved(); wake(); },
    /** The arrows of a plan start or stop moving, after a change to the settings. */
    glowAgain() { glow.moved(); wake(); },
    /** Turns it a little further clockwise, or back to north up. */
    rotate: () => turner.by(Math.PI / 4),
    north: (jump) => turner.to(0, jump),
    old,
    setHere,
  };
}
