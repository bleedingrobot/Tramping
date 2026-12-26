// Research notes: what was found out about a hut, where it came from, when it was checked and when to check it again.
import notes from './data/research.json' with { type: 'json' };

const SOON = 14 * 864e5;
/** 'due' once a note's recheck day has come, 'soon' in the two weeks before it, otherwise 'fresh'. Days are like 2026-12-27. */
export function standing(note, today) {
  const left = Date.parse(note.recheck) - Date.parse(today);
  return left <= 0 ? 'due' : left <= SOON ? 'soon' : 'fresh';
}
/** Notes in the order they need checking again. */
export const byDue = (list) => [...list].sort((a, b) => a.recheck.localeCompare(b.recheck) || a.id.localeCompare(b.id));

export function createResearch({ esc, plural, when, isoDay, huts, list = notes }) {
  const today = () => isoDay(new Date());
  const isDue = (n) => standing(n, today()) === 'due';
  const nameOf = (id) => huts.find((h) => h.id === id).name;
  const again = (n) => ({ due: `<b class="warned">Needs checking again (was due ${when(n.recheck)})</b>`, soon: `<b>Check again by ${when(n.recheck)}</b>`, fresh: `Check again by ${when(n.recheck)}` }[standing(n, today())]);
  const dates = (n) => `${n.added === n.checked ? `Added and checked ${when(n.checked)}` : `Added ${when(n.added)}. Last checked ${when(n.checked)}`}. ${again(n)}.`;
  const gaps = (n) => (n.gaps ? `<p class="gap">Still to find out</p><ul class="why">${n.gaps.map((g) => `<li>${esc(g)}</li>`).join('')}</ul>` : '');
  const picture = (p) => `<figure><button data-picture="${esc(p.src)}" aria-label="Open larger: ${esc(p.alt)}"><img src="${esc(p.src)}" width="${p.width}" height="${p.height}" alt="${esc(p.alt)}" loading="lazy"></button>
    <figcaption>${(p.key ?? []).map((k) => `<span class="key"><i style="background:${esc(k.color)}"></i>${esc(k.text)}</span>`).join('')}<small>${esc(p.credit)}</small></figcaption></figure>`;
  const note = (n, i) => `<details class="found"${i ? '' : ' open'}><summary><span><strong>${esc(n.topic)}</strong><small>${dates(n)}</small></span></summary>${(n.pictures ?? []).map(picture).join('')}
    <ul class="why">${n.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>${gaps(n)}
    <p class="from">From ${n.sources.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a>`).join(', ')}.</p></details>`;

  function atHut(h) {
    const here = list.filter((n) => n.huts.includes(h.id));
    return here.length ? `<h3>Research notes</h3>${here.map(note).join('')}` : '';
  }
  function button() {
    const due = list.filter(isDue).length;
    return list.length ? `<button class="alt" data-research>Research notes${due ? ` (${due} to check again)` : ''}</button>` : '';
  }
  /** Every note in the country, the ones that need checking first. */
  function view() {
    const row = (n) => `<div class="found"><strong>${esc(n.topic)}</strong><small>${dates(n)}</small>${n.huts.map((id) => `<button class="link" data-hut="${esc(id)}">${esc(nameOf(id))}</button>`).join(' ')}</div>`;
    const sorted = byDue(list), due = sorted.filter(isDue), rest = sorted.filter((n) => !isDue(n));
    return `<button class="back" data-back>All plans</button><h2>Research notes</h2>
      <p>${due.length ? `${plural(due.length, 'note')} to check again.` : 'Nothing needs checking again yet.'} The next ones due are first.</p>
      ${due.length ? `<h3>Check again now</h3>${due.map(row).join('')}` : ''}${rest.length ? `<h3>Up to date</h3>${rest.map(row).join('')}` : ''}`;
  }
  return { atHut, button, view };
}
