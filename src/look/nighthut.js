// The night sky on a hut's page and beside each night of a plan. The rest of it loads when first wanted.
const load = () => import('./night.js');
const zone = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Pacific/Auckland' });
const tonight = () => zone(Date.now() - 12 * 3600000); // before noon it is still last night

export function createNightSky({ box, look, huts, isBagged, visits, findPlace, addDays, download, trouble, onHut }) {
  let made = null, got = null, opening = false; // the full view, and the newest picture for a hut's page
  return {
    get on() { return opening || !!made?.on; },
    section(h) {
      if (!look.stars) return '';
      const date = visits()[h.id]?.date;
      return `<section id="nightsky"><h3>The sky tonight</h3><button class="view" data-night="${h.id}" aria-label="Open the night sky from here"><span>Drawing the sky…</span></button><small></small>${date ? `<button class="alt" data-night="${h.id},${date}">The sky on the night you bagged it</button>` : ''}</section>`;
    },
    /** Draws the picture on a hut's page, once the page itself is up. */
    async fill(h) {
      const at = document.querySelector('#nightsky .view');
      if (!at) return;
      const key = `${h.id} ${tonight()}`;
      if (got?.key !== key) {
        const mine = { key, job: new Promise((ok) => setTimeout(ok, 250)).then(() => (got === mine ? load() : null)).then((m) => m?.nightPicture(h, tonight(), 380, 250)) };
        got = mine;
      }
      const mine = got;
      try {
        const pic = await mine.job;
        if (!pic || got !== mine || !at.isConnected) return;
        const label = document.createElement('span');
        label.textContent = `${pic.when}, looking ${pic.way}`;
        at.replaceChildren(pic.canvas, label);
        at.nextElementSibling.textContent = `${pic.words} Tap the picture to look round, or to choose another night.`;
      } catch { if (got === mine) got = null; if (at.isConnected) at.closest('section').remove(); }
    },
    /** A button for the night at the end of a plan's day, when it ends at a hut and is not the last. */
    planLink(p, i, near) {
      const hut = look.stars && p.start && i < p.days.length - 1 ? findPlace(p.days[i].legs.at(-1)?.to ?? '', near) : null;
      return hut ? `<button class="link" data-night="${hut.id},${addDays(p.start, i)}">Night sky at ${hut.name}</button>` : '';
    },
    async open(h, day) {
      if (this.on) return;
      opening = true;
      try { made ??= (await load()).createNight({ box, huts, isBagged, download, trouble, onHut }); made.open(h, day || undefined); } catch { trouble('The night sky did not load', 'Check the connection and try again.'); }
      opening = false;
    },
  };
}
