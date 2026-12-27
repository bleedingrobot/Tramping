// The strip of controls for the moving sun and the weather.
import { WEATHERS } from './sky.js';
import { nzTime, sunAt, daylight } from './sun.js';
import { weatherNow } from './weather.js';

const SEASONS = [['06-21', 'Midwinter'], ['today', 'Today'], ['12-21', 'Midsummer']];
export const clock = (h) => { const m = Math.round(h * 60) % 1440, x = Math.floor(m / 60); return `${x % 12 || 12}:${String(m % 60).padStart(2, '0')} ${x < 12 ? 'am' : 'pm'}`; };
const nzNow = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Pacific/Auckland', hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: +p.hour + p.minute / 60 };
};

/** centre() gives { id, lat, lon, top } of the range on show. show(look) lights the map and says if it worked. */
export function createSkyBar({ box, look, centre, show, trouble }) {
  let open = false, hour = 7, season = 'today', weather = 'clear', live = null, busy = false, again = false;
  const day = () => { const { day: d } = nzNow(); return season === 'today' ? d : `${d.slice(0, 4)}-${season}`; };

  function sky() {
    const c = centre(), s = sunAt(nzTime(day(), hour), c.lat, c.lon);
    return { ...s, weather, snowLine: live?.snowLine ?? undefined };
  }
  // A drag asks for more pictures than can be drawn, so only the newest one waits.
  async function light() {
    if (busy) { again = true; return; }
    busy = true;
    try { do { again = false; await show(open ? sky() : null); } while (again); }
    catch { open = false; draw(); show(null); trouble('The light did not load', 'Check the connection and try again.'); }
    finally { busy = false; }
  }
  function words() {
    const c = centre(), { rise, set } = daylight(day(), c.lat, c.lon);
    box.querySelector('output').textContent = clock(hour);
    box.querySelector('#sk-sun').textContent = `Sun up ${clock(rise)}, down ${clock(set)}`;
  }
  function draw() {
    box.hidden = !open;
    if (!open) { box.replaceChildren(); return; }
    box.innerHTML = `<button data-shutsky aria-label="Close sun and weather"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>${look.light ? `<div class="when"><output for="sk-hour"></output><small id="sk-sun"></small></div>
      <input type="range" id="sk-hour" min="4" max="23" step="0.05" value="${hour}" aria-label="Time of day">
      <div class="seg">${SEASONS.map(([k, t]) => `<button data-season="${k}" aria-pressed="${season === k}">${t}</button>`).join('')}</div>` : ''}
      ${look.weather ? `<div class="seg">${WEATHERS.map(([k, t]) => `<button data-weather="${k}" aria-pressed="${!live && weather === k}">${t}</button>`).join('')}<button data-live aria-pressed="${!!live}">Now</button></div>
      ${live ? `<small>${live.text} <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> forecast model, not a warning service.</small>` : ''}` : ''}`;
    if (look.light) words();
  }
  async function goLive() {
    const c = centre();
    try {
      const found = await weatherNow(c.id, c.lat, c.lon, c.top);
      if (centre().id !== c.id || !open) return;
      live = found; weather = found.weather; season = 'today'; hour = Math.min(23, Math.max(4, nzNow().hour));
    } catch { live = null; trouble('No forecast', navigator.onLine ? 'Try again in a few minutes.' : 'You are offline and none is saved for this hour.'); }
    draw(); light();
  }
  box.addEventListener('input', (e) => { if (e.target.id === 'sk-hour') { hour = +e.target.value; words(); light(); } });
  box.addEventListener('click', (e) => {
    const d = e.target.closest('button')?.dataset;
    if (!d) return;
    if ('shutsky' in d) { open = false; draw(); light(); return; }
    if ('live' in d) return goLive();
    if (d.season) season = d.season;
    if (d.weather) { weather = d.weather; live = null; }
    draw(); light();
    box.querySelector(d.season ? `[data-season="${d.season}"]` : `[data-weather="${d.weather}"]`)?.focus();
  });
  return {
    get open() { return open; },
    toggle(to = !open) { if (to === open) return; open = to; draw(); light(); },
    /** Puts this light back after something else had the map. */
    again() { return light(); },
    /** The range changed, so a live forecast is for the wrong place. */
    moved() { if (!open) return; if (live) { live = null; goLive(); } else { draw(); light(); } },
    /** A switch in Settings changed. */
    changed() { if (!look.light && !look.weather) this.toggle(false); if (!look.weather) { weather = 'clear'; live = null; } if (!look.light) { hour = 7; season = 'today'; } if (open) { draw(); light(); } },
  };
}
