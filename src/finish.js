// Finish an area: the fewest round trips that between them bag every hut still to go.
import { paintingOf } from './look/moods.js';
import { allTrips, worth } from './suggest.js';

/** A colour for each trip, the same on its card and on the map. They come round again after ten. */
export const TINTS = ['#e0457b', '#2f86e0', '#f0a11c', '#17a398', '#9a62dd', '#6fae2e', '#e8602c', '#33b6d8', '#b0793f', '#c94fc0'];

const LOOKS = 20000; // how many part-made answers to try before settling for the best so far

/**
 * The fewest trips that cover every goal some trip reaches, and of those the least walking.
 * trips: [{ huts: [id], hours }]. Returns { trips, proven }, where proven is false if the search was cut short.
 */
export function fewestTrips(goals, trips, looks = LOOKS) {
  const at = new Map(goals.map((id, i) => [id, i])), quickest = new Map();
  for (const t of trips) {
    const has = [...new Set(t.huts.map((id) => at.get(id)).filter((i) => i !== undefined))].sort((a, b) => a - b);
    if (!has.length) continue;
    const key = has.join();
    if (!(quickest.get(key)?.t.hours <= t.hours)) quickest.set(key, { t, has, set: new Set(has) });
  }
  // A trip is no use if another bags the same huts and more in no more time.
  const kept = [];
  for (const c of [...quickest.values()].sort((a, b) => b.has.length - a.has.length || a.t.hours - b.t.hours)) {
    if (!kept.some((k) => k.t.hours <= c.t.hours && c.has.every((i) => k.set.has(i)))) kept.push(c);
  }
  const by = goals.map((_, i) => kept.filter((c) => c.set.has(i)));
  const beside = by.map((list) => new Set(list.flatMap((c) => c.has))); // the huts that share a trip with each one
  const least = by.map((list) => Math.min(...list.map((c) => c.t.hours)));

  /** Works through one group of huts that no trip joins to any other group. */
  function solve(group) {
    const order = [...group].sort((a, b) => beside[a].size - beside[b].size), done = new Map(), picked = [];
    let best = null, left = looks;
    const search = (hours) => {
      if (left-- <= 0 && best) return;
      const open = order.filter((i) => !done.get(i));
      if (!open.length) {
        if (!best || picked.length < best.trips.length || (picked.length === best.trips.length && hours < best.hours)) best = { trips: [...picked], hours };
        return;
      }
      // Huts that share no trip each need one of their own, so this many more are certain.
      let more = 0, walk = 0;
      const met = new Set();
      for (const i of open) if (!met.has(i)) { more++; walk += least[i]; for (const k of beside[i]) met.add(k); }
      if (best && (picked.length + more > best.trips.length || (picked.length + more === best.trips.length && hours + walk >= best.hours - 1e-9))) return;
      const next = open.reduce((a, b) => (by[b].length < by[a].length ? b : a)), gain = (c) => c.has.reduce((n, i) => n + !done.get(i), 0);
      for (const c of [...by[next]].sort((a, b) => gain(b) - gain(a) || a.t.hours - b.t.hours)) {
        for (const i of c.has) done.set(i, (done.get(i) ?? 0) + 1);
        picked.push(c.t);
        search(hours + c.t.hours);
        picked.pop();
        for (const i of c.has) done.set(i, done.get(i) - 1);
      }
    };
    search(0);
    return { trips: best.trips, proven: left > 0 };
  }

  const seen = new Set(), out = { trips: [], proven: true };
  for (let i = 0; i < goals.length; i++) {
    if (seen.has(i) || !by[i].length) continue;
    const group = new Set([i]);
    for (const j of group) for (const k of beside[j]) group.add(k); // a set can grow while it is walked
    for (const j of group) seen.add(j);
    const found = solve(group);
    out.trips.push(...found.trips);
    out.proven &&= found.proven;
  }
  return out;
}

/**
 * huts are the ones a trip can sleep at or pass, and goals the ids to bag. Trips have up to `nights` nights.
 * Returns { trips, proven, adds, out }: the trips best first, the huts each is first to bag, and the goals no trip reaches.
 */
export function finishArea(net, { huts, goals, isBagged, nights, dayHours, pace = 1 }) {
  const all = Array.from({ length: nights + 1 }, (_, n) => allTrips(net, { huts, isBagged, nights: n, dayHours, pace })).flat();
  const { trips, proven } = fewestTrips(goals, all), had = new Set();
  trips.sort((a, b) => worth(b) - worth(a));
  const adds = trips.map((t) => t.huts.filter((id) => !had.has(id) && had.add(id)));
  return { trips, proven, adds, out: goals.filter((id) => !had.has(id)) };
}

/** The nodes some road end leads to by open track, however far. */
export function joined(net) {
  const met = new Set(Object.keys(net.roads).map(Number));
  for (const n of met) for (const step of net.steps.get(n) ?? []) met.add(step.to); // a set can grow while it is walked
  return met;
}

export function createFinish({ esc, plural, hrs, metres, carNote, huts, networks, near, isBagged, isShut, pace, areaName, startName, startOf, tripPlan, planLines, closed }) {
  const set = { nights: 3, dayHours: 7 };
  let made = { key: '' };
  const hutOf = (id) => huts.find((h) => h.id === id), named = (list) => list.map((h) => `<button class="link" data-hut="${h.id}">${esc(h.name)}</button>`).join(' ');

  function plan(region) {
    const net = networks[region];
    if (!net) return null;
    const todo = huts.filter((h) => h.region === region && !isBagged(h.id)), open = todo.filter((h) => !isShut(h)), p = pace() ?? 1;
    const key = [region, set.nights, set.dayHours, p.toFixed(3), todo.map((h) => h.id), todo.filter(isShut).map((h) => h.id)].join('|');
    if (made.key !== key) {
      const on = joined(net), linked = open.filter((h) => on.has(net.places[h.id]));
      const found = finishArea(net, { huts: near(region).filter((h) => !isShut(h)), goals: linked.map((h) => h.id), isBagged, ...set, pace: p });
      made = { key, region, ...found, todo, shut: todo.filter(isShut), apart: open.filter((h) => !linked.includes(h)), far: found.out.map(hutOf) };
    }
    return made;
  }
  /** Every trip for the map, each in its own colour. */
  const lines = (region) => (plan(region)?.trips ?? []).flatMap((t, i) => planLines(tripPlan(t, region)).map((l) => ({ ...l, tint: TINTS[i % TINTS.length] })));

  function card(t, i, region) {
    const adds = made.adds[i].map(hutOf), nights = t.days.length - 1, end = startOf(t, region), rough = t.routeKm - t.unofficialKm;
    return `<li><button class="stage" data-finishtrip="${i}" style="--tint:${TINTS[i % TINTS.length]}"><i>${i + 1}</i><span><strong>${adds.map((h) => esc(h.name.replace(/ (Hut|Bivvy)$/, ''))).join(', ')}</strong>
      <small>${nights ? plural(nights, 'night') : 'Day trip'} from ${esc(startName(t, region))}. ${t.km.toFixed(0)} km, ${metres(t.up)} up, about ${hrs(Math.round(t.hours * 4) / 4)}.${rough > 0.5 ? ` ${rough.toFixed(0)} km is on routes, often unmarked.` : ''}${t.unofficialKm > 0.1 ? ` ${t.unofficialKm.toFixed(1)} km is unofficial and not on the Topo50 map.` : ''}${carNote(end) ? ` <b>${carNote(end)}.</b>` : ''}</small></span>
      <span class="set">${adds.filter((h) => h.art !== false).slice(0, 4).map((h) => `<img src="${paintingOf(h, { night: false, snowLine: null })}" alt="" loading="lazy">`).join('')}</span></button></li>`;
  }
  function view(region) {
    const back = '<button class="back" data-back>All plans</button>', m = plan(region), title = `<h2>Finish ${esc(areaName(region))}</h2>`;
    if (!m) return `${back}${title}<p>The tracks are still loading.</p>`;
    if (!m.todo.length) return `${back}${title}<p><strong>You have bagged every hut here.</strong> Pick another area from the name at the top.</p>`;
    const seg = (key, list) => `<div class="seg">${list.map(([v, t]) => `<button data-finishset="${key},${v}" aria-pressed="${set[key] === v}">${t}</button>`).join('')}</div>`;
    const days = m.trips.reduce((n, t) => n + t.days.length, 0), got = m.adds.flat().filter((id) => hutOf(id).region === region).length;
    return `${back}${title}
      <div class="figs"><div><b>${m.trips.length}</b><span>trip${m.trips.length === 1 ? '' : 's'}</span></div><div><b>${days}</b><span>day${days === 1 ? '' : 's'}</span></div><div><b>${got} of ${m.todo.length}</b><span>huts to go</span></div></div>
      <h3>Longest trip</h3>${seg('nights', [[0, 'Day trip'], [1, '1 night'], [2, '2'], [3, '3']])}
      <h3>Longest day</h3>${seg('dayHours', [[5, '5 h'], [7, '7 h'], [9, '9 h']])}
      ${m.trips.length ? `<p><small>${m.proven ? 'The fewest round trips that reach these huts' : 'The fewest round trips we could find for these huts'}, with the best value first. Each colour is on the map. Tap one to see its days.</small></p><ul class="stages">${m.trips.map((t, i) => card(t, i, region)).join('')}</ul>` : '<p>No round trip this short reaches a new hut. Try more nights or longer days.</p>'}
      ${m.far.length ? `<h3>Too far for these settings</h3><p>${named(m.far)}</p><p><small>${set.nights < 3 || set.dayHours < 9 ? 'Try more nights or a longer day.' : 'These need a longer trip than this page plans, or one that ends at another road.'}</small></p>` : ''}
      ${m.apart.length ? `<h3>No mapped track</h3><p>${named(m.apart)}</p><p><small>No open track on our map joins these to a road end, so you would plan them yourself.</small></p>` : ''}
      ${m.shut.length ? `<h3>Closed or gone</h3><p>${named(m.shut)}</p><p><small>On DOC's list of closed huts of ${closed}, or closed or gone by a DOC alert since. Tap one to read more.</small></p>` : ''}
      <p><small>The trips do not know about closed bridges, high rivers, weather or private land, so check before you go.</small></p>`;
  }
  return { view, lines, plan, choose(key, v) { set[key] = v; }, trip: (i) => made.trips[i] };
}
