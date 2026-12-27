import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { beside, lostPictures, middle } from '../src/then.js';
import { areaOf } from '../src/areas.js';
import old from '../src/data/then.json' with { type: 'json' };
import lost from '../src/data/lost.json' with { type: 'json' };
import huts from '../src/data/huts.json' with { type: 'json' };

test('every old photo is of a real hut, is on the site, is credited, and is saved with its area', () => {
  for (const o of old) {
    assert.ok(o.hut || o.lost, o.key);
    if (o.hut) assert.ok(huts.some((h) => h.id === o.hut), o.key);
    if (o.lost) assert.ok(lost.some((h) => h.id === o.lost), o.key);
    const area = o.hut?.split('/')[0] ?? 'tararua', path = `/art/then/${area}/${o.key}.jpg`;
    assert.ok(existsSync(`public${path}`), path);
    assert.equal(areaOf(path), area);
    assert.ok(o.by && o.about && o.width && o.height && o.page.startsWith(o.club === 'wtmc' ? 'https://reports.wtmc.org.nz/' : 'https://'), o.key);
    assert.match(o.key, /^[a-z0-9-]{3,40}$/);
  }
});

test('a lost hut shows its old photos, credited to the club that holds them', () => {
  assert.match(lostPictures('smiths-creek', String), /smiths-creek-1950s\.jpg.*Photographer not known.*Wellington Tramping and Mountaineering Club/s);
  assert.equal(lostPictures('no-such-hut', String), '');
});

test('a camera picture is cut to the shape of the old photo, from its middle', () => {
  assert.deepEqual(middle(1000, 2000, 2), { x: 0, y: 750, w: 1000, h: 500 });
  assert.deepEqual(middle(2000, 1000, 0.5), { x: 750, y: 0, w: 500, h: 1000 });
});

test('the newest photo of the same view goes beside the old one', () => {
  const p = [{ id: 'a', t: 5, then: 'kime-1978' }, { id: 'b', t: 9, then: 'kime-1978' }, { id: 'c', t: 20 }];
  assert.equal(beside('kime-1978', p).id, 'b');
  assert.equal(beside('field-1930', p), null);
});
