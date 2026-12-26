// Copies new photos to the backup bucket each night, and puts back any that went missing while still in someone's record.
// Only the database calls it, with a key made for this. Kept apart from index.ts so the tests can run it.
const answer = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
const LONG = 100e3, AT_ONCE = 8; // a function is stopped after 150 seconds; the rest waits for the next night

/** todo(key) gives { room, copy, back }, or null for a wrong key; copy(name, from, to) copies one file; done(key, result) notes how it went. */
export function createBackupHandler({ todo, copy, done, now = Date.now }) {
  return async (req) => {
    if (req.method !== 'POST') return answer({ error: 'method' }, 405);
    try {
      const key = req.headers.get('x-backup-key') ?? '', work = key && await todo(key);
      if (!work) return answer({ error: 'key' }, 401);
      const result = { copied: 0, back: 0, failed: 0, left: 0 }, ends = now() + LONG;
      let room = work.room;
      const jobs = [...work.back.map((f) => ({ ...f, count: 'back', from: 'photo-backups', to: 'photos' })), ...work.copy.map((f) => ({ ...f, count: 'copied', from: 'photos', to: 'photo-backups' }))];
      await Promise.all(Array.from({ length: AT_ONCE }, async () => {
        for (let job; (job = jobs.shift());) {
          if (now() > ends || room < job.size) { result.left++; continue; }
          room -= job.size;
          try { await copy(job.name, job.from, job.to); result[job.count]++; } catch (e) { result.failed++; console.error('Could not copy a photo:', e?.message); }
        }
      }));
      await done(key, result);
      return answer(result);
    } catch (e) {
      console.error('backup failed:', e?.message);
      return answer({ error: 'server' }, 500);
    }
  };
}
