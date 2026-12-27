// Links to the Tararua Tramping Club's own reports of trips to a hut.
import reports from './data/trip-reports.json' with { type: 'json' };

const PAGE = 'https://www.ttc.org.nz/TripReports/';
const SHOWN = 4;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const when = (date) => { const [y, m] = date.split('-'); return m ? `${MONTHS[m - 1]} ${y}` : y; };

/** The trip reports about a hut, newest first, or nothing when there are none. */
export function tripReports(h, esc, all = reports) {
  const mine = all.filter((r) => r.huts.includes(h.id));
  if (!mine.length) return '';
  const list = (some) => `<ul class="reports">${some.map((r) => `<li><a href="${esc(PAGE + r.page)}" target="_blank" rel="noopener"><b>${when(r.date)}</b>${esc(r.about)}</a></li>`).join('')}</ul>`;
  const older = mine.slice(SHOWN);
  return `<h3>Trip reports</h3><p>Written by members of the Tararua Tramping Club, on the club's website. Opening one needs a connection.</p>
    ${list(mine.slice(0, SHOWN))}${older.length ? `<details class="pastfrom"><summary>${older.length} older</summary>${list(older)}</details>` : ''}`;
}
