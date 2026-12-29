// The welcome tour: a few cards that each light up one real part of the site. It opens by itself once, for someone with an empty record.

/** `at` lists what to light up, the first one found on screen, and `all` lights up every match together. `go` is the page and tab to open for it. */
export const STEPS = [
  { key: 'welcome', title: 'Welcome to Hut tracker', text: 'Tick off the huts you have been to, plan your next tramp and take the maps with you, all over New Zealand.' },
  { key: 'areas', go: [null, 'huts'], at: ['#title button'], title: 'Go where you tramp', text: 'Tap the area\'s name for a map of all New Zealand, with every hut on it. Pick any area and the site moves there.' },
  { key: 'huts', go: [null, 'huts'], at: ['#hutlist > li'], title: 'Tick off your huts', text: 'Been there? Tap the little house and it turns orange. Tap the hut\'s name for its page, with the tracks in, weather, photos and history.' },
  { key: 'plan', go: [null, 'plan'], at: ['[data-newplan]'], title: 'Plan a tramp', text: 'Tap a road end on the map, then the huts you want to reach. The site works out the hours and the climb, and checks the weather once you add a date.' },
  { key: 'maps', go: [{ areas: true }, 'huts'], at: ['.areas .here .keep', '.areas .keep'], title: 'Save maps for no reception', text: 'The same list has a button beside each area that keeps its maps on this device. Areas with a tick save by themselves while the site is open, so give them time on Wi-Fi before you go.' },
  { key: 'more', go: [null, 'huts'], at: ['#tools > button'], all: true, title: 'The rest is up here', text: 'Layers changes what the map shows, and SOS is a guide for when things go wrong. The three dots lead to Settings, where you can sign in to keep your huts on all your devices, or take this tour again.' },
];

/** Whether to open the tour without being asked: only for someone new, and never over a page they came for. */
export const isNew = (record, { seen, address, open }) => !seen && !address && !open && !Object.keys(record.visits).length && !record.plans.length && !record.tramps.length;

const GAP = 14, EDGE = 12; // pixels between the card and what is lit, and between the card and the screen's edge
/** Where the card goes, beside the lit part on a wide screen and over or under it on a phone, without leaving the screen. */
export function cardSpot(lit, card, screen, narrow) {
  const within = (n, size, room) => Math.max(EDGE, Math.min(n, room - size - EDGE));
  if (narrow) {
    const over = lit.top - GAP - card.height, under = lit.bottom + GAP;
    return { left: within((screen.width - card.width) / 2, card.width, screen.width), top: within(over >= EDGE ? over : under, card.height, screen.height) };
  }
  const right = lit.right + GAP, left = right + card.width + EDGE <= screen.width ? right : lit.left - GAP - card.width;
  return { left: within(left, card.width, screen.width), top: within((lit.top + lit.bottom - card.height) / 2, card.height, screen.height) };
}

/** box is the dialog and panel what is redrawn under it. go(open, tab) opens a page, and ended() is called however the tour closes. */
export function createTour({ box, panel, go, ended, narrow }) {
  let at = -1, still = 0;
  const hole = box.querySelector('.lit'), card = box.querySelector('.card');
  const found = () => (STEPS[at].at ?? []).map((s) => [...document.querySelectorAll(s)].filter((el) => el.getClientRects().length)).find((list) => list.length);
  const px = (el, spot) => { for (const [k, v] of Object.entries(spot)) el.style[k] = `${Math.round(v)}px`; };
  function place() {
    if (at < 1) return;
    const list = found(), el = list?.[0];
    if (!el) return;
    const body = el.closest('#body'), seen = body?.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (body && (r.top < seen.top || r.bottom > seen.bottom)) el.scrollIntoView({ block: 'center' });
    const all = (STEPS[at].all ? list : [el]).map((x) => x.getBoundingClientRect()), pad = 5;
    const lit = { left: Math.min(...all.map((b) => b.left)) - pad, top: Math.min(...all.map((b) => b.top)) - pad, right: Math.max(...all.map((b) => b.right)) + pad, bottom: Math.max(...all.map((b) => b.bottom)) + pad };
    px(hole, { left: lit.left, top: lit.top, width: lit.right - lit.left, height: lit.bottom - lit.top });
    px(card, cardSpot(lit, card.getBoundingClientRect(), { width: innerWidth, height: innerHeight }, narrow()));
  }
  /** The panel slides and redraws after a step, so the light keeps up with it for a moment. */
  function follow() {
    const until = performance.now() + 700, running = still > performance.now();
    still = until;
    if (running) return;
    const tick = () => { if (at < 0) return; place(); if (performance.now() < still) requestAnimationFrame(tick); };
    tick();
  }
  const watch = new MutationObserver(follow);
  function step(n) {
    at = n;
    const s = STEPS[at], last = at === STEPS.length - 1;
    box.classList.toggle('first', !at);
    document.body.dataset.touring = s.key;
    card.innerHTML = `${at ? `<small>${at} of ${STEPS.length - 1}</small>` : ''}<h2 id="tour-t" tabindex="-1">${s.title}</h2><p id="tour-d">${s.text}</p>
      <div class="acts">${at ? '<button class="alt" data-tour="-1">Back</button>' : '<button class="alt" data-tour="skip">Skip</button>'}<button class="go" data-tour="${last ? 'skip' : '1'}">${last ? 'Start exploring' : at ? 'Next' : 'Show me round'}</button></div>
      ${at && !last ? '<button class="link" data-tour="skip">Skip the tour</button>' : ''}`;
    if (s.go) go(...s.go);
    if (at) follow(); else card.removeAttribute('style');
    card.querySelector('h2').focus({ preventScroll: true });
  }
  function shut() {
    if (at < 0) return;
    at = -1;
    watch.disconnect();
    delete document.body.dataset.touring;
    if (box.open) box.close();
    ended();
  }
  box.addEventListener('click', (e) => {
    const to = e.target.closest('button')?.dataset.tour;
    if (to === 'skip') shut(); else if (to) step(at + Number(to));
  });
  box.addEventListener('keydown', (e) => {
    const by = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (by && STEPS[at + by]) step(at + by);
  });
  box.addEventListener('close', shut); // Escape, or the phone's Back button
  addEventListener('resize', () => { if (at > 0) follow(); });
  return {
    isOn: () => at >= 0,
    shut,
    start() {
      if (at >= 0) return;
      box.showModal();
      watch.observe(panel, { childList: true, subtree: true });
      step(0);
    },
  };
}
