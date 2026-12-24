// What am I looking at? The skyline from where you stand, turning with the phone, with its peaks and huts named.
// Works with no reception: the shape of the land, the peaks and the huts are all on the device.
import { REGIONS, regionById, regionOf, distance } from '../geo.js';
import { loadRange } from '../range.js';
import { loadHeights } from '../heights.js';
import { survey, COLOURS } from './skyline.js';
import { createCompass } from './compass.js';

const WIDE = 62; // degrees across an upright phone when drawn
const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
const CAMERA_LONG = 66 * Math.PI / 180; // what the long side of a phone's main camera takes in
const ROWS = 6, ROW = 25, TOP = 76; // where the names go, in pixels
const turnTo = (a, b) => ((b - a + 540) % 360) - 180; // the short way round
const km = (d) => `${d < 9950 ? (d / 1000).toFixed(1) : Math.round(d / 1000)} km`;

/** Everything with a name for one range, in the shape the survey wants. */
const summits = (id, peaks = []) => peaks.map(([name, lat, lon, alt]) => ({ id: `peak/${name}/${lat}`, region: id, name, lat, lon, alt, peak: true }));

/** How much a name deserves its place: big on the skyline, near, and huts ahead of small tops. */
export function worth(s) {
  return s.angle * 6 + s.hut.alt / 220 + (s.hut.peak ? 0 : 9) - s.d / 2600;
}

/** Gives each name a row, best first, so none cover each other. `per` is pixels to a degree and `width(text)` measures. */
export function rows(seen, per, width) {
  const taken = Array.from({ length: ROWS }, () => []), out = [];
  for (const s of [...seen].sort((a, b) => worth(b) - worth(a))) {
    const w = width(s) / per; // in degrees
    const row = taken.findIndex((r) => r.every((o) => { const gap = turnTo(o.bearing, s.bearing); return gap >= 0 ? gap > o.w : -gap > w; }));
    if (row < 0) continue;
    taken[row].push({ bearing: s.bearing, w });
    out.push({ ...s, row });
  }
  return out;
}

export function createAround({ box, huts, isBagged, onHut, onClose, names: tales }) {
  let on = false, place = null, found = null, labels = [], trouble = '', turn = 0, tip = 0, drift = 0, frame = 0, watch = null, video = null, stream = null, drag = null, last = '', job = 0, need = true;
  let cv, cx, W = 0, H = 0, spots = [];
  const compass = createCompass(() => { need = true; });

  const FONT = '600 17px "Barlow Condensed","Arial Narrow",sans-serif';
  const text = (s) => `${s.hut.name}  ${s.hut.peak ? `${s.hut.alt.toLocaleString('en-NZ')} m` : km(s.d)}`;
  const perDeg = () => (video ? H / 2 / Math.tan(CAMERA_LONG / 2) * Math.PI / 180 : Math.max(W / WIDE / Math.max(1, W / H * 0.8), 5));

  function shell() {
    box.innerHTML = `<video playsinline muted hidden></video><canvas aria-hidden="true"></canvas>
      <div class="top"><p class="where" role="status"></p><button class="shut" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <div class="foot"><p class="now"></p><div class="acts"><button class="cam" aria-pressed="false" hidden>Camera</button><button class="fix" hidden>Undo turn</button>
      <label class="from">Stand at <select><option value="">Where I am</option>${REGIONS.map((r) => `<optgroup label="${r.long ?? r.name}">${huts.filter((h) => h.region === r.id).sort((a, b) => a.name.localeCompare(b.name)).map((h) => `<option value="${h.id}">${h.name}</option>`).join('')}</optgroup>`).join('')}</select></label></div>
      <small>Peak names © OpenStreetMap contributors. Trees and buildings are left out.</small></div>`;
    cv = box.querySelector('canvas'); cx = cv.getContext('2d');
    box.querySelector('.shut').onclick = close;
    box.querySelector('.cam').onclick = camera;
    box.querySelector('.fix').onclick = () => { drift = 0; tip = 0; need = true; };
    box.querySelector('select').onchange = (e) => { const h = huts.find((x) => x.id === e.target.value); if (h) stand(h); else locate(); };
    box.querySelector('.cam').hidden = !navigator.mediaDevices?.getUserMedia || !matchMedia('(pointer:coarse)').matches;
  }
  const say = (t) => { const el = box.querySelector('.where'); if (el.textContent !== t) el.textContent = t; };

  /** Works out the view from a hut, or from { lat, lon, region } where the person is. */
  async function stand(at) {
    const mine = ++job, hut = !!at.id;
    if (hut) stopWatching();
    box.querySelector('select').value = hut ? at.id : '';
    if (!found) say('Working out the view…');
    trouble = '';
    try {
      const region = regionById(at.region), [grid, { peaks }] = await Promise.all([loadHeights(region.id), loadRange(region.id)]);
      if (mine !== job || !on) return;
      const got = survey({ alt: 0, id: 'me', ...at }, region, grid, [...huts, ...summits(region.id, peaks)]);
      tales?.learn(region.id).then(() => { need = true; });
      const fresh = !found || place?.id !== at.id || distance(place.lat, place.lon, at.lat, at.lon) > 1000;
      found = got; place = { ...at };
      compass.setNorth(region.east);
      if (fresh && !compass.live) turn = got.best;
      arrange();
      say(hut ? `From ${at.name}` : at.rough > 150 ? `Where you are, give or take ${Math.round(at.rough)} m` : 'From where you are');
    } catch { if (mine === job && on) { trouble = 'This area is not on this device yet. Open it once with a connection.'; say(trouble); } }
  }
  function arrange() {
    if (!found || !cx) return;
    cx.font = FONT;
    labels = rows(found.seen, perDeg(), (s) => cx.measureText(text(s)).width + (s.hut.peak ? 22 : 40));
    need = true;
  }

  function stopWatching() { if (watch !== null) navigator.geolocation.clearWatch(watch); watch = null; }
  function locate() {
    stopWatching();
    if (!navigator.geolocation) return astray('This device cannot tell where it is. Choose a hut to stand at.');
    say('Finding where you are…');
    let first = true;
    watch = navigator.geolocation.watchPosition(({ coords: c }) => {
      const region = regionOf([[c.latitude, c.longitude]]);
      if (!region) { stopWatching(); return astray('You are not near any of the huts on this site. Choose a hut to stand at.'); }
      if (!first && place && distance(place.lat, place.lon, c.latitude, c.longitude) < Math.max(60, c.accuracy)) return;
      first = false;
      stand({ lat: c.latitude, lon: c.longitude, region, rough: c.accuracy });
    }, (e) => { if (!first) return; stopWatching(); astray(e.code === 1 ? 'Location is switched off for this site. Choose a hut to stand at.' : 'No GPS fix yet. Move into the open, or choose a hut to stand at.'); }, { enableHighAccuracy: true, timeout: 30000, maximumAge: 20000 });
  }
  async function astray(why) { // still show something worth looking at
    const h = place?.id ? place : huts.find((x) => x.id === 'tararua/powell-hut') ?? huts[0];
    await stand(h);
    if (on && !trouble) say(`${why} This is ${h.name}.`);
  }

  async function camera() {
    const b = box.querySelector('.cam'), el = box.querySelector('video');
    if (video) { stream?.getTracks().forEach((t) => t.stop()); stream = video = null; el.srcObject = null; } else {
      try {
        const got = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 } } });
        if (!on) { got.getTracks().forEach((t) => t.stop()); return; }
        stream = got; el.srcObject = got; await el.play().catch(() => {}); video = el;
      } catch { say('The camera is switched off for this site.'); }
    }
    el.hidden = !video; b.setAttribute('aria-pressed', !!video); b.textContent = video ? 'Drawing' : 'Camera';
    box.classList.toggle('seeing', !!video);
    arrange();
  }

  // ---- Drawing ---------------------------------------------------------------
  const facing = () => (compass.live ? (compass.heading + drift + 360) % 360 : (turn + 360) % 360);
  const horizon = () => H * (W < 760 ? 0.57 : 0.66); // clear of the words along the bottom
  /** Returns (bearing, degrees up) -> [x, y] on the screen. */
  function lens() {
    const per = perDeg(), c = facing();
    if (video && compass.live) return compass.camera(drift, W, H, H / 2 / Math.tan(CAMERA_LONG / 2), tip);
    const peak = Math.max(1, ...labels.map((s) => s.angle), ...found.layers.map((l) => l.reduce((m, v) => Math.max(m, v), 0)));
    const level = video ? H / 2 + tip : horizon(), tall = video ? per : Math.min(per * 3.4, (level - TOP - ROWS * ROW - 16) / peak);
    return (b, e) => [W / 2 + turnTo(c, b) * per, level - e * tall];
  }
  function draw() {
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    cx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cx.clearRect(0, 0, W, H);
    const c = facing();
    if (!video) {
      const sky = cx.createLinearGradient(0, 0, 0, horizon());
      sky.addColorStop(0, '#3f7684'); sky.addColorStop(0.35, '#5f97a0'); sky.addColorStop(0.8, '#f0d9a6'); sky.addColorStop(1, '#f7b27a');
      cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
    }
    if (!found) return;
    const at = lens(), n = found.layers[0].length, step = 360 / n, half = Math.ceil(W / perDeg() / 2 + 4), first = Math.round((c - half) / step), many = Math.min(n, Math.round(2 * half / step));
    if (!video) { const y = horizon(), haze = cx.createLinearGradient(0, y, 0, y + 50); haze.addColorStop(0, '#f7b27a'); haze.addColorStop(1, '#e2cfa3'); cx.fillStyle = haze; cx.fillRect(0, y, W, H); }
    for (let i = found.layers.length - 1; i >= 0; i--) {
      const l = found.layers[i];
      if (video) { // only the edges, over the real thing
        cx.beginPath();
        let pen = false;
        for (let j = 0; j <= many; j++) {
          const k = (first + j + 4 * n) % n, v = l[k];
          let hidden = v < -40;
          for (let m = 0; m < i && !hidden; m++) hidden = found.layers[m][k] >= v;
          if (hidden) { pen = false; continue; }
          const p = at(k * step, v);
          if (pen) cx.lineTo(...p); else cx.moveTo(...p);
          pen = true;
        }
        cx.lineJoin = 'round';
        cx.strokeStyle = 'rgba(20,40,31,.55)'; cx.lineWidth = 4; cx.stroke();
        cx.strokeStyle = '#f3e6c4'; cx.lineWidth = 1.8; cx.stroke();
        continue;
      }
      cx.beginPath();
      for (let j = 0; j <= many; j++) { const k = (first + j + 4 * n) % n, p = at(k * step, l[k]); cx.lineTo(p[0], Math.min(H + 9, p[1])); }
      cx.strokeStyle = 'rgba(255,226,160,.45)'; cx.lineWidth = 1; cx.stroke();
      cx.lineTo(W + 9, H + 9); cx.lineTo(-9, H + 9);
      cx.fillStyle = COLOURS[i]; cx.fill();
    }
    names(at, c);
    bar(c);
    caption(c);
  }
  function names(at, c) {
    spots = [];
    cx.font = FONT; cx.textBaseline = 'middle';
    const shown = labels.filter((s) => Math.abs(turnTo(c, s.bearing)) < 85).map((s) => ({ s, p: at(s.bearing, s.angle) })).filter(({ p }) => p[0] > -260 && p[0] < W + 20);
    cx.lineWidth = 1.5;
    for (const { s, p } of shown) {
      const y = TOP + s.row * ROW + 11, foot = Math.max(p[1] - 3, y + 14);
      cx.strokeStyle = video ? '#f3e6c4' : 'rgba(20,40,31,.7)';
      cx.beginPath(); cx.moveTo(p[0], y); cx.lineTo(p[0], foot); cx.stroke();
      if (!s.hut.peak) { cx.fillStyle = isBagged(s.hut.id) ? '#f2622e' : '#f3e6c4'; cx.beginPath(); cx.arc(p[0], foot, 3.5, 0, 7); cx.fill(); }
    }
    for (const { s, p } of shown) {
      const t = text(s), tale = s.hut.peak ? tales?.of(s.hut) : null, house = s.hut.peak ? 0 : 18, w = cx.measureText(t).width + 14 + house, y = TOP + s.row * ROW, mine = !s.hut.peak && isBagged(s.hut.id);
      cx.fillStyle = s.hut.peak ? 'rgba(20,40,31,.86)' : mine ? '#f2622e' : '#f3e6c4';
      cx.beginPath(); cx.roundRect(p[0] - 1, y, w, 22, 3); cx.fill();
      cx.fillStyle = s.hut.peak ? '#f3e6c4' : mine ? '#2a0d02' : '#14281f';
      if (house) { const x = p[0] + 6; cx.beginPath(); cx.moveTo(x - 1, y + 11); cx.lineTo(x + 6, y + 4); cx.lineTo(x + 13, y + 11); cx.lineTo(x + 11, y + 11); cx.lineTo(x + 11, y + 18); cx.lineTo(x + 1, y + 18); cx.lineTo(x + 1, y + 11); cx.fill(); }
      cx.fillText(t, p[0] + 7 + house, y + 12);
      if (tale) { cx.fillStyle = '#f0b36a'; cx.fillRect(p[0] + 7, y + 19, w - 14, 1.5); } // underlined: there is a story behind this name
      if (!s.hut.peak || tale) spots.push({ x: p[0], y, w, h: 22, hut: s.hut, tale });
    }
  }
  function bar(c) { // the compass along the top
    const per = Math.max(perDeg(), 5), y = 58;
    cx.textAlign = 'center'; cx.font = '700 19px "Barlow Condensed","Arial Narrow",sans-serif';
    cx.fillStyle = '#f3e6c4'; cx.strokeStyle = '#f3e6c4'; cx.lineWidth = 1.5;
    cx.save(); cx.shadowColor = 'rgba(13,28,21,.8)'; cx.shadowBlur = 5;
    cx.beginPath();
    for (let b = 0; b < 360; b += 15) {
      const x = W / 2 + turnTo(c, b) * per;
      if (x < -20 || x > W + 20) continue;
      if (b % 45 === 0) cx.fillText(POINTS[b / 45], x, y); else { cx.moveTo(x, y - 4); cx.lineTo(x, y + 4); }
    }
    cx.stroke();
    cx.beginPath(); cx.moveTo(W / 2, y + 17); cx.lineTo(W / 2 - 6, y + 11); cx.lineTo(W / 2 + 6, y + 11); cx.fillStyle = '#f2622e'; cx.fill();
    cx.restore(); cx.textAlign = 'left';
  }
  function caption(c) {
    const s = labels.map((x) => ({ x, off: Math.abs(turnTo(c, x.bearing)) })).filter((o) => o.off < 9).sort((a, b) => a.off - a.x.angle * 0.4 - (b.off - b.x.angle * 0.4))[0]?.x;
    const way = WORDS[Math.round(c / 45) % 8];
    const t = s ? `${s.hut.name}|${s.hut.alt.toLocaleString('en-NZ')} m high, ${km(s.d)} away to the ${WORDS[Math.round(s.bearing / 45) % 8]}` : `Looking ${way}|Nothing named this way`;
    const fix = box.querySelector('.fix'), off = Math.abs(drift) < 0.5 && !tip;
    if (fix.hidden !== off) fix.hidden = off;
    if (t === last) return;
    last = t;
    const [a, b] = t.split('|'), el = box.querySelector('.now'), big = document.createElement('b'), small = document.createElement('span');
    big.textContent = a; small.textContent = b;
    el.replaceChildren(big, small);
  }

  function loop() {
    if (!on) return;
    frame = requestAnimationFrame(loop);
    if (compass.settle()) need = true;
    if (!need) return;
    need = false;
    draw();
  }
  function size() { W = box.clientWidth; H = box.clientHeight; arrange(); need = true; }

  // ---- Turning by hand -----------------------------------------------------------
  function down(e) { if (e.target === cv) { drag = { x: e.clientX, y: e.clientY, moved: false }; cv.setPointerCapture(e.pointerId); } }
  function move(e) {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true; drag.x = e.clientX; drag.y = e.clientY;
    if (compass.live) { drift -= dx / perDeg(); if (video) tip += dy; } else { turn = (turn - dx / perDeg() + 360) % 360; if (video) tip += dy; }
    need = true;
  }
  function up(e) {
    if (drag && !drag.moved) { const s = spots.findLast((o) => e.clientX >= o.x && e.clientX <= o.x + o.w && e.clientY >= o.y - 3 && e.clientY <= o.y + o.h + 3); if (s) { close(); if (s.tale) tales.open(s.tale); else onHut(s.hut); } }
    drag = null;
  }
  function key(e) {
    if (e.key === 'Escape') { e.stopPropagation(); close(); }
    const by = { ArrowLeft: -5, ArrowRight: 5 }[e.key];
    if (!by || e.target.matches('select')) return;
    if (compass.live) drift += by; else turn = (turn + by + 360) % 360;
    need = true;
  }
  box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move); box.addEventListener('pointerup', up); box.addEventListener('pointercancel', () => { drag = null; });
  box.addEventListener('keydown', key);

  let before = null;
  /** Opens the view, from a hut or (with none) from where the person is. Call it from a tap: some phones only then allow the compass. */
  function open(hut) {
    if (on) return;
    on = true; found = null; place = null; labels = []; drift = 0; tip = 0; last = ''; before = document.activeElement;
    box.hidden = false; shell(); size();
    addEventListener('resize', size);
    compass.start();
    if (hut) stand(hut); else locate();
    box.focus();
    loop();
  }
  function close() {
    if (!on) return;
    on = false; job++;
    cancelAnimationFrame(frame); stopWatching(); compass.stop(); removeEventListener('resize', size);
    stream?.getTracks().forEach((t) => t.stop()); stream = video = null;
    box.classList.remove('seeing'); box.hidden = true; box.replaceChildren();
    before?.focus?.(); onClose?.();
  }
  return { open, close, get on() { return on; } };
}
