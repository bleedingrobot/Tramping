// The screen saver: a slow tour of the areas kept on this device, each in its own weather, with the posters, line prints, hut views and stamps.
import { keptAreas } from '../areas.js';
import { REGIONS, regionById } from '../geo.js';
import { loadHeights } from '../heights.js';
import { nzTime, sunAt } from './sun.js';
import { clock } from './skybar.js';
import { drawPrint } from './lineprint.js';
import { panorama } from './skyline.js';
import { moodOf } from './moods.js';

// Two flights over each range: the day of the year, the hours that pass, the weather and the way the camera goes.
const SHOTS = {
  tararua: [
    { day: '03-28', hours: [7.2, 9.6], weather: 'mist', far: 25000, from: 0.2, to: 0.65, turn: [0.6, 0.1], tilt: [1.12, 1.18] },
    { day: '05-10', hours: [14.5, 17], weather: 'storm', far: 21000, from: 0.75, to: 0.4, turn: [-0.9, -0.4], tilt: [1.1, 1.2] },
  ],
  aorangi: [
    { day: '02-12', hours: [14.5, 18.5], weather: 'cloud', far: 21000, from: 0.4, to: 0.6, turn: [-0.5, 0.2], tilt: [1.0, 1.15] },
    { day: '12-21', hours: [19.6, 22], weather: 'clear', far: 20000, from: 0.6, to: 0.4, turn: [0.9, 1.5], tilt: [1.2, 1.3] },
  ],
  ruahine: [
    { day: '07-08', hours: [9, 11.5], weather: 'snow', far: 23000, from: 0.15, to: 0.5, turn: [0.3, -0.2], tilt: [1.08, 1.18] },
    { day: '07-09', hours: [14.6, 17.6], weather: 'clear', snowLine: 850, far: 24000, from: 0.7, to: 0.45, turn: [-0.7, -1.3], tilt: [1.15, 1.25] },
  ],
  taranaki: [
    { day: '12-21', hours: [5.6, 8], weather: 'clear', snowLine: 2050, far: 17500, from: 0.5, to: 0.5, turn: [-1.6, 0.1], tilt: [1.3, 1.36] },
    { day: '08-14', hours: [17.2, 20.4], weather: 'clear', snowLine: 1250, far: 16500, from: 0.5, to: 0.5, turn: [0.3, 1.9], tilt: [1.3, 1.38] },
  ],
};
const ANYWHERE = [
  { day: '02-12', hours: [6.6, 9.4], weather: 'clear', far: 26000, from: 0.25, to: 0.6, turn: [0.6, 0], tilt: [1.1, 1.2] },
  { day: '04-20', hours: [15, 17.9], weather: 'cloud', far: 23000, from: 0.7, to: 0.4, turn: [-0.8, -0.3], tilt: [1.12, 1.22] },
];
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const STOP = Symbol('stop');
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Tells the style sheet how big a title can be, as a share of the screen's width, before its longest word is too wide for one line. */
async function fit(el, name) {
  const { fontFamily } = getComputedStyle(el), font = `700 100px ${fontFamily}`, cx = document.createElement('canvas').getContext('2d');
  await document.fonts.load(font, name.toUpperCase()).catch(() => {});
  cx.font = font;
  const widest = Math.max(...name.toUpperCase().split(/\s+/).map((w) => cx.measureText(w).width));
  el.style.setProperty('--fit', `${(90 / widest * 100).toFixed(2)}vw`);
}

/** map() gives the 3D map or null. ended() runs once the tour is over, to put the page back. */
export function createSaver({ box, look, huts, visits, stamp, art, map, ended }) {
  let run = 0, lock = null, full = false, from = null, begun = 0, grace = 0;

  const wait = (ms, mine) => new Promise((ok, no) => { setTimeout(() => (mine === run ? ok() : no(STOP)), ms); });
  const alive = (mine) => { if (mine !== run) throw STOP; };
  const layer = (name) => { const el = document.createElement('div'); el.className = name; box.append(el); void el.offsetWidth; return el; };
  /** Fades `el` in over what is there, then drops the layers it covers. Their words go first, so two scenes' text never overlaps. */
  async function show(el, mine) {
    for (const x of box.children) if (x !== el) x.classList.add('under');
    el.classList.add('on');
    await wait(1700, mine);
    for (const x of [...box.children]) if (x !== el) x.remove();
  }
  const line = (region) => { const list = huts.filter((h) => h.region === region.id), n = list.filter((h) => visits()[h.id]).length; return n === list.length ? `All ${n} huts bagged` : `${n} of ${list.length} huts bagged`; };

  async function title(region, mine) {
    const el = layer('title'), h = document.createElement('h2'), p = document.createElement('p'), credit = document.createElement('small');
    if (art()) {
      const img = new Image();
      img.alt = ''; img.src = `${art().ART}posters/${region.id}.webp`;
      await img.decode().then(() => el.append(img), () => { h.style.color = 'var(--tus)'; });
      // A wide screen can't hold the whole poster, so start on its sky and drift down to the hills.
      if (calm.matches) img.style.objectPosition = '50% 45%';
      else if (innerWidth > innerHeight) {
        img.animate([{ objectPosition: '50% 4%' }, { objectPosition: '50% 78%' }], { duration: 8500, delay: 1200, fill: 'both', easing: 'ease-in-out' });
        h.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1200, delay: 4200, fill: 'forwards' });
      } else img.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.09)' }], { duration: 12000, fill: 'forwards', easing: 'linear' });
    } else h.style.color = 'var(--tus)';
    alive(mine);
    h.textContent = region.name; p.textContent = line(region);
    credit.textContent = 'Huts: DOC. Tracks: LINZ. Terrain: Mapzen, LINZ.';
    p.append(credit); el.append(h, p);
    await fit(h, region.name); // on the page by now, so its font is known
    alive(mine);
    await show(el, mine);
  }

  async function flight(region, shot, mine) {
    const m = map();
    const mean = (k) => { const list = huts.filter((h) => h.region === region.id); return list.reduce((n, h) => n + h[k], 0) / list.length; }, lat = mean('lat'), lon = mean('lon');
    const day = `${new Date().getFullYear()}-${shot.day}`, secs = 26, weather = look.weather ? shot.weather : 'clear';
    const at = (f) => shot.hours[0] + (shot.hours[1] - shot.hours[0]) * f;
    const light = (f) => m.setSky({ ...sunAt(nzTime(day, at(f)), lat, lon), weather, snowLine: look.weather ? shot.snowLine : undefined, quick: true });
    // With the moving sun off, the hour stands still at its best.
    const hour = (f) => (look.light && !calm.matches ? f : 0.35), lit = look.light || look.weather;
    await (lit ? light(hour(0)) : m.setSky(null));
    alive(mine);
    m.tour({ ...shot, secs: secs + 4 });
    await wait(250, mine); // one clean frame before the curtain lifts
    const tag = layer('caption'), p = document.createElement('p'), small = document.createElement('small'), side = document.createElement('div');
    p.className = 'tag'; p.textContent = region.name; p.append(small); side.className = 'stamps'; tag.append(p, side);
    const tell = (f) => { small.textContent = lit && look.light ? clock(Math.round(at(hour(f)) * 12) / 12) : line(region); };
    tell(0);
    await show(tag, mine);
    const mineHuts = look.stamps ? huts.filter((h) => h.region === region.id && visits()[h.id]).sort(() => Math.random() - 0.5).slice(0, 3) : [];
    const t0 = performance.now(), hold = secs * 1000;
    let next = 0, shown = -1;
    for (let f = 0; f < 1; f = (performance.now() - t0) / hold) {
      // Shadows are redrawn as often as this device can manage without holding up the flight.
      const began = performance.now();
      if (lit && look.light && !calm.matches && began >= next) { await light(f); const cost = performance.now() - began; next = began + Math.max(66, cost * 7); }
      tell(f);
      const s = Math.floor(f * 3);
      if (s !== shown && mineHuts[s]) {
        shown = s;
        side.lastChild?.classList.remove('in');
        const hut = mineHuts[s], hold2 = document.createElement('div');
        hold2.innerHTML = stamp(hut, { bagged: true, date: visits()[hut.id]?.date ?? '', ...(look.moods && lit ? { mood: moodOf({ ...sunAt(nzTime(day, at(hour(f))), lat, lon), weather, snowLine: look.weather ? shot.snowLine : undefined }) } : {}) });
        const old = side.lastChild, svg = hold2.firstElementChild;
        side.append(svg); void svg.getBoundingClientRect(); svg.classList.add('in');
        if (old) setTimeout(() => old.remove(), 1300);
      }
      await new Promise(requestAnimationFrame);
      alive(mine);
    }
  }

  async function lines(region, grid, mine) {
    const el = layer('lineart'), c = document.createElement('canvas');
    // Whole on a phone. On a wide screen it is bigger than the page, which follows the lines down as they are drawn.
    const follow = innerWidth > innerHeight && !calm.matches, wide = follow ? innerWidth * 0.66 : Math.min(innerWidth * 0.96, innerHeight * 0.97 / 1.414), tall = wide * 1.414;
    await drawPrint(c, region, grid, huts, visits(), Math.min(1800, Math.round(wide * Math.min(2, devicePixelRatio))));
    alive(mine);
    el.append(c);
    c.style.cssText = `width:${wide}px;height:${tall}px;margin-top:${follow ? 0 : (innerHeight - tall) / 2}px`;
    if (follow) c.animate([{ transform: 'none' }, { transform: `translateY(${innerHeight - tall}px)` }], { duration: 7500, delay: 2600, fill: 'forwards', easing: 'ease-in-out' });
    if (!calm.matches) c.animate([{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }], { duration: 8000, delay: 1200, fill: 'both', easing: 'linear' });
    await show(el, mine);
    await wait(11000, mine);
  }

  async function view(region, grid, mine) {
    const mineHuts = huts.filter((h) => h.region === region.id), got = mineHuts.filter((h) => visits()[h.id]);
    const hut = pick([...(got.length ? got : mineHuts)].sort((a, b) => b.alt - a.alt).slice(0, 6));
    const el = layer('view'), p = document.createElement('p'), small = document.createElement('small');
    const tall = innerHeight * 0.66, { canvas, seen } = panorama(hut, region, grid, huts, Math.min(3, Math.max(1, tall * Math.min(2, devicePixelRatio) / 250)));
    p.textContent = hut.name; small.textContent = `The view from ${hut.alt.toLocaleString('en-NZ')} m${seen ? `, with ${seen === 1 ? 'one other hut' : `${seen} other huts`} in sight` : ''}`;
    p.append(small); el.append(canvas, p);
    const wide = tall * 1440 / 250, spare = Math.max(0, wide - innerWidth), run2 = Math.min(spare, wide * 0.3), mid = -spare / 2;
    if (calm.matches) canvas.style.transform = `translateX(${mid}px)`;
    else canvas.animate([{ transform: `translateX(${mid + run2 / 2}px)` }, { transform: `translateX(${mid - run2 / 2}px)` }], { duration: 18000, fill: 'forwards', easing: 'linear' });
    await show(el, mine);
    await wait(13500, mine);
  }

  async function play(mine) {
    if (map()) await map().setStyle('dawn', look.names);
    const list = keptAreas().length ? keptAreas().map(regionById) : REGIONS, shots = (id) => SHOTS[id] ?? ANYWHERE;
    for (let i = Math.floor(Math.random() * list.length); ; i++) {
      const region = list[i % list.length];
      await title(region, mine);
      const least = wait(innerWidth > innerHeight ? 7500 : 5000, mine);
      let grid = null, flies = false;
      try { grid = await loadHeights(region.id); alive(mine); flies = !!map() && await map().setRegion(region.id); } catch (e) { if (e === STOP) throw e; }
      await least;
      for (const scene of [
        () => flies && flight(region, shots(region.id)[0], mine), () => grid && look.lines && lines(region, grid, mine),
        () => flies && flight(region, shots(region.id)[1], mine), () => grid && look.skyline && view(region, grid, mine),
      ]) {
        // One picture that will not draw should not end the tour.
        try { await scene(); } catch (e) { if (e === STOP) throw e; }
        alive(mine);
      }
      map()?.tour(null);
    }
  }

  /** byHand: the person pressed Play, so fill the screen and keep it awake. */
  function start(byHand) {
    const mine = ++run;
    box.replaceChildren(); box.hidden = false; box.style.opacity = '';
    box.focus();
    from = null; begun = performance.now(); grace = byHand ? 3000 : 1000;
    if (byHand) {
      document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => { full = true; }, () => {});
      navigator.wakeLock?.request('screen').then((l) => { if (mine === run) lock = l; else l.release(); }, () => {});
    }
    play(mine).catch((e) => { if (e !== STOP) stop(); });
  }
  function stop() {
    if (box.hidden) return;
    run++;
    lock?.release().catch(() => {}); lock = null;
    if (full && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    full = false;
    map()?.tour(null);
    // The screen stays covered for a moment, so the touch that ends it presses nothing underneath.
    const veil = layer('veil');
    veil.style.transition = 'none'; veil.classList.add('on');
    Promise.resolve(ended()).catch(() => {}).then(() => { if (!veil.isConnected) return; box.replaceChildren(); box.hidden = true; });
  }
  for (const e of ['pointerdown', 'wheel']) box.addEventListener(e, (x) => { x.stopPropagation(); if (performance.now() - begun > 500) stop(); }, { passive: true });
  // A hand still settling after the click, or a nudged desk, should not end it. A real move should.
  box.addEventListener('pointermove', (e) => {
    const now = performance.now();
    if (e.pointerType !== 'mouse' || now - begun < grace) return;
    if (!from || now - from[2] > 800) from = [e.clientX, e.clientY, now];
    if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 20) stop();
  });
  addEventListener('keydown', (e) => { if (!box.hidden) { e.preventDefault(); e.stopPropagation(); stop(); } }, true);
  document.addEventListener('fullscreenchange', () => { if (document.fullscreenElement) full = true; else if (full && !box.hidden) { full = false; stop(); } });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  return { start, stop, get on() { return !box.hidden; } };
}
