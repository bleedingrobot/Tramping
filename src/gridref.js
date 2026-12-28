// Places as New Zealand maps and rescuers write them: Topo50 grid references, and the NZTM2000 numbers behind them.
// A phone's position (WGS84) is within a metre or two of NZGD2000, which these are worked out on.
const A = 6378137, F = 1 / 298.257222101, K0 = 0.9996, LON0 = 173, EAST0 = 1600000, NORTH0 = 10000000;
const n = F / (2 - F), RADIUS = A / (1 + n) * (1 + n * n / 4 + n ** 4 / 64), E = Math.sqrt(F * (2 - F));
const BEND = [n / 2 - 2 * n * n / 3 + 5 * n ** 3 / 16, 13 * n * n / 48 - 3 * n ** 3 / 5, 61 * n ** 3 / 240];
const rad = Math.PI / 180;

/** { e, n } in metres on New Zealand Transverse Mercator 2000. */
export function toNztm(lat, lon) {
  const s = Math.sin(lat * rad), d = (lon - LON0) * rad, t = Math.sinh(Math.atanh(s) - E * Math.atanh(E * s));
  const xi = Math.atan2(t, Math.cos(d)), eta = Math.atanh(Math.sin(d) / Math.hypot(1, t));
  let x = eta, y = xi;
  BEND.forEach((b, i) => { const j = 2 * (i + 1); x += b * Math.cos(j * xi) * Math.sinh(j * eta); y += b * Math.sin(j * xi) * Math.cosh(j * eta); });
  return { e: EAST0 + K0 * RADIUS * x, n: NORTH0 + K0 * RADIUS * y };
}

/** The place at a point of that grid, the other way round from toNztm. */
export function fromNztm(e, north) {
  let lat = -41, lon = 173;
  for (let i = 0; i < 12; i++) {
    const at = toNztm(lat, lon), de = e - at.e, dn = north - at.n;
    if (Math.hypot(de, dn) < 0.001) break;
    lat += dn / 111100; lon += de / (111300 * Math.cos(lat * rad));
  }
  return { lat, lon };
}
/** Which way true north is on the grid at a place, in degrees east of grid north. */
export function trueNorth(lat, lon) {
  const a = toNztm(lat, lon), b = toNztm(lat + 0.01, lon);
  return Math.atan2(b.e - a.e, b.n - a.n) / rad;
}

// The Topo50 sheets, from LINZ's own calculator (github.com/linz/argo-tasks, src/utils/mapsheet.ts, MIT).
// Each is 24 km by 36 km. The rows run from AS in the north, and each row has these columns.
const WEST = 988000, TOP = 6234000, WIDE = 24000, HIGH = 36000;
const ROWS = {
  AS: '21-22 24-24', AT: '23-26', AU: '24-29', AV: '24-30', AW: '25-32', AX: '27-33', AY: '28-35', AZ: '28-36', BA: '29-37', BB: '30-37', BC: '30-38 40-41',
  BD: '31-46', BE: '31-46', BF: '30-45', BG: '29-45', BH: '28-44', BJ: '27-43', BK: '28-40', BL: '28-40', BM: '23-25 32-39', BN: '22-29 32-38', BP: '22-37',
  BQ: '21-36', BR: '19-30 32-34', BS: '19-29', BT: '18-28', BU: '16-27', BV: '15-27', BW: '14-26', BX: '12-26', BY: '10-26', BZ: '8-23', CA: '7-22', CB: '6-20',
  CC: '5-20', CD: '4-19', CE: '4-18', CF: '4-17', CG: '4-16', CH: '5-14', CJ: '7-11', CK: '7-9',
};
const pad = (x, wide) => String(x).padStart(wide, '0');

/** The Topo50 sheet a place is on, or '' where no sheet is printed. */
export function sheetAt(e, north) {
  const row = Object.keys(ROWS)[Math.floor((TOP - north) / HIGH)], col = Math.floor((e - WEST) / WIDE);
  return row && ROWS[row].split(' ').some((r) => { const [a, b] = r.split('-'); return col >= +a && col <= +b; }) ? row + pad(col, 2) : '';
}
/** { sheet, east, north }, such as BN34 208 088: the map, then tenths of its kilometre squares. Null where there is no map. */
export function gridRef(lat, lon) {
  const at = toNztm(lat, lon), sheet = sheetAt(at.e, at.n), tenths = (m) => pad(Math.round(m / 100) % 1000, 3);
  return sheet ? { sheet, east: tenths(at.e), north: tenths(at.n) } : null;
}
const WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Which way the second place is from the first, in words. */
export function wayTo(lat, lon, lat2, lon2) {
  const turn = Math.atan2((lon2 - lon) * Math.cos((lat + lat2) / 2 * rad), lat2 - lat) / rad;
  return WINDS[Math.round((turn + 360) / 45) % 8];
}
