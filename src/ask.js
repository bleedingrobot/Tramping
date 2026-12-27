// Fetches a list that a page shows once it is here, without asking over and over when there is no reception.
const REST = 30000; // milliseconds to leave it after a failure, unless the connection comes back first

/** ask(then) fetches the list if it is time to, and calls then() once it has arrived or failed. `failed` says whether the last try did. */
export function createAsk(url, arrived) {
  let job = null, rest = 0;
  const it = {
    failed: false,
    ask(then) {
      if (Date.now() < rest) return; // then() usually draws the page again, which asks again
      job ??= fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.json(); })
        .then((d) => { arrived(d); it.failed = false; }, () => { job = null; it.failed = true; rest = Date.now() + REST; });
      job.then(then);
    },
  };
  globalThis.addEventListener?.('online', () => { rest = 0; });
  return it;
}
