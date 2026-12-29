// What each area's file in public/range holds, baked by scripts/: its tracks, the roads to its road ends, its rivers and its peaks.
import { grab } from './early.js';

const got = new Map();

/**
 * The address of an area's file, with the fingerprint of the one this page was built with, which vite.config.js writes into index.html.
 * Just after an update the service worker is still the one from before, and would hand over the tracks from before too.
 */
const address = (id) => `${import.meta.env?.BASE_URL ?? '/'}range/${id}.json${globalThis.trackFiles?.[id] ?? ''}`;

/** { places, edges, roads, access: { lines, ends, names }, streams, creeks, peaks } for one area. Throws if it is not on this device and there is no reception. */
export function loadRange(id) {
  if (!got.has(id)) {
    const job = grab(address(id)).then((r) => { if (!r.ok) throw new Error('The tracks did not load'); return r.json(); });
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}
