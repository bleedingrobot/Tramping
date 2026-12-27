// The history of a hut: who built it, what stood there before and what has happened since.
import histories from './data/histories.json' with { type: 'json' };

/** The History section of a hut's page, or nothing when no history is written for it. */
export function hutHistory(h, esc, all = histories) {
  const past = all[h.id];
  if (!past) return '';
  const clubs = [past.sources.some((s) => s.club) && 'the Tararua Tramping Club', past.sources.some((s) => s.url.includes('wtmc.org.nz')) && 'the Wellington Tramping and Mountaineering Club'].filter(Boolean);
  const thanks = clubs.length ? `<p class="fine">With thanks to ${clubs.join(' and ')}, who let us draw on what they have published.</p>` : '';
  return `<h3>History</h3>${past.about ? `<p>${esc(past.about)}</p>` : ''}
    <ol class="past">${past.years.map(([year, what]) => `<li><b>${esc(year)}</b>${esc(what)}</li>`).join('')}</ol>${thanks}
    <details class="pastfrom"><summary>Where this comes from</summary><ul>${past.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join('')}</ul></details>`;
}
