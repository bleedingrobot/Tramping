// How much food and gas to carry for a plan, and what the pack weighs each morning.
//
// Food: tramping clubs and shops put a day's food at 500 to 800 g each, and up to 1 kg with fresh food.
// Within that it follows the day's walking. In studies of people walking with packs, 1,000 ft of climb costs
// about as much as 1.6 miles on the flat, which is 8.4 km for every 1,000 m.
// Gas: stove makers measure about 2 litres boiled for 28 g in still air. It is 20 g a litre here, as huts are cold
// and draughty, and half as much again outside in the wind.

export const FOOD = 'Food for each day, and spare', GAS = 'Gas';
const REST = 500, MOST = 900, PER_KM = 12, CLIMB = 8.4; // grams, grams, grams a kilometre, kilometres for 1,000 m up
const PER_HOUR = 3, TYPICAL = 12; // flat kilometres an hour, for a leg with no mapped track, and for a day with nothing filled in
const SPARE = 500; // grams for a spare day, spent waiting in a hut
const BREAKFAST = 0.2, LUNCH = 0.45, DINNER = 0.35; // shares of a day's food. Lunch has the snacks in it.
const BOIL = 1.5; // litres each for a dinner and a breakfast, with hot drinks
const DRINK = 3; // litres each a day, all of it melted when there is only snow
const PER_LITRE = { hut: 20, out: 30 }, MELT = 30;
const CANS = [{ gas: 450, full: 650 }, { gas: 230, full: 365 }, { gas: 100, full: 200 }]; // grams, near enough for the common brands
const MEALS = { light: 0.85, mixed: 1, fresh: 1.25 };
const WATER = 1000; // grams carried when the list has a water bottle

const CHOICES = { meals: ['light', 'mixed', 'fresh'], cook: ['hut', 'out', 'snow', 'none'], spare: [0, 0.5, 1, 2] };
/** The choices on the page, checked. Anything missing or odd is left out. */
export function cleanLoad(x) {
  const out = {};
  if (Number.isInteger(x?.people) && x.people >= 1 && x.people <= 20) out.people = x.people;
  for (const [k, list] of Object.entries(CHOICES)) if (list.includes(x?.[k])) out[k] = x[k];
  return out;
}
/** A plan's choices, or those from the last plan that has any. */
export function loadOf(plan, plans = []) {
  const last = plan.load ?? plans.find((p) => p !== plan && p.load)?.load ?? {};
  const kept = plan.load ? last : { ...last, spare: undefined }; // spare food depends on the length of the trip
  return { people: kept.people ?? 1, meals: kept.meals ?? 'mixed', cook: kept.cook ?? 'hut', spare: kept.spare ?? (plan.days.length > 1 ? 1 : 0.5) };
}

/** The fewest grams of canisters that hold this much gas. */
export function cansFor(grams) {
  if (!(grams > 0)) return { cans: [], gas: 0, weight: 0 };
  const [a, b, c] = CANS;
  let best = null;
  for (let i = 0; i <= Math.ceil(grams / a.gas); i++) {
    for (let j = 0; j <= Math.ceil(grams / b.gas); j++) {
      const k = Math.max(0, Math.ceil((grams - i * a.gas - j * b.gas) / c.gas)), weight = i * a.full + j * b.full + k * c.full;
      if (!best || weight < best.weight) best = { cans: [[a.gas, i], [b.gas, j], [c.gas, k]].filter(([, n]) => n), gas: i * a.gas + j * b.gas + k * c.gas, weight };
    }
  }
  return best;
}

/** A day's walking as kilometres on the flat. legs are { km, up } from the tracks, or { hours }, or {} when nothing is known. */
export function effort(legs) {
  if (!legs.length) return 0;
  const known = legs.filter((l) => l.km > 0 || l.hours > 0);
  if (!known.length) return TYPICAL;
  return known.reduce((s, l) => s + (l.km > 0 ? l.km + (l.up || 0) / 1000 * CLIMB : l.hours * PER_HOUR), 0);
}

/** Grams of food and gas. days holds the legs of each day, as effort() takes them. */
export function foodAndGas(days, { people, meals, cook, spare }) {
  const nights = days.length - 1, k = MEALS[meals];
  const food = days.map((legs, i) => {
    const share = (i ? BREAKFAST : 0) + LUNCH + (i < nights ? DINNER : 0); // breakfast before setting out and dinner back home
    return Math.min(MOST, REST + PER_KM * effort(legs)) * share * k;
  });
  const extra = SPARE * spare * k, night = !nights || cook === 'none' ? 0 : cook === 'snow' ? BOIL * MELT * 1.5 + DRINK * MELT : BOIL * PER_LITRE[cook];
  const burn = night * people, need = burn * (nights + Math.floor(spare));
  return { food, extra, each: food.reduce((a, b) => a + b, extra), burn, need, ...cansFor(need) };
}

// What things usually weigh, in grams, until someone puts in their own. Boots are worn, not carried.
const USUAL = {
  'Pack and liner': 1900, 'Rain jacket': 450, Overtrousers: 300, 'Warm layer': 400, 'Spare dry clothes': 700, 'Warm hat and gloves': 150, 'Sun hat and sunscreen': 150, 'Boots and gaiters': 0,
  'Map and compass': 120, 'Head torch and spare batteries': 120, 'Locator beacon': 150, 'First aid kit': 300, 'Survival blanket or shelter': 100, 'Lighter and firelighters': 60, 'Water bottle': 100,
  'Phone, charged, with maps saved': 200, 'Rubbish bag': 30, 'Sleeping bag': 1100, 'Cooker and pot': 400, 'Cooker, fuel and pot': 400, 'Mug, bowl and spoon': 200, 'Toothbrush and toiletries': 150,
  'Toilet paper and trowel': 150, 'Hut tickets or pass': 10, 'Hut shoes': 300, Earplugs: 5, 'Ice axe and crampons, and how to use them': 1400, 'Extra warm layer': 400, 'Snow goggles or sunglasses': 100,
};
export const weightOf = (g) => g.g ?? (Object.hasOwn(USUAL, g.name) ? USUAL[g.name] : null);
export const isWorked = (g) => g.name === FOOD || g.name === GAS;

/** What one person carries each morning, in grams, counting only what is on their gear list. */
export function packWeight(gear, sum, people) {
  const has = (name) => gear.some((g) => g.name === name), things = gear.filter((g) => !isWorked(g));
  const kit = things.reduce((s, g) => s + (weightOf(g) ?? 0), 0), water = has('Water bottle') ? WATER : 0;
  let food = has(FOOD) ? sum.each : 0, gas = has(GAS) ? sum.weight / people : 0;
  const days = sum.food.map((eaten) => {
    const day = { kit, water, food, gas, total: kit + water + food + gas };
    if (food) food -= eaten;
    if (gas) gas -= sum.burn / people;
    return day;
  });
  return { days, unknown: things.filter((g) => weightOf(g) === null).length };
}

/** Puts food, and gas when there is cooking to do, on a gear list that lacks them. True if it added any. */
export function addWorked(gear, sum) {
  const lacks = missing(gear, sum);
  gear.push(...lacks.map((name) => ({ name, packed: false })));
  return lacks.length > 0;
}
export const missing = (gear, sum) => [FOOD, ...(sum.need ? [GAS] : [])].filter((n) => !gear.some((g) => g.name === n));

export const kg = (g) => `${(g / 1000).toFixed(1)} kg`;
const about = (g) => (g < 1000 ? `${Math.round(g / 10) * 10} g` : kg(g));
export const cansText = (cans) => cans.map(([size, n]) => `${n} × ${size} g`).join(' and ');

const PARTS = [['kit', 'Gear'], ['water', 'Water'], ['food', 'Food'], ['gas', 'Gas']];
/** The Food and fuel page. legsOn(plan) gives each day's legs; plans() are all the plans, newest first. */
export function createFood({ esc, plural, metres, plans, legsOn }) {
  const work = (p) => { const load = loadOf(p, plans()), days = legsOn(p), sum = foodAndGas(days, load); return { load, days, sum, pack: packWeight(p.gear, sum, load.people) }; };

  function chart({ days }) {
    const most = Math.max(...days.map((d) => d.total)) || 1, parts = PARTS.filter(([k]) => days[0][k] > 0);
    return `<h3>Your pack each morning</h3><div class="loadkey">${parts.map(([k, name]) => `<span><i class="${k}"></i>${name}</span>`).join('')}</div>
      <ul class="load">${days.map((d, i) => `<li><span>Day ${i + 1}</span><span class="packbar">${parts.map(([k, name]) => `<i class="${k}" style="width:calc((100% - ${parts.length * 2}px) * ${(d[k] / most).toFixed(4)})" title="${name}: ${kg(d[k])}"></i>`).join('')}</span><b>${kg(d.total)}</b></li>`).join('')}</ul>
      <p><small>Day 1: ${parts.map(([k, name]) => `${name.toLowerCase()} ${kg(days[0][k])}`).join(', ')}. A common guide is to carry no more than a fifth of what you weigh.</small></p>`;
  }
  function view(p) {
    const { load, days, sum, pack } = work(p), nights = days.length - 1, lacks = missing(p.gear, sum);
    const seg = (key, list) => `<div class="seg">${list.map(([v, t]) => `<button data-load="${key},${v}" aria-pressed="${load[key] === v}">${t}</button>`).join('')}</div>`;
    const rows = days.map((legs, i) => {
      const km = legs.reduce((s, l) => s + (l.km || 0), 0), up = legs.reduce((s, l) => s + (l.up || 0), 0), part = legs.some((l) => !(l.km > 0)), hours = legs.reduce((s, l) => s + (+l.hours || 0), 0);
      const facts = !legs.length ? 'Rest day' : !part ? `${km.toFixed(1)} km, ${metres(up)} up` : hours ? `About ${plural(Math.round(hours * 10) / 10, 'hour')} walking` : 'Nothing filled in, so a middling day';
      return `<li><span><b>Day ${i + 1}</b><small>${facts}. ${!nights ? 'Lunch and snacks' : !i ? 'Lunch, snacks and dinner' : i < nights ? 'All meals' : 'Breakfast, lunch and snacks'}</small></span><b>${about(sum.food[i])}</b></li>`;
    }).join('');
    return `<button class="back" data-toplan>Back to the plan</button><h2>Food and fuel</h2>
      <h3>People</h3><div class="stepper"><button data-load="people,-" aria-label="One fewer person" ${load.people < 2 ? 'aria-disabled="true"' : ''}>−</button><output aria-live="polite">${load.people}</output><button data-load="people,+" aria-label="One more person" ${load.people > 19 ? 'aria-disabled="true"' : ''}>+</button></div>
      <h3>Meals</h3>${seg('meals', [['light', 'Freeze-dried'], ['mixed', 'Mixed'], ['fresh', 'Fresh']])}
      ${nights ? `<h3>Cooking</h3>${seg('cook', [['hut', 'In huts'], ['out', 'Outside'], ['snow', 'On snow'], ['none', 'None']])}` : ''}
      <h3>Spare food</h3>${seg('spare', [[0, 'None'], [0.5, 'Half a day'], [1, '1 day'], [2, '2 days']])}
      <div class="figs"><div><b>${kg(sum.each)}</b><span>food each</span></div><div><b>${sum.need ? `${Math.ceil(sum.need / 10) * 10} g` : 'None'}</b><span>gas${load.people > 1 ? ' for everyone' : ''}</span></div><div><b>${kg(pack.days[0].total)}</b><span>your pack</span></div></div>
      ${sum.need ? `<p><b>Take ${cansText(sum.cans)}</b> of gas${load.people > 1 ? ' between you' : ''}. That leaves about ${Math.floor((sum.gas - sum.need) / 10) * 10} g over.</p>` : nights ? '' : '<p>No gas is counted for a day trip.</p>'}
      ${load.people > 1 ? `<p>The ${load.people} of you need ${kg(sum.each * load.people)} of food.</p>` : ''}
      ${lacks.length ? `<button class="alt" data-addload>Add ${lacks.map((n) => (n === GAS ? 'gas' : 'food')).join(' and ')} to the gear list</button>` : ''}
      ${chart(pack)}
      ${pack.unknown ? `<p>${plural(pack.unknown, 'thing')} on your gear list ${pack.unknown === 1 ? 'has' : 'have'} no weight yet, so your pack is heavier than this.</p>` : ''}
      <button class="alt" data-loadgear>Gear list and weights</button>
      <h3>Food for each day</h3><ul class="meals">${rows}${sum.extra ? `<li><span><b>Spare</b><small>For bad weather, a high river or a slow day</small></span><b>${about(sum.extra)}</b></li>` : ''}</ul>
      <p><small>Weights are for one person, packed and ready to carry. Longer days with more climb get more food. Gas covers a hot dinner, breakfast and drinks each night${sum.need && load.spare >= 1 ? ', spare days too' : ''}. These are estimates: big eaters, children, cold and wind all change them.</small></p>
      <p><small>Worked out from <a href="https://ttc.org.nz/TripInformation/WeekendFood" target="_blank" rel="noopener">Tararua Tramping Club</a> and <a href="https://dwights.co.nz/blogs/camping-advice/tramping-food-nutrition-guide-nz" target="_blank" rel="noopener">Dwights</a> food weights, and <a href="https://www.cascadedesigns.com/blog/stoves-101-how-much-fuel-should-i-carry/" target="_blank" rel="noopener">MSR</a> stove tests.</small></p>`;
  }
  /** Changes one choice, from a button's "key,value". */
  function press(p, what) {
    const [key, v] = what.split(','), load = loadOf(p, plans());
    if (key === 'people') load.people = Math.min(20, Math.max(1, load.people + (v === '+' ? 1 : -1)));
    else load[key] = key === 'spare' ? +v : v;
    p.load = load;
  }
  /** The first visit keeps the choices with the plan and puts food and gas on its list. After that the list is left as the person has it. */
  function open(p) {
    if (p.load) return false;
    p.load = loadOf(p, plans());
    addWorked(p.gear, work(p).sum);
    return true;
  }
  /** The right-hand side of a row on the gear list. */
  function cell(p, g, i) {
    if (isWorked(g)) {
      const { sum, load } = work(p);
      return `<button class="link" data-food aria-label="${g.name === GAS ? 'Gas' : 'Food'}: work it out">${kg(g.name === GAS ? sum.weight / load.people : sum.each)}</button>`;
    }
    const w = weightOf(g);
    return `<label class="grams"><input type="number" inputmode="numeric" min="0" max="50000" step="10" data-grams="${i}" aria-label="Weight of ${esc(g.name)} in grams" placeholder="?" value="${w ?? ''}">g</label>`;
  }
  const line = (p) => { const { pack } = work(p); return `Your pack is about <b>${kg(pack.days[0].total)}</b> on day 1${pack.unknown ? `, without ${plural(pack.unknown, 'thing')} that ${pack.unknown === 1 ? 'has' : 'have'} no weight yet` : ''}.`; };
  return { view, press, open, cell, line, add: (p) => addWorked(p.gear, work(p).sum) };
}
