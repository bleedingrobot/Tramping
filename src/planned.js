// All the tramps still to come, shown on the maps at once: which plans they are, the colour of each, and which one a tap means.

/** A colour for each plan, told apart from the hot pink of the open plan, the orange of walked tracks and the blue-green of guided routes. They come round again after six. */
export const COLOURS = ['#2f86e0', '#ffd21f', '#9a62dd', '#6fae2e', '#b0793f', '#23356e'];
const FINGER = 14, TIE = 8; // pixels, as in src/tap.js

const lastDay = (p) => { const d = new Date(`${p.start}T12:00Z`); d.setUTCDate(d.getUTCDate() + Math.max(0, p.days.length - 1)); return d.toISOString().slice(0, 10); };
/** The plans not marked completed. One that is has the day it was marked as `done`, and is listed with the tramps. */
export const notDone = (plans) => plans.filter((p) => !p.done);
/** Whether a plan's last day is still ahead. */
export const unfinished = (p, today) => !!p.start && lastDay(p) > today;
/** 0 for a plan under way or still to come, 1 for one with no date yet, 2 for one that is over or marked completed. */
export const planRank = (p, today) => (p.done ? 2 : !p.start ? 1 : lastDay(p) >= today ? 0 : 2);
/** Plans still to come first, the soonest at the top, then those with no date, then those that are over. */
export function soonestFirst(plans, today) {
  const rank = (p) => planRank(p, today);
  return [...plans].sort((a, b) => rank(a) - rank(b) || (rank(a) === 0 ? a.start.localeCompare(b.start) : rank(a) === 2 ? b.start.localeCompare(a.start) : 0));
}
/** The plans to show, the soonest first, each with its colour. Colours go round within an area. */
export function toCome(plans, today) {
  const n = {};
  return soonestFirst(plans, today).filter((p) => planRank(p, today) < 2).map((p) => { n[p.region] = (n[p.region] ?? -1) + 1; return { p, tint: COLOURS[n[p.region] % COLOURS.length] }; });
}
/** The points of each piece of a plan's lines, where a leg with no mapped track is straight. */
export const pieces = (legs) => legs.flatMap(({ from, to, way }) => way?.parts.map((x) => x.points) ?? [[[from.lat, from.lon], [to.lat, to.lon]]]);
/** The plans under a finger, in the order given. shown: [{ p, legs }]. gap gives the pixels from the finger to a line. */
export function plansAt(shown, gap) {
  const near = shown.map((x) => ({ x, px: Math.min(...pieces(x.legs).map(gap)) })).filter((y) => y.px <= FINGER), least = Math.min(...near.map((y) => y.px));
  return near.filter((y) => y.px <= least + TIE).map((y) => y.x.p);
}

/** Walking time for a whole plan, as the filter above the plans gives it: value, words, and more than and up to how many hours. */
export const WALKING = [['5', 'Up to 5 h', 0, 5], ['10', '5 to 10 h', 5, 10], ['15', '10 to 15 h', 10, 15], ['more', 'Over 15 h', 15, Infinity]];
/** Whether a plan is one of those picked. pick: { days, walking, only }, each '' for any. of: { days, hours, fresh, dated }, where fresh is its new huts. */
export function picked({ days = '', walking = '', only = '' }, of) {
  const band = WALKING.find(([v]) => v === walking);
  return (!days || of.days === +days) && (!band || (of.hours > band[2] && of.hours <= band[3])) && (only !== 'new' || of.fresh > 0) && (only !== 'dated' || of.dated) && (only !== 'undated' || !of.dated);
}
