// Picking a plan's stops on the map: while it is on, a tap on a hut, campsite, road end or track puts it in the plan, in the order tapped.
import { trackAt, onward, turned as turnRound, sameTrack, tellTrack } from './network.js';
const $ = (id) => document.getElementById(id);
const isPhone = () => innerWidth <= 760;

const legsIn = (plan) => plan.days.flatMap((d) => d.legs);
/** Whether a plan has no stops yet. */
export const isBlank = (plan) => !legsIn(plan).some((l) => l.from || l.to);
/** The last stop of a plan so far, or ''. */
const lastStop = (plan) => legsIn(plan).flatMap((l) => [l.from, l.to]).filter(Boolean).at(-1) ?? '';

/** The first leg with no stop at its end yet, as { l, next }, or null. */
function openLeg(plan) {
  let before = '';
  for (const { legs } of plan.days) for (const [j, l] of legs.entries()) {
    if (l.to) { before = l.to; continue; }
    l.from ||= before;
    return { l, next: legs[j + 1] };
  }
  return null;
}
/** The leg that a track tapped now belongs to: one still going, or a new one from the last stop. */
export function legForTrack(plan) {
  const open = openLeg(plan);
  if (open) return open.l;
  const leg = { from: lastStop(plan), to: '', hours: '' };
  plan.days.at(-1).legs.push(leg);
  return leg;
}

/**
 * Puts a place in a plan: a road end as the start if there is none, and anything else as the first stop left empty, or after the last one.
 * Gives the legs it changed, which is none when the place is already the stop before.
 */
export function addStop(plan, name, isRoadEnd = false, isCamp = false) {
  const first = plan.days[0].legs[0];
  if (!first?.from && (isRoadEnd || (isCamp && isBlank(plan)))) {
    if (first) first.from = name; else plan.days[0].legs.push({ from: name, to: '', hours: '' });
    return [plan.days[0].legs[0]];
  }
  const open = openLeg(plan);
  if (open) {
    const { l, next } = open;
    if (l.from === name && !l.via?.length) return []; // a round trip along chosen tracks can end where it began
    l.to = name;
    if (next) next.from = name; // stops run on from each other
    return next ? [l, next] : [l];
  }
  const from = lastStop(plan);
  if (from === name) return [];
  const leg = { from, to: name, hours: '' };
  plan.days.at(-1).legs.push(leg);
  return [leg];
}
/** Starts another day from the last stop. False if the last day has nowhere to stop for the night yet. */
export function addDay(plan) {
  if (!plan.days.at(-1).legs.at(-1)?.to) return false;
  plan.days.push({ legs: [{ from: lastStop(plan), to: '', hours: '' }] });
  return true;
}

/**
 * plan() is the plan whose page is open, or undefined. hoursOf(leg, region) gives the hours for a leg, or ''. need(region) loads its tracks,
 * and net(region) gives them once they are here. placeId(name, region) finds a stop.
 * noTrack(leg, region) says whether its tracks are here and none joins the leg's stops.
 * near(region) are the places a plan there can use. changed() is called after each change, and turned() when this goes on or off.
 */
export function createPicker({ esc, hrs, plan, hoursOf, noTrack = () => false, need, net, placeId, pace, metres, near, areaName, changed, turned, setHeight }) {
  const box = $('picker');
  let job = null; // { id, past, say, tall }
  const mine = () => { const p = plan(); return job && p?.id === job.id ? p : null; }; // syncing can put a new copy of the plan in its place

  function start(p) {
    if (job) return;
    job = { id: p.id, past: [], say: '', tall: document.documentElement.style.getPropertyValue('--ph') };
    document.body.classList.add('picking');
    draw();
    turned(true);
    box.querySelector('.go').focus({ preventScroll: true });
  }
  function stop() {
    if (!job) return;
    const { tall } = job;
    job = null;
    document.body.classList.remove('picking');
    box.innerHTML = '';
    if (isPhone()) setHeight(tall);
    turned(false);
  }
  function draw() {
    const p = mine();
    if (!p) return stop();
    const n = p.days.length, day = p.days.at(-1).legs, names = (l) => (l.via ?? []).map((v) => net(p.region) && tellTrack(net(p.region), v)?.name).filter((x, i, all) => x && x !== all[i - 1]), way = [day[0]?.from, ...day.flatMap((l) => [...names(l).map((x) => ({ x })), l.to])].filter(Boolean), hours = day.reduce((s, l) => s + (+l.hours || 0), 0);
    const going = openLeg(p)?.l, last = going?.via?.length && net(p.region) ? tellTrack(net(p.region), going.via.at(-1)) : null;
    const hint = last ? 'Tap the next track, or the hut or road end you stop at.' : !p.days[0].legs[0]?.from ? 'Tap the road end you start from, or a hut.' : !way.length || (way.length === 1 && n === 1) ? 'Now tap the first hut, or a track to go along.' : 'Tap the next hut, track or road end.';
    box.innerHTML = `<div class="far"><b>Day ${n}${hours ? `<small>${hrs(hours)}</small>` : ''}</b>${way.length ? `<ol>${way.map((w) => (w.x ? `<li class="by">${esc(w.x)}</li>` : `<li>${esc(w)}</li>`)).join('')}</ol>` : ''}</div>${last ? `<div class="turn"><span><b>${esc(last.name)}</b> ${last.heading}. ${last.km.toFixed(1)} km, ${metres(last.up)} up, ${metres(last.down)} down, about ${hrs(Math.max(1 / 12, last.hours * pace()))}</span><button class="alt" data-pickturn>Turn round</button></div>` : ''}
      <p role="status"${last && !job.say ? ' class="only"' : ''}>${esc(job.say || hint)}</p>
      <button class="alt" data-pickundo${job.past.length ? '' : ' disabled'}>Undo</button><button class="alt" data-pickday${day.at(-1)?.to ? '' : ' disabled'}>Next day</button><button class="go" data-pickdone>Done</button>`;
    box.querySelector('.far').scrollTop = 1e6;
    if (isPhone()) setHeight(`${Math.round(innerHeight - box.getBoundingClientRect().top)}px`); // the panel is hidden, but the maps and their buttons keep clear of its height
  }
  const keepPast = (p) => job.past.push(JSON.stringify([p.region, p.days]));
  function fill(p, legs) { for (const l of legs) if (l.from && l.to && !l.hours) l.hours = hoursOf(l, p.region) || ''; }
  /** A tap on a place. True if it was for the plan, even when it could not go in. */
  function tap(place, isRoadEnd = false, isCamp = false) {
    const p = plan();
    if (!p) return false;
    if (!job) start(p);
    const region = isBlank(p) ? place.region || p.region : p.region;
    if (!near(region).some((x) => x.id === place.id)) { job.say = `${place.name} is too far away for this plan, which is in ${areaName(p.region)}.`; draw(); return true; }
    keepPast(p);
    p.region = region;
    const legs = addStop(p, place.name, isRoadEnd, isCamp);
    if (!legs.length) { job.past.pop(); job.say = `${place.name} is already your last stop.`; draw(); return true; }
    job.say = '';
    for (const l of legs) if (l.via?.length) l.hours = '';
    const check = () => { const l = legs.find((x) => x.from && x.to && legsIn(p).includes(x) && noTrack(x, region)); if (l) job.say = `No known track from ${l.from} to ${l.to}. The dotted line only joins them, so don't follow it.`; };
    fill(p, legs); check();
    changed(); draw();
    if (legs.some((l) => l.from && l.to && !l.hours)) need(region).then(() => { if (mine() !== p) return; fill(p, legs.filter((l) => legsIn(p).includes(l))); check(); changed(); draw(); }, () => {}); // its tracks were still loading
    return true;
  }
  /** The track of the open plan's area at a place, if there is one. */
  function over(at) { const p = plan(), lines = p && net(p.region); return lines && trackAt(lines, at); }
  /** A tap on the ground. True if there was a track there and it was for the plan. The same track again turns it round. */
  function track(at) {
    const p = plan(), lines = p && net(p.region), hit = over(at);
    if (!hit) return false;
    if (!job) start(p);
    const tell = (say) => { job.say = say; draw(); return true; };
    if (hit.closed) return tell(`${hit.closed.name || 'That track'} is closed or no longer kept up, so plans do not use it.`);
    if (!p.days[0].legs[0]?.from) return tell('Tap where you start first, then the tracks.');
    keepPast(p);
    const leg = legForTrack(p), via = leg.via ?? [], again = via.length && sameTrack(lines, via.at(-1), hit.step);
    const v = again ? turnRound(via.at(-1)) : onward(lines, placeId(leg.from, p.region), via, hit.step);
    if (!v) { [p.region, p.days] = JSON.parse(job.past.pop()); return tell(`No track on the map leads there from ${leg.from}.`); }
    leg.via = [...(again ? via.slice(0, -1) : via), v];
    job.say = '';
    changed(); draw();
    return true;
  }
  box.addEventListener('click', (e) => {
    const d = e.target.closest('button')?.dataset, p = mine();
    if (!d) return;
    if ('pickdone' in d || !p) return stop();
    job.say = '';
    if ('pickundo' in d) { const was = job.past.pop(); if (was) [p.region, p.days] = JSON.parse(was); } else if ('pickturn' in d) { keepPast(p); const l = openLeg(p).l; l.via = [...l.via.slice(0, -1), turnRound(l.via.at(-1))]; } else { keepPast(p); if (!addDay(p)) job.past.pop(); }
    changed(); draw();
    const same = box.querySelector('pickturn' in d ? '[data-pickturn]' : 'pickundo' in d ? '[data-pickundo]' : '[data-pickday]');
    (same.disabled ? box.querySelector('.go') : same).focus({ preventScroll: true });
  });
  return { start, stop, tap, track, over, isOn: () => !!job, /** Call when the page has changed: leaves if the plan is no longer open. */ check() { if (job && !mine()) stop(); } };
}
