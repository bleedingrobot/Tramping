// The emergency guide. All of it, pictures included, is part of the site's code, so it is here whenever the site opens, with or without reception.
import guide from './data/emergency.json' with { type: 'json' };
import { gridRef, toNztm, wayTo } from './gridref.js';
import { nearestHut } from './near.js';
import { plans, scene } from './look/rescue.js';

export const { topics, sources, checked } = guide;
const ROUGH = 100, OLD = 5 * 60000; // metres and ms: past these a position comes with a warning
const GOOD = 25, SETTLE = 60000; // saving power, the search stops once it is this close, or this long after its first position
const HOPE = 60000; // ms for which a much better position is kept over a worse one that came later

/** Whether a new position should take the place of the last one. Under trees they jump about. */
export const better = (now, next) => !now || next.accuracy <= Math.max(GOOD, now.accuracy * 2) || next.at - now.at > HOPE;

const spell = (v, plus, minus) => `${Math.abs(v).toFixed(5)}° ${v < 0 ? minus : plus}`;
const metric = (m) => (m < 950 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
/** Everything there is to say about a place: { ref, e, n, lat, lon, near }. ref is null where there is no Topo50 map, and near is '' far from any hut. */
export function placeWords({ lat, lon }, huts) {
  const ref = gridRef(lat, lon), nztm = ref && toNztm(lat, lon), close = nearestHut(huts, lat, lon);
  return {
    ref: ref && `${ref.sheet} ${ref.east} ${ref.north}`, e: nztm && Math.round(nztm.e), n: nztm && Math.round(nztm.n), lat: spell(lat, 'north', 'south'), lon: spell(lon, 'east', 'west'),
    near: !close || close.m > 30000 ? '' : close.m < 50 ? `At ${close.hut.name}` : `${metric(close.m)} ${wayTo(close.hut.lat, close.hut.lon, lat, lon)} of ${close.hut.name}, in a straight line`,
  };
}
/** How far out a position may be, rounded up. */
const within = (m) => metric(Math.ceil(m / 10) * 10);
const clock = (at) => new Date(at).toLocaleTimeString('en-NZ', { hour: 'numeric', minute: '2-digit' });
/** The message to send to someone who has reception. */
export function helpText(fix, huts) {
  const w = placeWords(fix, huts);
  return `EMERGENCY. I need help. Please call 111, ask for Police, and give them this.\n${w.ref ? `Topo50 grid reference: ${w.ref}\n` : ''}Latitude and longitude: ${fix.lat.toFixed(5)}, ${fix.lon.toFixed(5)}\n${w.near ? `${w.near}\n` : ''}Position from my phone at ${clock(fix.at)}, right to about ${within(fix.accuracy)}.`;
}

const bold = (t) => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const day = (d) => new Date(`${d}T12:00`).toLocaleDateString('en-NZ', { day: 'numeric', month: 'long', year: 'numeric' });
const tel = (label, no) => `<a class="sos-tel" href="tel:${no.replace(/ /g, '')}"><span>${label}</span><b>${no}</b></a>`;

export function createSos({ esc, huts, isOpen, last, saving, toast, geo = globalThis.navigator?.geolocation }) {
  let fix = null, watch = null, end = 0, trouble = '', rested = false;

  // ---- Where you are ---------------------------------------------------------
  function stop() {
    clearTimeout(end); end = 0;
    if (watch !== null) geo.clearWatch(watch);
    watch = null;
  }
  function rest() { stop(); rested = true; tell(); }
  function find() {
    if (watch !== null || !geo) { if (!geo) trouble = 'This browser cannot give its position.'; return tell(); }
    trouble = ''; rested = false;
    watch = geo.watchPosition(({ coords: c, timestamp }) => {
      const next = { lat: c.latitude, lon: c.longitude, accuracy: c.accuracy, at: timestamp || Date.now() };
      trouble = '';
      if (better(fix, next)) fix = next;
      if (saving()) { if (next.accuracy <= GOOD) return rest(); if (!end) end = setTimeout(rest, SETTLE); }
      tell();
    }, (e) => {
      if (e.code === 1) { stop(); trouble = 'Location is turned off for this site. Allow it in your browser\'s settings for this site, then press Find me.'; } else if (!fix) trouble = 'No position yet, still looking. It can take a few minutes under trees or in a valley. Open sky helps.';
      tell();
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    tell();
  }
  function whereHtml() {
    const again = watch === null ? '<button class="alt" data-sosfind>Find me</button>' : '';
    if (!fix) return `<h3>Where you are</h3><p>${trouble || (watch === null ? 'Your position is worked out on this phone. It needs no reception.' : 'Finding you… Stay in the open if it is safe.')}</p>${again}`;
    const w = placeWords(fix, huts), age = Date.now() - fix.at, mins = Math.round(age / 60000);
    const warn = [fix.accuracy > ROUGH && `This is only right to within ${within(fix.accuracy)}.${watch === null ? '' : ' Keep this page open while it gets closer.'}`, age > OLD && 'If you have moved since, it is out of date.', trouble].filter(Boolean);
    return `<h3>${w.ref ? 'Read this out' : 'Where you are'}</h3>${w.ref ? `<p class="sos-ref"><small>Topo50 grid reference</small><b>${w.ref}</b></p>` : ''}
      <dl><div><dt>Latitude</dt><dd>${w.lat}</dd></div><div><dt>Longitude</dt><dd>${w.lon}</dd></div>${w.ref ? `<div><dt>NZTM</dt><dd>${w.e} east, ${w.n} north</dd></div>` : ''}${w.near ? `<div><dt>Nearest hut</dt><dd>${esc(w.near)}</dd></div>` : ''}</dl>
      <p class="sos-when">Right to about ${within(fix.accuracy)}, ${mins < 1 ? 'found just now' : `found ${mins < 60 ? `${mins} min ago` : 'a while ago'}, at ${clock(fix.at)}`}.</p>${warn.map((t) => `<p class="sos-warn">${t}</p>`).join('')}
      <div class="pick"><a class="alt" href="sms:?&body=${encodeURIComponent(helpText(fix, huts))}">Text it to someone</a><button class="alt" data-soscopy>Copy it</button></div>${again.replace('Find me', 'Check again')}`;
  }
  /** Brings the position up to date without touching the rest of the page, so that nothing moves while it is being read. */
  function tell() {
    const el = document.getElementById('sos-where');
    if (!el) return;
    const held = document.activeElement, k = el.contains(held) && (held.matches('a') ? 'a' : `[data-${Object.keys(held.dataset)[0]}]`);
    el.innerHTML = whereHtml();
    if (k) el.querySelector(k)?.focus({ preventScroll: true });
  }

  // ---- Pages -----------------------------------------------------------------
  const credit = (ids) => `<p class="sos-from">From ${ids.map((s) => `<a href="${sources[s][1]}" target="_blank" rel="noopener">${esc(sources[s][0])}</a>`).join('; ')}</p>`;
  const list = (tag, items) => (items ? `<${tag} class="sos-${tag}">${items.map((t) => `<li><span>${bold(t)}</span></li>`).join('')}</${tag}>` : '');
  const part = (p) => `<section class="sos-part${p.urgent ? ' now' : ''}"><h3>${p.h}</h3>${plans[p.picture] ?? ''}${p.text ? `<p>${bold(p.text)}</p>` : ''}${list('ol', p.steps)}${list('ul', p.points)}${p.after ? `<p>${bold(p.after)}</p>` : ''}${(p.phones ?? []).map((x) => tel(...x)).join('')}${credit(p.from)}</section>`;
  const where = () => `<section id="sos-where">${whereHtml()}</section>`;
  function first() {
    return `<button class="back" data-back>Done</button><h2>Emergency</h2>
      <a class="go sos-111" href="tel:111">Call 111, ask for Police</a>
      <p class="sos-lead"><b>Can't get through, and a life is in danger?</b> Set off your beacon. If you are not sure, set it off.</p>
      ${where()}
      <div class="sos-tiles">${topics.map((t) => `<button data-sos="${t.id}">${scene(t.id)}<span><strong>${t.title}</strong><small>${t.sub}</small></span></button>`).join('')}</div>
      <p class="sos-from">This guide works with no reception. It is a short version of advice from New Zealand rescue, outdoor and first aid organisations, named on each page and read on ${day(checked)}. It does not replace a first aid or river safety course. This site sends nothing and calls no one by itself.</p>`;
  }
  function view(id) {
    const t = topics.find((x) => x.id === id);
    if (!t) return first();
    return `<button class="back" data-sos="first">Emergency guide</button><div class="sos-top">${scene(id)}<h2>${t.title}</h2></div>${id === 'call' ? where() : ''}${t.parts.map(part).join('')}${id === 'call' ? '' : '<a class="go sos-111" href="tel:111">Call 111</a>'}`;
  }

  /** After each drawing of the panel, and when the page is hidden or comes back: the search runs only while the guide is being looked at. */
  function shown() {
    if (!isOpen() || document.hidden) { stop(); if (!isOpen()) { rested = false; trouble = ''; } return; }
    const known = last();
    if (known && (!fix || known.at > fix.at)) fix = { lat: known.lat, lon: known.lon, accuracy: known.accuracy, at: known.at };
    if (watch === null && !rested && !trouble) find(); else tell();
  }
  /** Deals with a press on the page. False if it was not one. */
  function press(d) {
    if ('sosfind' in d) find();
    else if ('soscopy' in d) navigator.clipboard.writeText(helpText(fix, huts)).then(() => toast('Copied', 'Paste it into any message.'), () => toast('Not copied', 'Read it out from the screen.'));
    else return false;
    return true;
  }
  return { view, shown, press, tick() { if (isOpen() && !document.hidden) tell(); } };
}
