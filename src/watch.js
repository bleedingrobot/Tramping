// Sends a plan to the Hut Tracker app on a Garmin watch, through the watch function in supabase/functions. The app itself is in watch/.
const WHY = {
  'bad-code': 'That code didn\'t match. Codes last 15 minutes, so check the one on the watch now.',
  'too-long': 'That is too long for a watch. Send it a day at a time.',
  offline: 'This needs a connection. Try again when you are online.',
  'signed-out': 'Sign in again from Settings.',
  'not-linked': 'The watch is no longer linked. Link it again.',
};
const to64 = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };

/** make(which) gives { id, name, km, fit } for the plan on the page. choices() gives [{ which, label }]. call sends to the function. */
export function createWatch({ esc, plural, account, call, make, choices, toast }) {
  let linked = null, routes = [], busy = '', trouble = '', owner = '';
  const redraw = () => { const box = document.getElementById('watchapp'); if (box) box.innerHTML = inner(); };
  const take = (got) => { linked = got.linked; routes = got.routes; };

  function inner() {
    if (account.email !== owner) { owner = account.email; linked = null; routes = []; trouble = ''; }
    if (!account.email) return '<p>With the Hut Tracker watch app, a plan can go straight to a recent Garmin watch. Sign in from Settings to use it.</p>';
    const note = trouble ? `<div class="msg" role="alert"><p>${esc(trouble)}</p></div>` : '';
    if (busy) return `<p role="status">${esc(busy)}</p>`;
    if (linked === null) return note || '<p role="status">Checking for your watch…</p>';
    if (!linked) return `${note}<p>With the Hut Tracker app on a recent Garmin watch, plans go to it with no file to move. The app is a private test for now.</p>
      <ol><li>Open Hut Tracker on the watch, with your phone nearby. It shows a code.</li><li>Type the code here.</li></ol>
      <form id="watchcode"><label for="wcode">Code on the watch</label><input id="wcode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="8" required><button class="go">Link the watch</button></form>`;
    const has = new Set(routes.map((r) => r.id));
    return `${note}${choices().map(({ which, id, label }, i) => `<button class="${i ? 'alt' : 'go'}" data-towatch="${which}">${has.has(id) ? 'Send again' : 'Send'}: ${esc(label)}</button>`).join('')}
      <p>Then open Hut Tracker on the watch, with your phone nearby, and pick the route. The watch keeps it for when there is no reception.</p>
      ${routes.length ? `<details><summary>${plural(routes.length, 'route')} ready for the watch</summary><ul>${routes.map((r) => `<li>${esc(r.name)}, ${r.km.toFixed(1)} km <button class="link" data-unsend="${esc(r.id)}">Remove</button></li>`).join('')}</ul></details>` : ''}
      <button class="link" data-watchoff>Unlink the watch</button>`;
  }
  async function working(text, job) {
    if (busy) return;
    const who = account.email;
    busy = text; trouble = ''; redraw();
    try { const got = await job(); if (account.email === who) take(got); } catch (e) {
      if (e.message === 'not-linked') linked = false;
      trouble = WHY[e.message] ?? 'That didn\'t work. Try again in a few minutes.';
    }
    busy = ''; redraw();
    return !trouble;
  }
  const ask = async (body) => (await call(body)).json();

  return {
    view: () => `<div id="watchapp">${inner()}</div>`,
    /** Asks once whether this account has a watch. */
    async shown() {
      if (!account.email || linked !== null || busy || trouble) return;
      const who = account.email;
      try { const got = await ask({ do: 'status' }); if (account.email === who) take(got); } catch (e) { trouble = WHY[e.message] ?? 'The watch link could not be checked. Try again later.'; }
      redraw();
    },
    /** Forgets a failed check, so that opening the page again asks again. */
    opened() { trouble = ''; },
    link: (code) => working('Linking…', () => ask({ do: 'link', code })),
    async click(d) {
      if (d.unsend) return working('Removing…', () => ask({ do: 'drop', id: d.unsend }));
      if ('watchoff' in d) return confirm('Unlink the watch? Routes already on it stay there.') && working('Unlinking…', () => ask({ do: 'unlink' }));
      const sent = await working('Sending…', async () => {
        const { fit, ...rest } = await make(d.towatch);
        return ask({ do: 'send', ...rest, fit: to64(fit) });
      });
      if (sent) toast('Sent', 'Open Hut Tracker on the watch to get it.');
    },
  };
}
