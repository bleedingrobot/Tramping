// Reads the alerts DOC has put on huts, tracks and campsites and hands them to anyone, as they are public. DOC's key stays here.
// Kept apart from index.ts so the tests can run it.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
};
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const BASE = 'https://api.doc.govt.nz', HOUR = 3600e3, WAIT = 60e3, WEEK = 7 * 24 * HOUR;

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', hellip: '…', bull: '•', deg: '°', macr: '¯', frac12: '½', Amacr: 'Ā', amacr: 'ā', Emacr: 'Ē', emacr: 'ē', Imacr: 'Ī', imacr: 'ī', Omacr: 'Ō', omacr: 'ō', Umacr: 'Ū', umacr: 'ū' };
const letter = (n) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
/** DOC's HTML as plain text, a line for each paragraph. */
export function plainText(html) {
  return String(html ?? '').replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '').replace(/\s+/g, ' ').replace(/<li\b[^>]*>/gi, '\n• ').replace(/<br\b[^>]*>|<\/?(p|div|ul|ol|h\d|tr)\b[^>]*>/gi, '\n').replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, d, x, name) => (d ? letter(+d) : x ? letter(parseInt(x, 16)) : NAMED[name] ?? all))
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l && l !== '•').join('\n').slice(0, 5000);
}
/** What DOC sent as [{ id, name, alerts: [{ title, date, text }] }]. */
export function readAlerts(list) {
  if (!Array.isArray(list)) throw new Error('DOC sent something else');
  return list.map((x) => ({
    id: String(x.assetId ?? ''), name: plainText(x.name),
    alerts: (Array.isArray(x.alerts) ? x.alerts : []).map((a) => {
      const title = plainText(a.heading).replace(/\n/g, ' '), date = plainText(a.displayDate), lines = plainText(a.detail).split('\n');
      while (lines.length && (lines[0] === date || lines[0] === title)) lines.shift(); // DOC repeats these in the words
      return { title: title || 'Alert', date, text: lines.join('\n') };
    }),
  })).filter((x) => x.id && x.alerts.length);
}
const M = 111320;
/** The lines in whatever nesting DOC uses, as lists of [lat, lon] about 100 m apart. */
export function readLines(x, out = []) {
  if (!Array.isArray(x) || !x.length) return out;
  const pair = (p) => (Array.isArray(p) ? p : p && typeof p === 'object' ? [p.lat, p.lon] : []);
  if (!Number.isFinite(pair(x[0])[0])) { for (const y of x) readLines(y, out); return out; }
  const points = x.map(pair).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1])).map(([a, b]) => (Math.abs(a) > 90 ? [b, a] : [a, b])); // longitudes here are all past 90
  const kept = [];
  points.forEach((p, i) => {
    const last = kept.at(-1);
    if (!last || i === points.length - 1 || Math.hypot((p[0] - last[0]) * M, (p[1] - last[1]) * M * Math.cos(p[0] * Math.PI / 180)) >= 100) kept.push([+p[0].toFixed(4), +p[1].toFixed(4)]);
  });
  if (kept.length > 1) out.push(kept);
  return out;
}

/** get() gives { data, at }; claim(now, wait) says whether it is this call's turn to ask DOC; put(data, at) keeps the answer. */
export function createDocHandler({ fetch, key, get, claim, put, now = Date.now }) {
  async function ask(path) {
    const r = await fetch(`${BASE}/${path}`, { headers: { 'x-api-key': key(), Accept: 'application/json' }, signal: AbortSignal.timeout(40000) });
    if (!r.ok) throw new Error(`DOC answered ${r.status} for ${path.split('?')[0]}`);
    return r.json();
  }
  /** Where the tracks with alerts go. DOC lists every track at once, so ask only when one is new, or each week. */
  async function shapes(tracks, had) {
    if (had?.at > now() - WEEK && tracks.every((t) => t.id in had.of)) return had;
    try {
      const all = new Map((await ask('v1/tracks?coordinates=wgs84&mode=line')).map((t) => [String(t.assetId), t]));
      return { at: now(), of: Object.fromEntries(tracks.map((t) => [t.id, readLines(all.get(t.id)?.line)])) };
    } catch (e) { console.error(e.message); return had; }
  }
  async function renew(old) {
    const at = now(), [huts, tracks, camps] = await Promise.allSettled(['v2/huts/alerts', 'v1/tracks/alerts', 'v2/campsites/alerts'].map((path) => ask(path).then(readAlerts)));
    for (const x of [huts, tracks, camps]) if (x.status === 'rejected') console.error(x.reason?.message);
    if ([huts, tracks, camps].every((x) => x.status === 'rejected')) return null;
    // One that did not come stays as it was, with the time it is from.
    const or = (x, had) => (x.value ? { at, list: x.value } : had ?? null);
    const data = { huts: or(huts, old?.huts), tracks: or(tracks, old?.tracks), camps: or(camps, old?.camps), shapes: old?.shapes ?? null };
    if (tracks.value) data.shapes = await shapes(tracks.value, old?.shapes) ?? null;
    await put(data, at);
    return data;
  }
  const show = ({ huts, tracks, camps = null, shapes: s }) => answer({ huts, camps, tracks: tracks && { at: tracks.at, list: tracks.list.map((t) => ({ ...t, lines: s?.of[t.id] ?? [] })) } });
  return async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
    if (req.method !== 'GET') return answer({ error: 'method' }, 405);
    try {
      const { data, at } = await get();
      if (data && now() - at < HOUR) return show(data);
      const fresh = key() && await claim(now(), WAIT) ? await renew(data) : null;
      if (fresh ?? data) return show(fresh ?? data); // old alerts are better than none, and they say how old they are
      return answer({ error: key() ? 'doc' : 'no-key' }, 503);
    } catch (e) {
      console.error('doc-alerts failed:', e?.message);
      return answer({ error: 'server' }, 500);
    }
  };
}
