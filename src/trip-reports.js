// Links to two clubs' own reports of trips to a hut: each of the Tararua Tramping Club's, and the
// Wellington Tramping and Mountaineering Club's page for the hut, with how many reports it lists.
import reports from './data/trip-reports.json' with { type: 'json' };
import wtmc from './data/wtmc.json' with { type: 'json' };

const PAGE = 'https://www.ttc.org.nz/TripReports/';
const PLACE = 'https://reports.wtmc.org.nz/places/';
const SHOWN = 4;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = (date) => { const [y, m] = date.split('-'); return m ? `${MONTHS[m - 1]} ${y}` : y; };

/** The trip reports about a hut, newest first, then the Wellington club's, or nothing when there are none. */
export function tripReports(h, esc, all = reports, places = wtmc) {
  const mine = all.filter((r) => r.huts.includes(h.id)), [place, count] = places.huts[h.id] ?? [];
  if (!mine.length && !place) return '';
  const list = (some) => `<ul class="reports">${some.map((r) => `<li><a href="${esc(PAGE + r.page)}" target="_blank" rel="noopener"><b>${when(r.date)}</b>${esc(r.about)}</a></li>`).join('')}</ul>`;
  const older = mine.slice(SHOWN);
  const tararua = mine.length ? `<p>By members of the Tararua Tramping Club, on the club's website.</p>
    ${list(mine.slice(0, SHOWN))}${older.length ? `<details class="pastfrom"><summary>${older.length} older</summary>${list(older)}</details>` : ''}` : '';
  const wellington = place ? `<a class="reportcount" href="${esc(PLACE + place)}" target="_blank" rel="noopener"><b>${count}</b><span>reports of trips here or passing by<small>Wellington Tramping and Mountaineering Club, counted ${esc(places.counted)}</small></span></a>` : '';
  return `<h3>Trip reports</h3>${wellington}${tararua}<p class="fine">Opening a report needs a connection.</p>`;
}
