import { test } from 'node:test';
import assert from 'node:assert/strict';
import { askClaude, byDue, createResearch, standing } from '../src/research.js';
import { existsSync } from 'node:fs';
import notes from '../src/data/research.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };

const DAY = /^\d{4}-\d\d-\d\d$/, ids = new Set(huts.map((h) => h.id));
const make = (list) => createResearch({ esc: String, plural: (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, when: String, isoDay: () => '2027-01-27', huts, areaName: () => 'Ruahine Range', list });

test('every research note is complete, dated and about a real hut', () => {
  assert.equal(new Set(notes.map((n) => n.id)).size, notes.length);
  for (const n of notes) {
    assert.ok(n.huts.length && n.huts.every((h) => ids.has(h)), n.id);
    assert.ok(n.topic && n.points.length && n.points.every((p) => p.trim()), n.id);
    if (n.gaps) assert.ok(n.gaps.length && n.gaps.every((g) => g.trim()), n.id);
    for (const p of n.pictures ?? []) {
      assert.ok(p.alt && p.credit && p.width && p.height, p.src);
      assert.ok(n.huts.some((h) => p.src.startsWith(`/art/research/${h.split('/')[0]}/`)) && existsSync(new URL(`../public${p.src}`, import.meta.url)), p.src);
    }
    assert.ok(n.sources.length && n.sources.every((s) => s.name && s.url.startsWith('https://')), n.id);
    for (const k of ['added', 'checked', 'recheck']) assert.ok(DAY.test(n[k]) && new Date(n[k]).toISOString().startsWith(n[k]), `${n.id} ${k}`);
    assert.ok(n.added <= n.checked && n.checked < n.recheck, n.id);
  }
});

test('a note is due from its recheck day, and soon for two weeks before', () => {
  const n = { recheck: '2027-01-27' };
  assert.deepEqual(['2027-01-12', '2027-01-13', '2027-01-26', '2027-01-27', '2027-03-01'].map((d) => standing(n, d)), ['fresh', 'soon', 'soon', 'due', 'due']);
});

test('the hut page and the list show what is due, soonest first', () => {
  const base = { huts: ['ruahine/forks-hut'], points: ['x'], sources: [{ name: 's', url: 'https://x' }], added: '2026-12-27', checked: '2026-12-27' };
  const list = [{ ...base, id: 'b', topic: 'Later', recheck: '2027-12-27' }, { ...base, id: 'a', topic: 'Now', recheck: '2027-01-20' }];
  assert.deepEqual(byDue(list).map((n) => n.id), ['a', 'b']);
  const r = make(list), page = r.view();
  assert.match(r.button(), /1 to check again/);
  assert.ok(page.indexOf('Now') < page.indexOf('Up to date') && page.indexOf('Up to date') < page.indexOf('Later'));
  assert.match(r.atHut(huts.find((h) => h.id === 'ruahine/forks-hut')), /was due 2027-01-20/);
  assert.match(r.atHut(huts.find((h) => h.id === 'ruahine/forks-hut')), /Refresh research/);
  assert.match(r.atHut(huts.find((h) => h.name === 'Powell Hut')), /Research this hut/);
});

test('the prompt for Claude lists what to check, or asks for a first look', () => {
  const h = huts.find((x) => x.id === 'ruahine/forks-hut'), base = { huts: [h.id, 'ruahine/te-ekaou-hut'], added: '2026-12-27', checked: '2026-12-27' };
  const text = askClaude(h, 'Ruahine Range', [{ ...base, id: 'later', topic: 'Later', recheck: '2027-12-27', gaps: ['Who to ring'] }, { ...base, id: 'now', topic: 'Now', recheck: '2027-01-20' }], '2027-01-27');
  assert.match(text, /^Please refresh the research on Forks Hut\. Today is 2027-01-27\./);
  assert.match(text, /Now \(now\): last checked 2026-12-27, check again by 2027-01-20, DUE NOW, shared with 1 other hut/);
  assert.ok(text.indexOf('Now (now)') < text.indexOf('Later (later)') && !/2027-12-27, DUE/.test(text));
  assert.match(text, /Still to find out:\n- Who to ring/);
  const first = askClaude(h, 'Ruahine Range', [], '2027-01-27');
  assert.match(first, /^Please research Forks Hut for me/);
  assert.doesNotMatch(first, /DUE|Still to find out|undefined/);
  for (const x of huts) assert.doesNotMatch(askClaude(x, 'Area', notes.filter((n) => n.huts.includes(x.id)), '2027-01-27'), /undefined|null/);
});
