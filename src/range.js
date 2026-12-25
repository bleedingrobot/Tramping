// What each area's file in public/range holds, baked by scripts/: its tracks, the roads to its road ends, its rivers and its peaks.
import { grab } from './early.js';

const got = new Map();

/** { places, edges, roads, access: { lines, ends }, streams, peaks } for one area. Throws if it is not on this device and there is no reception. */
export function loadRange(id) {
  if (!got.has(id)) {
    const job = grab(`${import.meta.env?.BASE_URL ?? '/'}range/${id}.json`).then((r) => { if (!r.ok) throw new Error('The tracks did not load'); return r.json(); });
    got.set(id, job);
    job.catch(() => got.delete(id));
  }
  return got.get(id);
}
