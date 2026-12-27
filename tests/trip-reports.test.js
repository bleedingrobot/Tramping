import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tripReports } from '../src/trip-reports.js';
import reports from '../src/data/trip-reports.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };

const ids = new Set(huts.map((h) => h.id));

test('every trip report has a date, a page and real huts, newest first', () => {
  for (const r of reports) {
    assert.match(r.date, /^(19|20)\d\d(-(0[1-9]|1[0-2]))?$/, r.page);
    assert.ok(r.page.startsWith(r.date) && !/[\s"<>]/.test(r.page) && r.about, r.page);
    assert.ok(r.huts.length && r.huts.every((id) => ids.has(id)), r.page);
  }
  assert.equal(new Set(reports.map((r) => r.page)).size, reports.length);
  const dates = reports.map((r) => r.date);
  assert.deepEqual(dates, [...dates].sort().reverse());
});

test('a hut shows its newest reports first and tucks the rest away', () => {
  const page = (id) => tripReports({ id }, String);
  const field = page('tararua/field-hut');
  assert.match(field, /March 2024/);
  assert.equal(field.split('<details')[0].match(/<li>/g).length, 4);
  assert.match(field, /3 older/);
  assert.match(page('tararua/waiopehu-hut'), /<b>2018<\/b>/);
  assert.equal(page('ruahine/forks-hut'), '');
});
