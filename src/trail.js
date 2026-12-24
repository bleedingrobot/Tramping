// The browser's own Back button, which on Android is the phone's too. Each page, the topo map and anything that covers
// the screen gets a step in the browser's history, so Back closes or leaves one at a time instead of leaving the site.

/** Whether two things to have open are the same page. */
const sameOpen = (a, b) => {
  if (!a || !b) return !a && !b;
  const [k] = Object.keys(a);
  return k === Object.keys(b)[0] && a[k] === b[k];
};
export const sameView = (a, b) => a.tab === b.tab && a.topo === b.topo && a.over === b.over && sameOpen(a.open, b.open);

/**
 * now() tells what is showing: { open, tab, region, topo, over }, where over names whatever covers the page, or is ''.
 * show(view) goes back to one, closing whatever covers it. past is the browser's history and win its window.
 */
export function createTrail({ now, show, past = history, win = window }) {
  const run = Math.random().toString(36).slice(2), views = [];
  let at = 0, waiting = false, late = false, showing = false;
  const mark = () => ({ trail: run, at });

  /** Call after anything that may have changed what is showing. */
  function note() {
    if (!views.length || showing) return;
    if (waiting) { late = true; return; }
    const view = now(), here = views[at];
    if (sameView(here, view)) { here.open = view.open; here.region = view.region; return; }
    const moved = here.open?.areas && here.region !== view.region; // an area was chosen on the country's page, which is a step on and not the way out
    if (at && !moved && sameView(views[at - 1], view)) { // closed with a button of ours, so this step is spent
      at--; waiting = true;
      past.back();
    } else if (here.over) { // whatever covered the page gave way to this, and can't be gone back to
      views[at] = view;
    } else {
      views.length = ++at;
      views[at] = view;
      past.pushState(mark(), '');
    }
  }
  win.addEventListener('popstate', (e) => {
    if (!views.length) return;
    if (waiting) { waiting = false; if (late) { late = false; note(); } return; }
    const s = e.state;
    if (!s) { // a new address on this page, such as #weather
      views.length = ++at;
      views[at] = now();
      return past.replaceState(mark(), '');
    }
    const known = s.trail === run && views[s.at];
    at = known ? s.at : 0;
    if (!known) { views.length = 0; views[0] = { open: null, tab: 'huts', topo: false, over: '' }; past.replaceState(mark(), ''); } // from before the page was loaded again
    showing = true;
    try { show(views[at]); } finally { showing = false; }
    views[at] = { ...now(), top: views[at].top };
  });
  return {
    note,
    start() { views[0] = now(); past.replaceState(mark(), ''); },
    /** Remembers how far down the page is. */
    scrolled(top) { if (views[at] && !waiting) views[at].top = top; },
  };
}
