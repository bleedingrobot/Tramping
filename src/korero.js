// Māori stories of the land: what iwi have published about their own mountains, rivers and lakes, credited to them.
// The list is src/data/korero.json, kept by hand. The words are short summaries of ours, as the iwi's own may be in copyright, and each one says whose story it is and leads to where they tell it.
// It comes with the site, so it works with no reception.
import { distance, onMap } from './geo.js';
import { plain } from './names.js';

const NEAR = 10000; // metres from a hut for a story to be on its page

export const unpack = (s) => ({ ...s, id: `korero/${s.id}`, key: s.id, korero: true });
/** Who tells it: "Rangitāne o Manawatū", and each iwi where there is more than one telling. */
export const tellers = (s) => new Intl.ListFormat('en-NZ').format([...new Set(s.tellings.map((t) => t.iwi))]);
/** The sign on both maps and in lists: someone speaking of the land. */
export const koreroSign = () => '<svg viewBox="0 0 24 24" class="korerosign" aria-hidden="true"><circle class="b" cx="12" cy="12" r="10.4"/><path class="h" d="M6 7.2h12v8h-6.4L8.4 18v-2.8H6z"/><path class="l" d="m8 13 2.6-3.4 1.6 2 1.2-1.4L16 13"/></svg>';
/** The stories to offer on a hut's page, closest first. */
export const nearHut = (list, hut) => list.map((s) => ({ s, m: distance(s.lat, s.lon, hut.lat, hut.lon) })).filter((x) => x.m < NEAR).sort((a, b) => a.m - b.m).slice(0, 3);

export function createKorero({ esc, plural, huts, ui, look, here, areaName, go, goTo, redraw, show }) {
  let list = null, asked = null;
  const load = () => (asked ??= import('./data/korero.json').then((d) => { list = d.default.map(unpack); drawMarks(); if (ui.open?.koreros || ui.open?.hut) redraw(); }, () => { asked = null; }));
  function drawMarks() { show('setKorero', look.korero && list ? list : []); }
  const far = (m) => (m < 1000 ? `${Math.max(50, Math.round(m / 50) * 50)} m away` : `${(m / 1000).toFixed(1)} km away`);
  const row = (s, more = '') => `<button class="pinrow talerow" data-korero="${s.key}">${koreroSign()}<span><strong>${esc(s.name)}</strong><small>${[more, `Told by ${esc(tellers(s))}`].filter(Boolean).join(' · ')}</small><em>${esc(s.tellings[0].brief)}</em></span></button>`;
  const button = () => '<button class="lines" data-koreros><svg viewBox="0 0 48 24" aria-hidden="true"><path d="M8 3h32v14H25l-7 5v-5H8z"/><path d="m13 14 7-8 5 5 3-3 7 6"/></svg><span>Māori stories of the land</span></button>';

  function rows() {
    const q = plain((ui.open.find ?? '').trim()), some = (list ?? []).filter((s) => !q || plain([s.name, s.place, ...s.tellings.flatMap((t) => [t.iwi, t.brief])].join(' ')).includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'mi'));
    const mine = some.filter((s) => onMap(here(), s.lat, s.lon)), others = some.filter((s) => !mine.includes(s));
    return `${mine.length ? `<h3>${esc(areaName(here()))}</h3>${mine.map((s) => row(s)).join('')}` : ''}${others.length ? `<h3>${mine.length ? 'Elsewhere in New Zealand' : 'Around New Zealand'}</h3>${others.map((s) => row(s, esc(s.place))).join('')}` : ''}` || '<p>No stories match.</p>';
  }
  function view() {
    const head = '<button class="back" data-back>Done</button><h2>Māori stories of the land</h2>';
    if (!list) { load(); return `${head}<p role="status">Loading the stories…</p>`; }
    return `${head}<p>${plural(list.length, 'place')} with a story that iwi have published. ${look.korero ? 'Tap one here or on the map.' : 'Turn on Māori stories in Settings to see them on the map.'}</p>
      <input type="search" id="k-find" placeholder="Find a place, an iwi or a word" aria-label="Find a place, an iwi or a word in a story" value="${esc(ui.open.find ?? '')}">
      <div id="korerolist">${rows()}</div>
      <p><small>These stories belong to the iwi who tell them. Neighbouring iwi can tell the same place's story differently, and many are not written down for others to read, so a place missing here may still have one.</small></p>`;
  }
  /** One iwi's telling: a summary, and the way to their own words. */
  const telling = (t) => `<section class="telling"><h3>${esc(t.iwi)}</h3>
      <p class="origin">${esc(t.brief)}</p>
      <a class="alt" href="${esc(t.source[1])}" target="_blank" rel="noopener">Read it in their own words</a>
      <p><small>This is a short summary in our words. ${esc(t.iwi)} tell it in full ${t.page ? `in ${esc(t.source[0])}, on page ${t.page}` : `on ${esc(t.source[0])}`}. Opening it needs a connection${t.mb ? `, and it is a ${t.mb} MB file` : ''}.</small></p></section>`;
  function storyView(s) {
    const near = huts.map((h) => ({ h, m: distance(s.lat, s.lon, h.lat, h.lon) })).filter((x) => x.m < 12000).sort((a, b) => a.m - b.m).slice(0, 3);
    return `<button class="back" data-koreros>All Māori stories</button>
      <div class="pinhead talehead">${koreroSign()}<div><h2>${esc(s.name)}</h2><small>${esc(s.place)}</small></div></div>
      ${s.tellings.length > 1 ? `<p>${esc(tellers(s))} each tell of this place.</p>` : ''}
      ${s.tellings.map(telling).join('')}
      <button class="alt" data-koreroat>Show it on the map</button>
      ${near.length ? `<h3>Huts nearby</h3><div class="mine">${near.map(({ h }) => `<button data-hut="${h.id}">${esc(h.name)}</button>`).join('')}</div>` : ''}`;
  }
  function atHut(h) {
    const near = look.korero && list ? nearHut(list, h) : [];
    return near.length ? `<h3>Māori stories near here</h3>${near.map(({ s, m }) => row(s, far(m))).join('')}` : '';
  }
  async function pick(s) {
    const from = ui.open?.koreros ? { ...ui.open, at: document.getElementById('body').scrollTop } : ui.open?.korero ? ui.open.from : undefined; // so that Back lands where the list was left
    go({ korero: s, from }, 'huts');
    await goTo(s);
    if (ui.open?.korero === s) show('focus', s.lat, s.lon);
  }
  /** Deals with a press on one of this file's buttons. False if it was not one. */
  function press(b) {
    const d = b.dataset;
    if (d.korero) { const s = list?.find((x) => x.key === d.korero); if (s) pick(s); }
    else if ('koreros' in d) { const to = ui.open?.from ?? { koreros: true }; go(to, 'huts'); document.getElementById('body').scrollTop = to.at ?? 0; }
    else if ('koreroat' in d) show('focus', ui.open.korero.lat, ui.open.korero.lon);
    else return false;
    return true;
  }
  /** Typing in the search box. False if the field is not this one. */
  function input(el) {
    if (el.id !== 'k-find') return false;
    ui.open.find = el.value;
    document.getElementById('korerolist').innerHTML = rows();
    return true;
  }
  return { load, button, view, storyView, atHut, pick, press, input, drawMarks };
}
