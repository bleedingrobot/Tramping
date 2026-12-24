// The night sky from a hut: a picture for its page, and the whole screen to look round, slide through the night and save.
// Works with no reception: the stars, the land and the sums are all on the device.
import NAMES from '../data/sky/names.json' with { type: 'json' };
import { REGIONS, regionById } from '../geo.js';
import { loadHeights } from '../heights.js';
import { loadRange } from '../range.js';
import { savedFor } from '../ahead.js';
import { clock as hourClock } from './skybar.js';
import { createCompass } from './compass.js';
import { landFrom } from './nightland.js';
import { bearing, bestWay, newMoon, nightOf, nightWords, starVector, toward, turned } from './heavens.js';
import { lens, painter, skyAt } from './nightsky.js';
import { survey } from './skyline.js';

const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], NZ = 'Pacific/Auckland';
const way = (az) => WORDS[Math.round(az / 45) % 8];
const nz = (t, opt) => new Intl.DateTimeFormat('en-CA', { timeZone: NZ, hourCycle: 'h23', ...opt }).formatToParts(t).reduce((o, p) => ({ ...o, [p.type]: p.value }), {});
export const clock = (t) => { const p = nz(t, { hour: '2-digit', minute: '2-digit' }); return hourClock(+p.hour + p.minute / 60); };
const dayOf = (t) => { const p = nz(t, { year: 'numeric', month: '2-digit', day: '2-digit' }); return `${p.year}-${p.month}-${p.day}`; };
/** The date the present night began on: before noon it is still last night. */
export const tonight = (now = Date.now()) => dayOf(now - 12 * 3600000);
const step = (day, n) => new Date(Date.parse(`${day}T12:00Z`) + n * 86400000).toISOString().slice(0, 10);
const long = (day, year) => new Date(`${day}T12:00Z`).toLocaleDateString('en-NZ', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'long', ...(year && { year: 'numeric' }) });
const FACE = '"Barlow Condensed","Arial Narrow",sans-serif', CREAM = '#f3e6c4';
const gapTo = (a, b) => ((b - a + 540) % 360) - 180;

let ground = { id: null, job: null }; // the land round the newest hut
function landOf(hut) {
  if (ground.id !== hut.id) {
    const region = regionById(hut.region), mine = { id: hut.id };
    mine.job = loadHeights(region.id).then((grid) => landFrom(hut, region, grid, () => ground === mine));
    mine.job.catch(() => { if (ground === mine) ground = { id: null, job: null }; });
    ground = mine;
  }
  return ground.job;
}
/** What the saved forecast says of the cloud that night, or ''. */
async function cloudWords(hut, day) {
  const f = await savedFor(hut).catch(() => null), h = f?.data.hourly;
  if (!h) return '';
  const codes = [`${day}T21`, `${day}T22`, `${day}T23`, `${step(day, 1)}T00`, `${step(day, 1)}T01`, `${step(day, 1)}T02`].map((t) => h.weather_code?.[h.time.indexOf(`${t}:00`)]).filter(Number.isFinite);
  if (codes.length < 4) return '';
  const clear = codes.filter((c) => c <= 1).length, some = codes.filter((c) => c === 2).length, wet = codes.filter((c) => c > 50).length;
  if (clear >= codes.length - 1) return 'The saved forecast has clear skies.';
  if (clear + some >= codes.length / 2) return 'The saved forecast has some cloud about.';
  return wet >= codes.length / 2 ? 'The saved forecast is for rain or snow, so this will be hidden.' : 'The saved forecast is for cloud, so this may be hidden.';
}
const spare = document.createElement('canvas');

/** The best of one night over the land, on a canvas of its own: { canvas, line }, or null if another hut was asked for meanwhile. */
export async function nightPicture(hut, day, W, H) {
  const [p, land] = await Promise.all([painter(), landOf(hut)]);
  if (!land) return null;
  const n = nightOf(day, hut, land.ridge), at = new Date(n.best), az = bestWay(at, hut, land.ridge), S = H / 2 / Math.tan(16.5 * Math.PI / 180);
  p.setLand(land);
  const scale = Math.min(2, devicePixelRatio || 1), tilt = Math.atan((H * 0.80 - H / 2) / S / 2) * 360 / Math.PI + Math.max(0, land.ridge(az)) * 0.55;
  p.paint({ view: lens(W, H, { az, tilt, tall: 66 }), scale }, skyAt(at, hut));
  const canvas = document.createElement('canvas');
  canvas.width = p.canvas.width; canvas.height = p.canvas.height;
  canvas.getContext('2d').drawImage(p.canvas, 0, 0);
  return { canvas, when: clock(n.best), way: way(az), words: nightWords(n, clock) };
}

export function createNight({ box, huts, isBagged, download, trouble, onHut }) {
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  let on = false, hut = null, day = '', land = null, seen = [], night = null, t = 0, az = 0, tilt = 20, tall = 70, names = true, red = false, playing = false, follow = false, drift = 0;
  let p = null, sky = null, W = 0, H = 0, frame = 0, need = true, job = 0, touched = 0, then = 0, painted = 0, before = null, drew = 0, spots = [];
  const compass = createCompass(() => { need = true; }), fingers = new Map();
  const $ = (s) => box.querySelector(s);

  function shell() {
    box.innerHTML = `<div class="sky"></div><canvas class="over" aria-hidden="true"></canvas><div class="redlight" hidden></div>
      <div class="top"><div><h2></h2><p class="say" role="status"></p></div><button class="shut" aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
      <div class="foot"><div class="when"><output for="n-time"></output><span class="facing"></span></div>
        <div class="river"><canvas aria-hidden="true"></canvas><input type="range" id="n-time" step="60000" aria-label="Time of night"></div>
        <div class="acts"><button data-n="play" aria-label="Play the night"></button><span class="date"><button data-n="back" aria-label="The night before">‹</button><label><span></span><input type="date" aria-label="Choose a night"></label><button data-n="on" aria-label="The next night">›</button></span>
          <button data-n="names" aria-pressed="${names}">Names</button><button data-n="phone" aria-pressed="false" hidden>Point phone</button><button data-n="red" aria-pressed="${red}">Red light</button><button data-n="save">Save picture</button></div>
        <details><summary>About this picture</summary><p>The moon is drawn about twice its real size. Everything else is where it will be, and the ridges come from the shape of the land with trees left out. <button class="link" data-n="new"></button></p>
        <p>Milky Way: a count of 1.8 billion stars, ESA/Gaia/DPAC, CC BY-NC 3.0 IGO. Stars and figures: Hipparcos, by way of d3-celestial. Māori star names, from Te Ara and Te Aka, differ between iwi.</p></details></div>`;
    $('.shut').onclick = close;
    $('.foot').addEventListener('click', press);
    $('#n-time').oninput = (e) => { playing = false; buttons(); goTo(+e.target.value); };
    $('input[type=date]').onchange = (e) => { if (e.target.value) setDay(e.target.value); };
    const phone = $('[data-n=phone]');
    phone.hidden = !matchMedia('(pointer:coarse)').matches || !('DeviceOrientationEvent' in window);
    buttons();
  }
  const PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12-7.5z"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
  function buttons() {
    const b = $('[data-n=play]'); b.innerHTML = playing ? PAUSE : PLAY; b.setAttribute('aria-label', playing ? 'Pause' : 'Play the night');
    for (const [k, v] of [['names', names], ['red', red], ['phone', follow]]) $(`[data-n=${k}]`).setAttribute('aria-pressed', v);
    $('.redlight').hidden = !red; need = true;
  }
  function press(e) {
    const k = e.target.closest('[data-n]')?.dataset.n;
    touched = performance.now();
    if (k === 'play') { playing = !playing; if (playing && t >= night?.to) goTo(night.from); }
    else if (k === 'back') return setDay(step(day, -1)); else if (k === 'on') return setDay(step(day, 1));
    else if (k === 'new') return setDay(e.target.dataset.day);
    else if (k === 'names') names = !names; else if (k === 'red') red = !red;
    else if (k === 'phone') { if (follow) unfollow(); else { follow = true; drift = 0; compass.setNorth(regionById(hut.region).east); compass.start(); setTimeout(() => { if (on && follow && !compass.live) { unfollow(); buttons(); say('This phone did not share its compass.'); } }, 2500); } }
    else if (k === 'save') return save(); else return;
    buttons();
  }
  function unfollow() { if (compass.live) { const b = bearing(compass.axes(drift).out); az = b.az; tilt = Math.min(85, Math.max(-20, b.alt)); } follow = false; compass.stop(); }
  const say = (s) => { const el = $('.say'); if (el && el.textContent !== s) el.textContent = s; };

  // ---- The night on show ----------------------------------------------------
  async function setDay(d, at = null) {
    const mine = ++job;
    day = d; playing = false; buttons();
    night = nightOf(day, hut, land.ridge);
    const now = Date.now(), range = $('#n-time');
    range.min = night.from; range.max = night.to;
    $('.date span').textContent = long(day); $('input[type=date]').value = day;
    const next = newMoon(new Date(night.from - 86400000 * 2)), link = $('[data-n=new]');
    link.hidden = !next; if (next) { link.dataset.day = dayOf(next.getTime() - 9 * 3600000); link.textContent = `The next new moon is ${long(link.dataset.day)}.`; }
    river();
    goTo(at ?? (now > night.from && now < night.to ? now : night.best));
    const words = nightWords(night, clock);
    say(words);
    const cloud = await cloudWords(hut, day);
    if (mine === job && on && cloud) say(`${words} ${cloud}`);
  }
  function goTo(ms) {
    t = Math.min(night.to, Math.max(night.from, ms));
    sky = skyAt(new Date(t), hut); need = true;
    const r = $('#n-time'); r.value = t; r.setAttribute('aria-valuetext', clock(t));
    $('.when output').textContent = clock(t);
  }
  /** The whole night along the slider: how dark it is, and the moon's path over the ridge. */
  function river() {
    const c = $('.river canvas'), w = c.clientWidth || 300, h = c.clientHeight || 40, d = Math.min(2, devicePixelRatio || 1), cx = c.getContext('2d'), n = night;
    c.width = w * d; c.height = h * d; cx.scale(d, d);
    const x = (ms) => (ms - n.from) / (n.to - n.from) * w, g = cx.createLinearGradient(0, 0, w, 0), shown = n.all.filter((s) => s.t >= n.from && s.t <= n.to);
    for (const s of shown.filter((_, i) => i % 5 === 0)) {
      const k = Math.min(1, Math.max(0, (s.sun + 18) / 18)), m = s.moon > 0 ? n.moon.lit : 0, mix = (a, b, c2) => Math.round(a + (b - a) * k + c2 * m * (1 - k));
      g.addColorStop(Math.min(1, Math.max(0, x(s.t) / w)), `rgb(${mix(6, 214, 38)},${mix(11, 140, 56)},${mix(26, 104, 84)})`);
    }
    cx.fillStyle = g; cx.beginPath(); cx.roundRect(0, 0, w, h, 4); cx.fill();
    cx.lineWidth = 2; cx.lineJoin = 'round'; cx.strokeStyle = `rgba(243,230,196,${0.35 + 0.6 * n.moon.lit})`;
    cx.beginPath(); let pen = false;
    for (const s of shown) { if (!s.moonUp) { pen = false; continue; } const y = h - 5 - Math.min(1, s.moon / 75) * (h - 12); if (pen) cx.lineTo(x(s.t), y); else cx.moveTo(x(s.t), y); pen = true; }
    cx.stroke();
  }

  // ---- Looking about ------------------------------------------------------------
  const foot = () => $('.foot')?.offsetHeight ?? 0;
  const setView = () => lens(W, H, follow && compass.live ? { tall, axes: compass.axes(drift) } : { az, tilt, tall });
  /** Tilts so that the land fills the bottom of what the controls leave free. */
  function settleTilt() {
    const S = H / 2 / Math.tan(tall / 4 * Math.PI / 180), level = H - foot() - (H - foot()) * 0.1;
    tilt = Math.atan((level - H / 2) / S / 2) * 360 / Math.PI + Math.max(0, land.ridge(az)) * 0.6;
  }
  function draw(now) {
    const view = setView(), scale = Math.min(2, devicePixelRatio || 1) * (playing || fingers.size ? 0.75 : 1);
    p.setLand(land);
    p.paint({ view, scale, time: calm.matches ? 0 : now / 1000 }, sky);
    const c = $('.over'), d = Math.min(2, devicePixelRatio || 1);
    if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    const cx = c.getContext('2d');
    cx.setTransform(d, 0, 0, d, 0, 0); cx.clearRect(0, 0, W, H);
    spots = overlay(cx, view, sky, names, foot());
    const b = bearing(view.f), f = $('.facing'), text = b.alt > 72 ? 'Looking overhead' : `Looking ${way(b.az)}`;
    if (f.textContent !== text) f.textContent = text;
  }
  /** Lamps in the huts in sight, and with `named` on, what everything is called. Returns where the huts' names are. */
  function overlay(cx, view, s, named, below = 0) {
    const { W: w, H: h } = view, dusk = Math.min(1, Math.max(0, (-1 - s.sun.alt) / 7)), taken = [], found = [];
    const sees = (v) => { const b = bearing(v); return b.alt > land.ridge(b.az); }, inView = (q) => q && q[0] > -40 && q[0] < w + 40 && q[1] > -40 && q[1] < h + 40;
    const free = (x, y, wide, tallness = 18) => { const r = [x, y - tallness / 2, x + wide, y + tallness / 2]; if (r[0] < 4 || r[2] > w - 4 || r[1] < 4 || r[3] > h - below) return false; if (taken.some((o) => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) return false; taken.push(r); return true; };
    cx.save(); cx.textBaseline = 'middle'; cx.lineCap = 'round';
    const lamps = seen.filter((x) => !x.hut.peak).map((x) => ({ x, q: view.spot(toward(x.bearing, Math.min(x.angle, land.ridge(x.bearing)))) })).filter((o) => inView(o.q));
    for (const { x, q } of lamps) {
      const mine = isBagged(x.hut.id), r = (mine ? 9 : 5) * Math.max(0.7, Math.min(1.3, 5000 / x.d + 0.5)), g = cx.createRadialGradient(...q, 0, ...q, r);
      g.addColorStop(0, `rgba(255,226,160,${dusk})`); g.addColorStop(0.2, `rgba(255,184,92,${0.75 * dusk})`); g.addColorStop(1, 'rgba(255,150,60,0)');
      cx.globalCompositeOperation = 'lighter'; cx.fillStyle = g; cx.beginPath(); cx.arc(...q, r, 0, 7); cx.fill(); cx.globalCompositeOperation = 'source-over';
    }
    if (named) {
      const write = (text, x, y, size, colour, weight = 600) => { cx.font = `${weight} ${size}px ${FACE}`; cx.fillStyle = colour; cx.shadowColor = 'rgba(4,8,16,.9)'; cx.shadowBlur = 5; cx.fillText(text, x, y); cx.shadowBlur = 0; };
      const measure = (text, size) => { cx.font = `600 ${size}px ${FACE}`; return cx.measureText(text).width; };
      const strength = Math.min(1, Math.max(0, (s.limit - 0.5) / 3));
      if (strength > 0) {
        cx.lineWidth = 1; cx.strokeStyle = `rgba(150,190,215,${0.34 * strength})`; cx.beginPath();
        for (const f of NAMES.figures) for (const line of f.lines) {
          let was = null;
          for (const [ra, dec] of line) {
            const v = turned(s.turn, starVector(ra, dec)), q = view.spot(v), ok = q && sees(v);
            if (was && ok && (inView(q) || inView(was)) && Math.hypot(q[0] - was[0], q[1] - was[1]) < h) { const dx = q[0] - was[0], dy = q[1] - was[1], l = Math.hypot(dx, dy); if (l > 14) { cx.moveTo(was[0] + dx / l * 6, was[1] + dy / l * 6); cx.lineTo(q[0] - dx / l * 6, q[1] - dy / l * 6); } }
            was = ok ? q : null;
          }
        }
        cx.stroke();
      }
      const beside = (v, text, size, colour, gap = 9) => { const q = view.spot(v); if (!inView(q) || !sees(v)) return; const m = measure(text, size); for (const [x, y] of [[q[0] + gap, q[1]], [q[0] - gap - m, q[1]], [q[0] - m / 2, q[1] + gap + 7]]) if (free(x, y, m)) { write(text, x, y, size, colour); return; } };
      const both = (name, maori) => (maori ? `${maori} / ${name}` : name);
      if (s.moon.alt > land.ridge(s.moon.az)) beside(s.moon.dir, 'Moon', 16, CREAM, view.S * 0.012 + 12);
      for (const x of s.planets) if (x.mag < s.limit) beside(x.dir, x.name, 17, '#ffd9a0');
      for (const { x, q } of lamps) {
        const text = `${x.hut.name}, ${x.d < 9950 ? (x.d / 1000).toFixed(1) : Math.round(x.d / 1000)} km`, m = measure(text, 16);
        if (free(q[0] - m / 2, q[1] + 17, m)) { write(text, q[0] - m / 2, q[1] + 17, 16, isBagged(x.hut.id) ? '#ffb48f' : CREAM); found.push({ hut: x.hut, x: q[0] - m / 2 - 6, y: q[1] - 8, w: m + 12, h: 36 }); }
      }
      for (const [name, maori, ra, dec] of NAMES.groups) if (s.limit > (name.startsWith('Orion') ? 2.5 : 4)) beside(turned(s.turn, starVector(ra, dec)), both(name, maori), 16, '#cfe2ee', 13);
      for (const [name, maori, ra, dec, mag] of NAMES.stars) if ((mag < 1.3 || maori) && mag < s.limit) beside(turned(s.turn, starVector(ra, dec)), both(name, maori), maori ? 16 : 15, '#cfe2ee');
      if (strength > 0.4) for (const f of NAMES.figures) if (f.name) { const v = turned(s.turn, starVector(...f.at)), q = view.spot(v), text = both(f.name, f.maori); if (inView(q) && sees(v)) { const m = measure(text, 19); if (free(q[0] - m / 2, q[1], m, 22)) write(text, q[0] - m / 2, q[1], 19, `rgba(150,190,215,${0.8 * strength})`); } }
      for (const x of seen.filter((o) => o.hut.peak).sort((a, b) => b.angle - a.angle + (a.d - b.d) / 9000).slice(0, 26)) {
        const q = view.spot(toward(x.bearing, x.angle)); if (!inView(q)) continue;
        const m = measure(x.hut.name, 15); if (free(q[0] - m / 2, q[1] + 13, m, 16)) write(x.hut.name, q[0] - m / 2, q[1] + 13, 15, 'rgba(226,222,200,.8)');
      }
      WORDS.forEach((name, i) => { const q = view.spot(toward(i * 45, -2.5)); if (inView(q)) { const text = name[0].toUpperCase() + name.slice(1), m = measure(text, 17); if (free(q[0] - m / 2, q[1], m)) write(text, q[0] - m / 2, q[1], 17, '#ffc7a6', 700); } });
    }
    cx.restore();
    return found;
  }
  function loop(now) {
    if (!on) return;
    frame = requestAnimationFrame(loop);
    const dt = Math.min(100, now - then); then = now;
    if (!night || !p) return;
    if (playing) { goTo(t + dt * (night.to - night.from) / 26000); if (t >= night.to) { playing = false; buttons(); } }
    if (follow && compass.settle()) need = true;
    // Stars twinkle for a while after the last touch, then rest to spare the battery.
    const alive = !calm.matches && now - touched < 40000 && now - painted > 60;
    if (!need && !alive) return;
    need = false; painted = now; drew++;
    try { draw(now); } catch { recover(); }
  }
  async function recover() { p = null; try { p = await painter(); need = true; } catch { say('This device cannot draw the night sky.'); } }
  function size() { W = box.clientWidth; H = box.clientHeight; if (night) river(); need = true; }

  async function save() {
    const upright = H > W, w = upright ? 720 : 1280, h = upright ? 1280 : 720, scale = 2, b = bearing(setView().f), out = spare;
    const S = h / 2 / Math.tan(tall / 4 * Math.PI / 180), tilted = follow ? b.alt : tilt + (Math.atan((h * 0.8 - h / 2) / S / 2) - Math.atan(((H - foot()) * 0.9 - H / 2) / (H / 2 / Math.tan(tall / 4 * Math.PI / 180)) / 2)) * 360 / Math.PI;
    const view = lens(w, h, { az: b.az, tilt: tilted, tall });
    out.width = w * scale; out.height = h * scale;
    const cx = out.getContext('2d');
    p.paint({ view, scale }, sky); cx.drawImage(p.canvas, 0, 0); cx.scale(scale, scale);
    overlay(cx, view, sky, names, 128);
    const g = cx.createLinearGradient(0, h - 190, 0, h); g.addColorStop(0, 'rgba(6,12,16,0)'); g.addColorStop(1, 'rgba(6,12,16,.82)'); cx.fillStyle = g; cx.fillRect(0, h - 190, w, 190);
    cx.fillStyle = CREAM; cx.font = `700 ${Math.min(58, 1100 / hut.name.length)}px ${FACE}`; cx.fillText(hut.name, 34, h - 62);
    cx.font = `600 24px ${FACE}`; cx.fillText(`${long(dayOf(t), true)}, ${clock(t)}, looking ${way(b.az)}`, 36, h - 30);
    cx.font = `500 13px ${FACE}`; cx.textAlign = 'right'; cx.fillStyle = 'rgba(243,230,196,.6)'; cx.fillText('Milky Way: ESA/Gaia/DPAC', w - 20, h - 12); cx.textAlign = 'left';
    need = true;
    out.toBlob((blob) => { if (blob) download(blob, `${hut.id.split('/')[1]}-night-${day}.jpg`); else trouble('The picture did not save', 'Try again.'); }, 'image/jpeg', 0.94);
  }

  // ---- Fingers, mouse and keys -------------------------------------------------------
  box.addEventListener('pointerdown', (e) => { if (!e.target.matches('.over')) return; e.target.setPointerCapture(e.pointerId); fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, far: 0 }); touched = performance.now(); });
  box.addEventListener('pointermove', (e) => {
    const f = fingers.get(e.pointerId);
    if (!f || !land) return;
    const dx = e.clientX - f.x, dy = e.clientY - f.y, others = [...fingers.values()].filter((o) => o !== f), per = tall / H;
    f.far += Math.hypot(dx, dy); f.x = e.clientX; f.y = e.clientY; touched = performance.now(); need = true;
    if (others.length) { const o = others[0], was = Math.hypot(f.x - dx - o.x, f.y - dy - o.y), is = Math.hypot(f.x - o.x, f.y - o.y); if (was > 10 && is > 10) zoom(was / is); return; }
    const turn = dx * per / Math.max(0.35, Math.cos(tilt * Math.PI / 180));
    if (follow && compass.live) { drift = (drift - turn) % 360; return; }
    az = (az - turn + 360) % 360; tilt = Math.min(88, Math.max(-20, tilt + dy * per));
  });
  const lift = (e) => {
    const f = fingers.get(e.pointerId); fingers.delete(e.pointerId); need = true;
    if (e.type === 'pointerup' && f && f.far < 8) { const s = spots.find((o) => e.clientX >= o.x && e.clientX <= o.x + o.w && e.clientY >= o.y && e.clientY <= o.y + o.h); if (s) { close(); onHut(s.hut); } }
  };
  box.addEventListener('pointerup', lift); box.addEventListener('pointercancel', lift);
  const zoom = (k) => { tall = Math.min(110, Math.max(26, tall * k)); need = true; };
  box.addEventListener('wheel', (e) => { if (!e.target.matches('.over')) return; e.preventDefault(); touched = performance.now(); zoom(Math.exp(e.deltaY * 0.0012)); }, { passive: false });
  box.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.stopPropagation(); return close(); }
    if (e.key === 'Tab') { // stay inside while it covers the page
      const all = [...box.querySelectorAll('button,input,summary')].filter((x) => x.offsetParent), i = all.indexOf(document.activeElement), to = e.shiftKey ? (i <= 0 ? all.at(-1) : null) : i === all.length - 1 ? all[0] : null;
      if (to) { e.preventDefault(); to.focus(); }
      return;
    }
    const k = { ArrowLeft: [-5, 0], ArrowRight: [5, 0], ArrowUp: [0, 5], ArrowDown: [0, -5] }[e.key];
    if (!land || e.target.matches('input') || !(k || '+=-'.includes(e.key))) return;
    e.preventDefault(); touched = performance.now(); need = true;
    if (!k) return zoom(e.key === '-' ? 1.1 : 0.9);
    az = (az + k[0] + 360) % 360; tilt = Math.min(88, Math.max(-20, tilt + k[1]));
  });

  /** Opens the sky over a hut. `day` is the date the night begins on, tonight if there is none. */
  async function open(h, d = tonight()) {
    if (on) return;
    on = true; hut = h; land = null; night = null; seen = []; tall = innerHeight > innerWidth ? 78 : 64; before = document.activeElement; touched = then = performance.now();
    box.hidden = false; shell(); size();
    addEventListener('resize', size);
    $('h2').textContent = h.name; say('Working out the view…'); box.classList.add('wait');
    box.focus();
    const mine = ++job, region = REGIONS.find((r) => r.id === h.region);
    try {
      const [ready, got] = await Promise.all([painter(), landOf(h), document.fonts?.load(`600 16px ${FACE}`)]);
      if (mine !== job || !on || !got) return;
      p = ready; land = got; p.canvas.className = ''; $('.sky').replaceChildren(p.canvas);
      setDay(d);
      az = bestWay(new Date(t), h, land.ridge); settleTilt();
      box.classList.remove('wait');
      loop(performance.now());
      const [grid, { peaks = [] }] = await Promise.all([loadHeights(region.id), loadRange(region.id).catch(() => ({}))]);
      await new Promise((ok) => setTimeout(ok, 60));
      if (!on || hut !== h) return;
      seen = survey(h, region, grid, [...huts, ...peaks.map(([name, lat, lon, alt]) => ({ id: `peak/${name}/${lat}`, name, lat, lon, alt, peak: true }))]).seen; need = true;
    } catch { if (on && hut === h) say(land || p ? 'This device cannot draw the night sky.' : 'The sky could not be drawn. If this area is not on this device yet, open it once with a connection.'); }
  }
  function close() {
    if (!on) return;
    on = false; job++; playing = false; follow = false; fingers.clear();
    cancelAnimationFrame(frame); compass.stop(); removeEventListener('resize', size);
    box.hidden = true; box.classList.remove('wait'); box.replaceChildren();
    before?.focus?.();
  }
  return { open, close, get on() { return on; }, get drew() { return drew; } };
}
