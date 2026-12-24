"""Writes src/data/camps.json: the Department of Conservation's campsites, with what is at each one and how to reach it.

  python scripts/camps.py

Run it again after changing src/data/regions.json or the huts. Needs numpy and pillow, and the height grids in
public/terrain. Data: Department of Conservation, CC BY 4.0. Two of its lists are joined by asset number: one has
the words and web pages, the other says which are closed.
"""
import html
import json
import math
import pathlib
import re

import numpy as np
from PIL import Image

from hut_facts import BASE
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'src/data/camps.json'
WORLD = 256 * 4096  # as in src/geo.js
KINDS = {'Great Walk': 'great walk', 'Serviced': 'serviced', 'Services': 'serviced', 'Standard': 'standard', 'Basic': 'basic', 'Backcountry': 'backcountry', 'Great walk': 'great walk'}

SAME = {
    'non-powered/tent sites': 'tent sites', 'campfires permitted (except in': 'campfires outside fire bans', 'fire pit/place for campfires (except in fire bans)': 'campfires outside fire bans',
    'toilets - flush': 'flush toilets', 'shower - cold': 'cold showers', 'shower - hot': 'hot showers', 'bbq': 'barbecue', 'cookers/electric stove': 'cookers',
    'wheelchair access (assistance)': 'wheelchair access with help', 'wheelchair accessible with assistance': 'wheelchair access with help',
    'water from tap - treated (drin': 'water from tap - treated', 'water suitable for drinking': 'drinking water', 'suitable for drinking': 'drinking water',
}


def rows(service):
    url = f'{BASE}{service}/FeatureServer/0/query?where=1%3D1&outFields=*&outSR=4326&f=json&orderByFields=OBJECTID&resultRecordCount=1000'
    with urllib.request.urlopen(url, timeout=60) as r:
        data = json.load(r)
    if data.get('exceededTransferLimit') or not data.get('features'):
        raise SystemExit(f'{service} did not arrive whole')
    return data['features']


def words(text):
    return re.sub(r'\s+', ' ', re.sub(r'<[^>]*>?', '', html.unescape(text or ''))).strip()


def there(text):
    """DOC's list of what is at a campsite, without the words its table cuts short."""
    text = words(text).replace('not treated, boil before use', 'not treated, Water boil before use')
    out = []
    for w in re.split(r',| (?=Jetty)', text):
        w = w.strip().lower()
        w = SAME.get(w, w)
        if w and w not in out:
            out.append(w)
    if 'flush toilets' in out or 'toilets - non-flush' in out:
        out = [w for w in out if w != 'toilets']
    if any(w.startswith('water from') for w in out):
        out = [w for w in out if w not in ('water supply', 'drinking water')]
    return ', '.join(out)


def tidy(name):
    """DOC writes some names with a small letter after a slash."""
    return re.sub(r'/([a-zāēīōū])', lambda m: f'/{m[1].upper()}', words(name)).replace('Camp Site', 'Campsite').replace('Head) Camps', 'Head) Campsite').replace('Campsiteite', 'Campsite')


def pixel(r, lat, lon):
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * WORLD - r['x0'], (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - r['y0']


def apart(a, b):
    return math.hypot((a['lat'] - b['lat']) * 111320, (a['lon'] - b['lon']) * 111320 * math.cos(math.radians(a['lat'])))


def main():
    regions = json.loads((ROOT / 'src/data/regions.json').read_text())
    huts = json.loads((ROOT / 'src/data/huts.json').read_text())
    told = {int(f['attributes']['assetId']): f for f in rows('DOC_Campsites') if f['attributes']['assetId']}
    facts = {int(f['attributes']['SortField']): f for f in rows('DOC_Campsites_Open_Data') if f['attributes']['SortField']}
    out, grids, ids = [], {}, set()
    for doc in sorted(told.keys() | facts.keys()):
        t, f = told.get(doc), (facts.get(doc) or {}).get('attributes', {})
        # Nohoanga are for Ngāi Tahu whānui, and a few others are not marked as open to the public.
        if doc not in told and (f.get('CharValue14') != 'Yes' or 'Nohoanga' in f['TechObjectName']):
            continue
        g, a = (t or facts[doc])['geometry'], t['attributes'] if t else {}
        c = {'name': tidy(a.get('name') or f['TechObjectName']), 'lat': round(g['y'], 5), 'lon': round(g['x'], 5)}
        held = [r for r in regions if 0 <= pixel(r, c['lat'], c['lon'])[0] <= r['w'] and 0 <= pixel(r, c['lat'], c['lon'])[1] <= r['h']]
        if held:
            near = min((h for h in huts if h['region'] in {r['id'] for r in held}), key=lambda h: apart(c, h))
            region = next(r for r in held if r['id'] == near['region'])
            if region['id'] not in grids:
                im = np.asarray(Image.open(ROOT / f"public/terrain/{region['id']}-height.png").convert('RGB')).astype(int)
                grids[region['id']] = im[..., 0] * 256 + im[..., 1]
            grid, (px, py) = grids[region['id']], pixel(region, c['lat'], c['lon'])
            c['alt'] = int(grid[round(py / region['h'] * (grid.shape[0] - 1)), round(px / region['w'] * (grid.shape[1] - 1))])
        else:
            region = None
        slug = re.sub(r'[^a-z0-9]+', '-', c['name'].lower().translate(str.maketrans('āēīōū', 'aeiou'))).strip('-')
        c = {'id': f"{region['id'] if region else 'nz'}/{slug}", 'region': region and region['id'], **c, 'doc': doc}
        if c['id'] in ids:
            c['id'] += f'-{doc}'
        ids.add(c['id'])
        page = re.search(r'/link/([0-9a-f]{32})\.aspx', a.get('staticLink') or '')
        sites = int(f.get('CharValue7') or a.get('numberOfUnpoweredSites') or 0) + int(f.get('CharValue8') or a.get('numberOfPoweredSites') or 0)
        c.update({k: v for k, v in {
            'link': page and page[1],
            'type': KINDS.get(a.get('campsiteCategory') or f.get('CharValue11')) or KINDS.get(f.get('SubObjectType')),
            'sites': sites,
            'closed': f.get('CharValue2') == 'CLSD',
            'way': words(f.get('CharValue4') or a.get('access')),
            'has': there(f.get('CharValue3') or a.get('facilities')),
            'dogs': words(f.get('CharValue6')),
            'book': a.get('bookable') == 'Yes',
            'near': '' if region else words(a.get('place') or a.get('region')),
            'about': words(a.get('introduction')),
        }.items() if v})
        out.append(c)
    out.sort(key=lambda c: c['id'])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(c, ensure_ascii=False) for c in out) + '\n]\n')
    print(len(out), {k: sum(1 for c in out if c.get(k)) for k in ('region', 'link', 'type', 'sites', 'closed', 'way', 'has', 'dogs', 'book', 'about')})


if __name__ == '__main__':
    main()
