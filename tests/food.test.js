import test from 'node:test';
import assert from 'node:assert/strict';
import { addWorked, cansFor, cleanLoad, effort, foodAndGas, FOOD, GAS, loadOf, packWeight } from '../src/food.js';
import { applyItem, itemsOf, state } from '../src/store.js';
import { startGear } from '../src/sheet.js';

const day = { km: 12, up: 900 }, one = { people: 1, meals: 'mixed', cook: 'hut', spare: 0 };

test('a full day of tramping comes to between 500 and 900 g of food', () => {
  const middle = (legs) => foodAndGas([[], legs, []], one).food[1];
  assert.equal(middle([]), 500);
  assert.ok(middle([day]) > 700 && middle([day]) < 770);
  assert.ok(middle([{ km: 12, up: 200 }]) < middle([day]));
  assert.equal(middle([{ km: 40, up: 3000 }]), 900);
});

test('legs without a track use their hours, and an empty day is a middling one', () => {
  assert.equal(effort([{ hours: 4 }]), 12);
  assert.equal(effort([{}]), 12);
  assert.equal(effort([{ km: 5, up: 0, hours: 9 }, {}]), 5);
  assert.equal(effort([]), 0);
});

test('the first and last days need fewer meals, and a day trip needs no gas', () => {
  const s = foodAndGas([[day], [day], [day]], one);
  assert.ok(s.food[0] < s.food[1] && s.food[2] < s.food[0]);
  const trip = foodAndGas([[day]], { ...one, spare: 0.5 });
  assert.equal(trip.need, 0);
  assert.deepEqual(trip.cans, []);
  assert.equal(trip.extra, 250);
});

test('gas grows with people, nights, wind, snow and spare days', () => {
  const need = (days, x) => foodAndGas(Array(days).fill([day]), { ...one, ...x }).need;
  assert.equal(need(2, {}), 30);
  assert.equal(need(3, { people: 4 }), 240);
  assert.equal(need(2, { spare: 1 }), 60);
  assert.equal(need(2, { spare: 0.5 }), 30);
  assert.ok(need(2, { cook: 'snow' }) > need(2, { cook: 'out' }) && need(2, { cook: 'out' }) > need(2, {}));
  assert.equal(need(5, { cook: 'none' }), 0);
});

test('canisters hold enough and are the lightest that do', () => {
  assert.deepEqual(cansFor(60).cans, [[100, 1]]);
  assert.deepEqual(cansFor(101).cans, [[230, 1]]);
  assert.deepEqual(cansFor(240).cans, [[230, 1], [100, 1]]);
  assert.equal(cansFor(0).weight, 0);
  const sizes = [[450, 650], [230, 365], [100, 200]];
  for (let g = 10; g < 2500; g += 30) {
    const got = cansFor(g);
    assert.ok(got.gas >= g);
    let least = Infinity;
    for (let a = 0; a < 7; a++) for (let b = 0; b < 12; b++) { const c = Math.max(0, Math.ceil((g - a * 450 - b * 230) / 100)); least = Math.min(least, a * sizes[0][1] + b * sizes[1][1] + c * sizes[2][1]); }
    assert.equal(got.weight, least, `${g} g`);
  }
});

test('the pack gets lighter by what is eaten, and only counts what is on the list', () => {
  const s = foodAndGas([[day], [day], [day]], { ...one, people: 2, spare: 1 });
  const gear = [{ name: 'Rain jacket', g: 300 }, { name: 'Ukulele' }, { name: 'Water bottle' }];
  const bare = packWeight(gear, s, 2);
  assert.equal(bare.unknown, 1);
  assert.equal(bare.days[0].total, 300 + 100 + 1000);
  assert.ok(addWorked(gear, s));
  assert.ok(!addWorked(gear, s));
  const full = packWeight(gear, s, 2).days;
  assert.ok(Math.abs(full[0].total - 1400 - s.each - s.weight / 2) < 1e-6);
  assert.ok(Math.abs(full[0].food - full[1].food - s.food[0]) < 1e-6);
  assert.ok(Math.abs(full[2].food - s.food[2] - s.extra) < 1e-6);
});

test('choices carry over to the next plan, but spare food follows the length', () => {
  const old = { days: [{}, {}], load: { people: 3, meals: 'light', cook: 'out', spare: 2 } }, next = { days: [{}] };
  assert.deepEqual(loadOf(next, [next, old]), { people: 3, meals: 'light', cook: 'out', spare: 0.5 });
  assert.deepEqual(loadOf(old, [next, old]), old.load);
  assert.deepEqual(cleanLoad({ people: 0, meals: 'x', cook: 'snow', spare: 1, junk: 1 }), { cook: 'snow', spare: 1 });
});

test('own weights carry over with the gear list, and new overnight lists have food and gas', () => {
  const used = { days: [{}, {}], gear: [{ name: 'Tent', packed: true, g: 0 }] };
  assert.deepEqual(startGear({ days: [{}, {}] }, [used]), [{ name: 'Tent', packed: false, g: 0 }]);
  const names = startGear({ days: [{}, {}] }, []).map((g) => g.name);
  assert.ok(names.includes(FOOD) && names.includes(GAS));
});

test('weights and choices sync with the plan, and odd ones are dropped', () => {
  const data = { id: 'p1', name: 'Loop', region: 'tararua', start: '', notes: '', days: [], gear: [{ name: 'Tent', packed: false, g: 1500 }, { name: 'Hat', packed: true, g: -5 }], load: { people: 2, cook: 'fire' } };
  state.sync = {};
  assert.ok(applyItem({ kind: 'plan', id: 'p1', edited: 5, data }, new Set()));
  const plan = itemsOf(state)['plan/p1'];
  assert.deepEqual(plan.gear, [{ name: 'Tent', packed: false, g: 1500 }, { name: 'Hat', packed: true }]);
  assert.deepEqual(plan.load, { people: 2 });
});
