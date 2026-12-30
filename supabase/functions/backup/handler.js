// Copies new photos to the backup bucket each night, and puts back any that went missing while still in someone's record.
// First it moves over anything still in Supabase's own storage, where photos were kept until the end of December 2026.
// Only the database calls it, with a key made for this. Kept apart from index.ts so the tests can run it.
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const LONG = 100e3, AT_ONCE = 8; // a function is stopped after 150 seconds; the rest waits for the next night
const FULL = 9.5e9; // 10 GB is free. Backups stop short of it, so that new photos still fit

/**
 * known(key) gives { live, takeout, old, oldKept }, or null for a wrong key: the files the record needs, those from Takeout, and
 * { name, size } of what Supabase still holds. list(bucket) gives a Map of name to size. bring(name, bucket) moves a copy of one
 * file over from Supabase, copy(name, from, to) copies one inside R2, and done(key, result) notes how it went.
 */
export function createBackupHandler({ known, list, bring, copy, done, now = Date.now }) {
  return async (req) => {
    if (req.method !== 'POST') return answer({ error: 'method' }, 405);
    try {
      const key = req.headers.get('x-backup-key') ?? '', what = key && await known(key);
      if (!what) return answer({ error: 'key' }, 401);
      const result = { moved: 0, copied: 0, back: 0, failed: 0, left: 0 }, ends = now() + LONG;
      const [mine, kept] = await Promise.all([list('photos'), list('backups')]), live = new Set(what.live), takeout = new Set(what.takeout);
      let used = 0;
      for (const size of [...mine.values(), ...kept.values()]) used += size;
      const work = (jobs) => Promise.all(Array.from({ length: AT_ONCE }, async () => {
        for (let job; (job = jobs.shift());) {
          if (now() > ends || (job.spare && used + job.size > FULL)) { result.left++; continue; }
          used += job.size;
          try { await job.run(); job.into.set(job.name, job.size); result[job.count]++; } catch (e) { used -= job.size; result.failed++; console.error('Could not copy a photo:', e?.message); }
        }
      }));
      await work([
        ...what.old.filter((f) => live.has(f.name) && !mine.has(f.name)).map((f) => ({ ...f, count: 'moved', into: mine, run: () => bring(f.name, 'photos') })),
        ...what.oldKept.filter((f) => !kept.has(f.name)).map((f) => ({ ...f, count: 'moved', into: kept, spare: true, run: () => bring(f.name, 'backups') })),
      ]);
      await work([
        ...[...kept].filter(([name]) => live.has(name) && !mine.has(name)).map(([name, size]) => ({ name, size, count: 'back', into: mine, run: () => copy(name, 'backups', 'photos') })),
        ...[...mine].filter(([name]) => !takeout.has(name) && !kept.has(name)).map(([name, size]) => ({ name, size, count: 'copied', into: kept, spare: true, run: () => copy(name, 'photos', 'backups') })),
      ]);
      await done(key, result);
      return answer(result);
    } catch (e) {
      console.error('backup failed:', e?.message);
      return answer({ error: 'server' }, 500);
    }
  };
}
