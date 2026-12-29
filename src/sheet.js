// The gear list for a plan, and the trip sheet to leave with someone at home.
import { FOOD, GAS } from './food.js';
import { inOneLine } from './totals.js';

const BASE = ['Pack and liner', 'Rain jacket', 'Overtrousers', 'Warm layer', 'Spare dry clothes', 'Warm hat and gloves', 'Sun hat and sunscreen', 'Boots and gaiters',
  'Map and compass', 'Head torch and spare batteries', 'Locator beacon', 'First aid kit', 'Survival blanket or shelter', 'Lighter and firelighters', 'Water bottle',
  FOOD, 'Phone, charged, with maps saved', 'Rubbish bag'];
const NIGHT = ['Sleeping bag', 'Cooker and pot', GAS, 'Mug, bowl and spoon', 'Toothbrush and toiletries', 'Toilet paper and trowel', 'Hut tickets or pass', 'Hut shoes', 'Earplugs'];
const COLD = ['Ice axe and crampons, and how to use them', 'Extra warm layer', 'Snow goggles or sunglasses'];

/** A fresh list: the last one this person used, unpacked, or a starting one for the length and season. */
export function startGear(plan, plans) {
  const last = plans.find((p) => p !== plan && p.gear?.length && (p.days.length > 1) === (plan.days.length > 1));
  if (last) return last.gear.map((g) => ({ name: g.name, packed: false, ...(g.g >= 0 && { g: g.g }) }));
  const month = plan.start ? +plan.start.slice(5, 7) : 0;
  return [...BASE, ...(plan.days.length > 1 ? NIGHT : []), ...(month >= 5 && month <= 10 ? COLD : [])].map((name) => ({ name, packed: false }));
}

/** A small plain map of the way: lines are lists of [lat, lon], stops are { lat, lon, name, hut }. */
export function wayMap(lines, stops, esc) {
  const all = [...lines.flatMap((l) => l.points), ...stops.map((s) => [s.lat, s.lon])];
  if (all.length < 2) return '';
  const lats = all.map((p) => p[0]), lons = all.map((p) => p[1]), top = Math.max(...lats), left = Math.min(...lons);
  const squash = Math.cos(top * Math.PI / 180), w = (Math.max(...lons) - left) * squash, h = top - Math.min(...lats);
  const W = 640, H = 340, pad = 46, k = Math.min((W - pad * 2) / (w || 1e-3), (H - pad * 2) / (h || 1e-3));
  const ox = (W - w * k) / 2, oy = (H - h * k) / 2;
  const xy = (p) => [ox + (p[1] - left) * squash * k, oy + (top - p[0]) * k];
  const paths = lines.map((l) => `<path d="M${l.points.map((p) => xy(p).map((v) => v.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="#c93f0c" stroke-width="3" stroke-linejoin="round" ${l.formed ? '' : `stroke-dasharray="${l.straight || l.unofficial ? '2 7' : '7 5'}"`}/>`).join('');
  const km = [1, 2, 5, 10, 20].find((n) => n / 111.32 * k > 60) ?? 20, bar = km / 111.32 * k, boxes = [];
  const marks = stops.map((s) => {
    const [x, y] = xy([s.lat, s.lon]), wide = s.name.length * 7.2 + 14;
    const spots = [[x + 10, y + 5, 'start'], [x - 10, y + 5, 'end'], [x, y - 14, 'middle'], [x, y + 24, 'middle']].map(([a, b, anchor]) => ({ a, b, anchor, l: anchor === 'start' ? a : anchor === 'end' ? a - wide : a - wide / 2 }));
    const clear = (q) => q.l > 2 && q.l + wide < W - 2 && !boxes.some((o) => q.l < o[2] && q.l + wide > o[0] && q.b - 14 < o[3] && q.b + 4 > o[1]);
    const at = spots.find(clear) ?? spots[0];
    boxes.push([at.l, at.b - 14, at.l + wide, at.b + 4]);
    return `<g>${s.hut ? `<path transform="translate(${x - 9} ${y - 10}) scale(.75)" d="M12 3 2 11h3v9h14v-9h3z" fill="#c93f0c" stroke="#fff" stroke-width="1.5"/>` : `<circle cx="${x}" cy="${y}" r="5" fill="#fff" stroke="#10241a" stroke-width="2.5"/>`}
      <text x="${at.a}" y="${at.b}" text-anchor="${at.anchor}" font-size="15" font-weight="600" fill="#10241a" stroke="#fbf8ef" stroke-width="4" paint-order="stroke">${esc(s.name)}</text></g>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Map of the way"><rect width="${W}" height="${H}" fill="#eef1e4"/>${paths}${marks}
    <g stroke="#10241a" stroke-width="2" fill="none"><path d="M16 ${H - 14}v-5m0 5h${bar.toFixed(1)}v-5M${W - 24} 40V16m-6 8 6-8 6 8"/></g>
    <g font-size="13" fill="#10241a" font-weight="600"><text x="${24 + bar}" y="${H - 11}">${km} km</text><text x="${W - 24}" y="55" text-anchor="middle">N</text></g></svg>`;
}

/** The whole trip in plain words, for a message. */
export function sheetText({ name, dates, days, total, plan, pins = [], warnings = [], turns = [], tides = [], checks = [] }) {
  const part = (list) => list.filter(Boolean).join('\n');
  return [part([name || 'Tramping trip', dates, days.length > 1 && total && inOneLine(total) && `Whole trip: ${inOneLine(total)}`]), part(days.map((d) => `${d.title}: ${d.way}${d.facts ? ` (${d.facts})` : ''}`)), checks.length && part(['Check these parts very carefully:', ...checks]), turns.length && part(['Going against a guided route:', ...turns]), warnings.length && part(['DOC alerts for this trip:', ...warnings]), tides.length && part(['Tides on this trip:', ...tides, 'Tide predictions: LINZ. Not official tide tables.']), pins.length && part(['Track notes on the way:', ...pins]), part([
    plan.party && `Who: ${plan.party}`, plan.car && `Car: ${plan.car}`, plan.contact && `Contact: ${plan.contact}`,
    plan.overdue && `If you have not heard from us by ${plan.overdue}, call 111 and ask for the Police.`, plan.notes && `Notes: ${plan.notes}`,
  ])].filter(Boolean).join('\n\n');
}
