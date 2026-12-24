// The flat topo map, with this device's position. It takes the same calls as the 3D map in map.js.
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { REGIONS } from './geo.js';
import { tile } from './packs.js';
import { pinKind, pinSign } from './pins.js';
import { gather } from './near.js';
import { SIGN } from './roadends.js';

const SHARP = devicePixelRatio > 1 ? 1 : 0; // draw the next zoom's tiles at half size on phone screens
const NATIVE = 15, WIDEST = 5; // the zooms there are tiles for
const SEA = '#d0e7f4'; // as LINZ draws it. Tiles of open sea are not packed

const TopoLayer = L.GridLayer.extend({
  createTile({ x, y, z }, done) {
    const box = document.createElement('div');
    box.stop = new AbortController();
    find(z + SHARP, x, y, box.stop.signal).then((got) => {
      if (!got) { box.style.background = SEA; return done(null, box); }
      const img = document.createElement('img'), url = URL.createObjectURL(got.blob), wide = 100 * 2 ** got.up;
      img.alt = '';
      img.style.cssText = `position:absolute;width:${wide}%;height:${wide}%;left:${-100 * (x % 2 ** got.up)}%;top:${-100 * (y % 2 ** got.up)}%`;
      box.style.overflow = 'hidden';
      img.onload = img.onerror = () => { URL.revokeObjectURL(url); done(null, box); };
      img.src = url;
      box.append(img);
    }, (e) => done(e, box));
    return box;
  },
});
/** A tile, or the wider one that takes it in where the maps have no closer look, or it can't be fetched. up is how many zooms out it came from. */
async function find(z, x, y, signal) {
  let missed = null;
  for (let up = 0; up < 6 && z - up >= WIDEST; up++) {
    try {
      const blob = await tile(`${z - up}/${x >> up}/${y >> up}`, signal);
      if (blob) return { blob, up };
    } catch (e) { if (signal.aborted) throw e; missed = e; }
  }
  if (missed) throw missed;
  return null;
}

export function createTopo({ box, panel, icon, onPick, onEnd, onGps, onMove, onPhotos, onPins, setThumb }) {
  const map = L.map(box, { zoomControl: false, attributionControl: false, minZoom: 6, maxZoom: 18, zoomSnap: 0.5, center: [-40.8, 175.4], zoom: 10 });
  const layer = new TopoLayer({ tileSize: 256 >> SHARP, maxNativeZoom: NATIVE - SHARP, minNativeZoom: WIDEST - SHARP, keepBuffer: 3 }).addTo(map);
  layer.on('tileunload', (e) => e.tile.stop.abort());
  const paths = L.layerGroup().addTo(map), brush = L.canvas({ padding: 0.3, tolerance: 8 });
  const lines = L.layerGroup().addTo(map), marks = new Map();

  // The panel covers part of the map, so "the middle" is the middle of what can be seen.
  const height = () => (document.body.classList.contains('placing') ? 0 : parseFloat(panel.style.getPropertyValue('--ph')) || panel.offsetHeight); // where it is heading, if it is still moving
  const pad = () => (innerWidth <= 760 ? { paddingTopLeft: [30, 40], paddingBottomRight: [70, height() + 20] } : { paddingTopLeft: [panel.offsetWidth + 40, 40], paddingBottomRight: [80, 40] });
  function centre(ll, zoom = map.getZoom(), animate = true) {
    const shift = innerWidth <= 760 ? L.point(0, height() / 2) : L.point(-panel.offsetWidth / 2, 0);
    map.setView(map.unproject(map.project(ll, zoom).add(shift), zoom), zoom, { animate });
  }
  const line = (pts, opts) => {
    L.polyline(pts, { color: '#fff', weight: 8, opacity: 0.85, interactive: false }).addTo(lines);
    L.polyline(pts, { color: '#d6400f', weight: 4, interactive: false, ...opts }).addTo(lines);
  };

  // ---- Position ----------------------------------------------------------
  let watch = null, follow = false, here = null, dot = null, ring = null;
  const tell = (error = '') => onGps({ on: watch !== null, follow, error });
  function place({ coords: c }) {
    here = [c.latitude, c.longitude];
    if (!dot) {
      ring = L.circle(here, { radius: c.accuracy, color: '#1769d2', weight: 1, fillOpacity: 0.12, interactive: false }).addTo(map);
      dot = L.marker(here, { icon: L.divIcon({ className: 'me', html: '<i></i>', iconSize: [22, 22] }), interactive: false, zIndexOffset: 1000 }).addTo(map);
      if (follow) centre(here, Math.max(map.getZoom(), 14));
    } else {
      ring.setLatLng(here).setRadius(c.accuracy);
      dot.setLatLng(here);
      if (follow) centre(here);
    }
    const moving = c.speed > 0.5 && Number.isFinite(c.heading), el = dot.getElement();
    el.classList.toggle('moving', moving);
    if (moving) el.firstChild.style.transform = `rotate(${c.heading}deg)`;
  }
  function stopGps() {
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    dot?.remove(); ring?.remove();
    watch = dot = ring = here = null; follow = false;
    tell();
  }
  function gps() {
    if (watch !== null && follow) return stopGps();
    follow = true;
    if (watch !== null) { if (here) centre(here, Math.max(map.getZoom(), 14)); return tell(); }
    if (!navigator.geolocation) { follow = false; return tell('This browser cannot give its position.'); }
    watch = navigator.geolocation.watchPosition(place, (e) => {
      if (e.code === e.PERMISSION_DENIED) { stopGps(); tell('Allow location for this site in your browser settings, then try again.'); } else if (!here) tell('No position yet. It can take a few minutes under trees or in a valley.');
    }, { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    tell();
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
  map.on('moveend', () => { drawHuts(); onMove(inView()); });
  const n = 2 ** 20, at = (x, y) => [Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI, x / n * 360 - 180];
  const boxOf = (r) => L.latLngBounds(at(r.x0, r.y0), at(r.x0 + r.w, r.y0 + r.h));
  /** The areas on the screen, the nearest to its middle first. Far out there are too many to load, so only the one in the middle. */
  function inView() {
    const c = map.getCenter(), b = map.getBounds(), away = (r) => boxOf(r).getCenter().distanceTo(c);
    return REGIONS.filter((r) => (map.getZoom() < 7.5 ? boxOf(r).contains(c) : boxOf(r).intersects(b))).sort((x, y) => away(x) - away(y)).map((r) => r.id);
  }
  // ---- Photos ------------------------------------------------------------
  let photos = [];
  const signs = L.layerGroup().addTo(map);
  const prints = L.layerGroup().addTo(map);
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
  const size = () => { box.classList.toggle('far', map.getZoom() < 11.5); box.classList.toggle('farther', map.getZoom() < 8.5); };
  map.on('zoomend', size);
  size();
  map.on('dragstart', () => { if (follow) { follow = false; tell(); } });

  return {
    setHuts(huts) { all = huts; drawHuts(); },
    setEnds(ends) {
      signs.clearLayers();
      for (const e of ends) L.marker([e.lat, e.lon], { title: e.name, alt: e.name, zIndexOffset: -100, icon: L.divIcon({ className: 'endpin', html: SIGN, iconSize: [26, 26], iconAnchor: [13, 25] }) }).on('click', () => onEnd(e)).addTo(signs);
    },
    paintHuts(isBagged, openId) { paint = { isBagged, openId }; for (const [id, m] of marks) dress(id, m); },
    setRegion(id) {
      map.fitBounds(boxOf(REGIONS.find((r) => r.id === id)), { ...pad(), animate: false });
    },
    focus: (lat, lon) => centre([lat, lon], Math.max(map.getZoom(), 14)),
    frame: (points) => map.fitBounds(L.latLngBounds(points.map((p) => [p[0], p[1]])), { ...pad(), maxZoom: 15 }),
    showTracks(tracks) { lines.clearLayers(); for (const t of tracks) line(t.map((p) => [p[0], p[1]])); },
    showPlan(legs) {
      lines.clearLayers();
      for (const { from: a, to: b, way } of legs) {
        if (way) for (const p of way.parts) line(p.points, p.unofficial ? { dashArray: '1 8' } : p.formed ? {} : { dashArray: '7 7' });
        else L.polyline([[a.lat, a.lon], [b.lat, b.lon]], { color: '#d6400f', weight: 2, dashArray: '3 8', interactive: false }).addTo(lines);
      }
    },
    /** routes: [{points, formed, unofficial, label}], where label is ready-made HTML for the pop-up. */
    setRoutes(routes) {
      paths.clearLayers();
      for (const r of routes) L.polyline(r.points, { renderer: brush, ...(r.unofficial ? { color: '#14202b', weight: 4, opacity: 0.85, dashArray: '0.1 8' } : { color: '#8a1d6b', weight: 3, opacity: 0.6, dashArray: r.formed ? null : '6 6' }) }).bindPopup(r.label, { autoPanPaddingTopLeft: [20, 60] }).addTo(paths);
    },
    setPhotos(list) { photos = list; drawPhotos(); },
    setPins(list) { pins = list; drawPins(); },
    middle: () => { const c = map.getCenter(); return { lat: c.lat, lon: c.lng, zoom: map.getZoom() }; },
    jump: (lat, lon) => map.setView([lat, lon], 15, { animate: false }),
    zoom: (by) => map.zoomIn(by),
    resize: () => map.invalidateSize({ animate: false }),
    gps, stopGps,
  };
}
