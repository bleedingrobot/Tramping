"""Writes src/data/falls.json: the waterfalls on LINZ's Topo50 maps, with their names, heights and the nearest track.

    curl -o gaz.csv https://gazetteer.linz.govt.nz/gaz.csv
    LINZ_KEY=... python scripts/falls.py gaz.csv      # about 6,600 requests the first time

Run it after bake_tracks.py, bake_gaps.py and daywalks.py. Needs numpy, pillow and mapbox-vector-tile. Each line is
[id, name, lat, lon, drops, altitude, map, track, register id]:
  id      made from where it is. A waterfall keeps the one it had in the last file, as people's visits are stored by it
  drops   the heights LINZ gives in metres, tallest first. Empty where it gives none
  map     the hut area or map sheet it is on. It and the altitude are null for the few that are on neither
  track   [metres in a straight line, name, kind] of the nearest track within REACH, or 0
  register id   its entry in the New Zealand Gazetteer, or 0
Data: Topo50 and the New Zealand Gazetteer, LINZ, CC BY 4.0.
"""
import collections
import concurrent.futures as cf
import csv
import json
import math
import os
import pathlib
import re
import sys

import mapbox_vector_tile
import numpy as np
from PIL import Image

import linz

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/falls.json'
Z, TILE = 12, 4096  # the widest zoom that has every waterfall
WORLD = 256 * 4096  # as in src/geo.js
REACH = 2000  # metres
ONE = 1000  # metres: drops of one name within this of each other are one waterfall
SAME = 60  # metres: closer than this, two unnamed ones are one
FALLS = re.compile('fall|cascade', re.I)  # the register counts rapids as waterfalls
NAMED = 300  # metres: how far the register's place for a name may be from a waterfall that LINZ leaves unnamed


def load(path):
    return json.loads((ROOT / path).read_text())


def apart(a, b):
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))


def plain(name):
    return re.sub(r'[^a-z]+', ' ', name.lower().translate(str.maketrans('āēīōū', 'aeiou'))).strip()


def latlon(x, y):
    n = 2 ** Z
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180


def flat(c):
    return [c] if isinstance(c[0], (int, float)) else [p for part in c for p in flat(part)]


def in_tile(key):
    """The waterfalls of one tile, as (lat, lon, name, height). LINZ maps most as points, and wide ones as lines or shapes."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    _, x, y = map(int, key.split('/'))
    out = []
    for layer, box in (mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}) if data else {}).items():
        for f in box['features']:
            p = f['properties']
            if not (layer == 'pois' and p.get('waterway') == 'waterfall' or layer in ('water_lines', 'water_polygons') and p.get('kind') == 'waterfall'):
                continue
            pts = flat(f['geometry']['coordinates'])
            px, py = (sum(q[i] for q in pts) / len(pts) for i in (0, 1))
            if 0 <= px < TILE and 0 <= py < TILE:  # tiles overlap a little
                out.append((*latlon(x + px / TILE, y + py / TILE), ' '.join((p.get('name') or '').split()), p.get('height') or 0))
    return out


def land():
    """The zoom 12 tiles that the site's own topo maps hold, which are all those with land."""
    return sorted({k for f in (ROOT / 'public/topo').glob('*.json') if isinstance(d := json.loads(f.read_text()), dict) for k in d if k.startswith(f'{Z}/')})


def gathered(drops):
    """Puts the drops of each waterfall together, the tallest one giving its place."""
    out = []
    for lat, lon, name, high in sorted(drops, key=lambda d: (-d[3], not d[2], d)):
        for f in out:
            if apart((lat, lon), f['at']) < (ONE if name and name == f['name'] else SAME if not name or not f['name'] else 0):
                f['name'] = f['name'] or name
                if high and all(apart((lat, lon), at) > SAME for at in f['spots']):
                    f['drops'].append(high)
                f['spots'].append((lat, lon))
                break
        else:
            out.append({'at': (lat, lon), 'name': name, 'drops': [high] if high else [], 'spots': [(lat, lon)], 'ref': 0})
    return out


def register(path):
    out = []
    for r in csv.DictReader(open(path, encoding='utf-8-sig')):
        if r['feat_type'] == 'Waterfall' and not re.search('Replaced|Discontinued|Original', r['status']) and r['crd_latitude']:
            lat, lon = float(r['crd_latitude']), float(r['crd_longitude'])
            if -47.6 < lat < -34 and 166 < lon < 179:
                out.append((lat, lon, re.sub(r'\s*/\s*', ' / ', ' '.join(r['name'].split())), int(r['name_id']), r['maori_name'] == 'Yes'))
    return out


def name_them(falls, names):
    """Joins the register's names to LINZ's waterfalls, and adds the ones that its maps leave out."""
    left = []
    for lat, lon, name, ref, maori in names:
        mine = [f for f in falls if f['name'] and not f['ref'] and apart((lat, lon), f['at']) < 3 * ONE and set(map(plain, f['name'].split('/'))) & set(map(plain, name.split('/')))]
        if mine:
            min(mine, key=lambda f: apart((lat, lon), f['at'])).update(name=name, ref=ref)
        else:
            left.append((lat, lon, name, ref, maori))
    added = 0
    for lat, lon, name, ref, maori in left:
        near = min((f for f in falls if not f['name']), key=lambda f: apart((lat, lon), f['at']))
        same = min((f for f in falls if f['name']), key=lambda f: apart((lat, lon), f['at']))
        if apart((lat, lon), same['at']) < SAME:  # spelt another way on the maps, or a second name for the same place
            same.update(name=' / '.join([name, same['name']] if maori else [same['name'], name]) if same['ref'] else name, ref=same['ref'] or ref)
        elif re.search('rapid', name, re.I) or not (maori or FALLS.search(name)):
            print('left out, as it may be a rapid:', name)
        elif apart((lat, lon), near['at']) < NAMED:
            near.update(name=name, ref=ref)
        else:
            added += 1
            print('not on the maps:', name, round(lat, 4), round(lon, 4), 'nearest', sorted((round(apart((lat, lon), f['at'])), f['name']) for f in falls)[0])
            falls.append({'at': (lat, lon), 'name': name, 'drops': [], 'spots': [(lat, lon)], 'ref': ref})
    print(len(names), 'names in the register,', added, 'not on the maps')


def decode(line):
    out, i, now = [], 0, [0, 0]
    while i < len(line):
        for k in (0, 1):
            shift = v = 0
            while True:
                b = ord(line[i]) - 63
                i += 1
                v |= (b & 0x1f) << shift
                shift += 5
                if b < 0x20:
                    break
            now[k] += ~(v >> 1) if v & 1 else v >> 1
        out.append((now[0] / 1e5, now[1] / 1e5))
    return out


def tracks():
    """Every piece of track in the country as an array of lat, lon, lat, lon, with what each belongs to."""
    parts, of = [], []
    lines = [(e['line'], e['name'], e['kind']) for f in sorted((ROOT / 'public/range').glob('*.json')) for e in json.loads(f.read_text())['edges'] if e['kind'] != 'closed']
    lines += [(line, w['name'], 'track') for w in load('src/data/daywalks.json') for line in w['lines']]
    for line, name, kind in lines:
        p = np.array(decode(line))
        if len(p) > 1:
            parts.append(np.hstack([p[:-1], p[1:]]))
            of += [(name, kind)] * (len(p) - 1)
    p = np.vstack(parts)
    return p, of, np.stack([np.minimum(p[:, 0], p[:, 2]), np.maximum(p[:, 0], p[:, 2]), np.minimum(p[:, 1], p[:, 3]), np.maximum(p[:, 1], p[:, 3])])


def nearest(at, parts, of, box):
    k, pad = math.cos(math.radians(at[0])), REACH / 111320
    lat0, lat1, lon0, lon1 = box
    i = np.flatnonzero((lat0 < at[0] + pad) & (lat1 > at[0] - pad) & (lon0 < at[1] + pad / k) & (lon1 > at[1] - pad / k))
    if not len(i):
        return 0
    a, b = ((parts[i][:, c:c + 2] - at) * (111320, 111320 * k) for c in (0, 2))
    d = b - a
    t = np.clip(-(a * d).sum(1) / np.maximum((d * d).sum(1), 1e-9), 0, 1)
    m = np.hypot(*(a + d * t[:, None]).T)
    best = m.min()
    if best > REACH:
        return 0
    # The same track can be in two lists, so of those as good as the closest take one with a name.
    j = min(np.flatnonzero(m < best + 15), key=lambda j: (not of[i[j]][0], m[j]))
    return [int(round(best, -1)), *of[i[j]]]


def pixel(r, lat, lon):
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * WORLD - r['x0'], (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - r['y0']


def ground():
    """A function that gives the hut area or map sheet a place is on, and its altitude. Both are None off all the maps."""
    areas, sheets, huts, grids = load('src/data/regions.json'), load('src/data/gaps.json'), load('src/data/huts.json'), {}

    def on(r, at):
        x, y = pixel(r, *at)
        return 0 <= x <= r['w'] and 0 <= y <= r['h']

    def where(at):
        held = [r for r in areas if on(r, at)]
        if held:
            ids = {r['id'] for r in held}
            home = min((h for h in huts if h['region'] in ids), key=lambda h: apart(at, (h['lat'], h['lon'])))['region']
            region = next(r for r in held if r['id'] == home)
        else:
            region = next((r for r in sheets if on(r, at)), None)
        if not region:
            return None, None
        if region['id'] not in grids:
            im = np.asarray(Image.open(ROOT / f"public/terrain/{region['id']}-height.png").convert('RGB')).astype(int)
            grids[region['id']] = im[..., 0] * 256 + im[..., 1]
        grid, (px, py) = grids[region['id']], pixel(region, *at)
        return region['id'], int(grid[round(py / region['h'] * (grid.shape[0] - 1)), round(px / region['w'] * (grid.shape[1] - 1))])
    return where


def id_for(at, name, was, taken):
    """The id something had in the last file, or a new one made from where it is. taken: the ids given out so far."""
    old = min((w for w in was if w[0] not in taken and (not w[1] or not name or w[1] == name)), key=lambda w: apart(at, w[2:4]), default=None)
    out = old[0] if old and apart(at, old[2:4]) < 100 else f'{round(-at[0] * 1e4)}-{round(at[1] * 1e4)}'
    while out in taken:
        out += '0'
    taken.add(out)
    return out


def main():
    os.environ.setdefault('LINZ_PER_MINUTE', '660')
    keys = land()
    with cf.ThreadPoolExecutor(24) as pool:
        drops = sorted({d for some in pool.map(in_tile, keys) for d in some})
    print(len(keys), 'tiles,', len(drops), 'drops')
    falls = gathered(drops)
    name_them(falls, register(sys.argv[1]))

    where, found = ground(), tracks()
    was, taken, out = load('src/data/falls.json') if OUT.exists() else [], set(), []
    for f in sorted(falls, key=lambda f: f['at']):
        at = f['at']
        region, alt = where(at)
        fid = id_for(at, f['name'], was, taken)
        out.append([fid, f['name'], round(at[0], 5), round(at[1], 5), sorted(f['drops'], reverse=True), alt, region, nearest(at, *found), f['ref']])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(f, ensure_ascii=False, separators=(',', ':')) for f in out) + '\n]\n')
    print(len(out), 'waterfalls,', sum(1 for f in out if f[1]), 'named,', sum(1 for f in out if f[4]), 'with a height,', sum(1 for f in out if f[7] and f[7][0] <= 200), 'within 200 m of a track')
    print(collections.Counter(f[6] or 'none' for f in out).most_common())
    print('gone since last time:', [w[:4] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
