// The page a shared link opens. It needs no sign-in, keeps nothing on the reader's device, and never touches their own record.
import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource/barlow-condensed/latin-ext-600.css';
import '@fontsource/barlow-condensed/latin-ext-700.css';
import './share.css';
import { URL as SITE, KEY } from './supabase.js';
import { calendar, cleanTrip, homeHtml } from './home.js';
import { cleanStory, mapOf, storyHtml } from './story.js';
import { drawWay } from './waymap.js';

const page = document.getElementById('page');
let shown = '', trip = null, got = null, asking = false;
const say = (title, text) => { page.innerHTML = `<div class="sh-wait" role="status"><h1>${title}</h1><p>${text}</p></div>`; };
document.body.classList.add('shared');

async function ask() {
  const id = location.hash.slice(1);
  if (!/^[A-Za-z0-9_-]{22}$/.test(id)) return { gone: true };
  const r = await fetch(`${SITE}/functions/v1/share`, { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
  if (r.status === 404) return { gone: true };
  if (!r.ok) throw new Error('server');
  return r.json();
}
async function open() {
  if (asking) return;
  asking = true;
  try {
    got = await ask();
    if (got.gone) { shown = ''; trip = null; return say('This link is off', 'It was turned off, has run out, or part of the address is missing. Ask whoever sent it for a new one.'); }
    if (got.kind === 'trip') { trip = cleanTrip(got.data); if (!trip) throw new Error('shape'); return showTrip(); }
    const d = cleanStory(got.data);
    if (!d) throw new Error('shape');
    if (shown) return;
    shown = 'story';
    document.title = d.name || 'A tramp';
    page.innerHTML = storyHtml(d, got.photos ?? {});
    const c = page.querySelector('[data-way]');
    if (c) await drawWay(c, mapOf(d));
  } catch {
    if (!shown) say('This did not open', navigator.onLine ? 'Try again in a minute.' : 'It needs a connection. Try again when you are online.');
    else if (trip) page.querySelector('.hp-old')?.removeAttribute('hidden');
  } finally { asking = false; }
}
function showTrip() {
  const html = homeHtml(trip, { outAt: got.outAt, changed: got.changed });
  if (html === shown) { page.querySelector('.hp-old').hidden = true; return; }
  const top = scrollY;
  shown = html;
  document.title = trip.name || 'Tramping trip';
  page.innerHTML = `<p class="hp-old" role="status" hidden>This page could not check for news just now, so it may be out of date.</p>${html}`;
  scrollTo(0, top);
  drawWay(page.querySelector('[data-way]'), trip).catch(() => {});
}
page.addEventListener('click', (e) => {
  if (!e.target.closest('[data-ics]')) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([calendar(trip, location.href)], { type: 'text/calendar' }));
  a.download = 'trampers-due.ics';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
});
open();
addEventListener('hashchange', () => { shown = ''; open(); });
addEventListener('online', open);
document.addEventListener('visibilitychange', () => { if (!document.hidden && shown !== 'story') open(); });
setInterval(() => { if (!document.hidden && trip) open(); }, 120000);
