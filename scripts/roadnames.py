"""Puts "names" into the "access" part of public/range/<area>.json: what to write along the roads that the 3D map draws.

  LINZ_KEY=... python scripts/roadnames.py          # always after bake_roads.py or bake_gaps.py, which leave them out. Name areas to do just those

Each is [name, km, lat, lon, turn, lat, lon, turn, ...], as scripts/waters.py writes a river: places in 1/10,000 of a degree, from the
second on as how far it is from the first, and turn the way the road lies there. Data: Topo50, LINZ, CC BY 4.0.
"""
import collections
import concurrent.futures as cf
import json
import math
import re
import sys

import mapbox_vector_tile

import bake_tracks as bake
import linz
import waters

Z = 12
SIZE = waters.WORLD / 2 ** Z  # metres across a tile, on the web's square map
STEP = 60  # metres between the points a road is measured by
SAME = 30  # metres between a drawn line and the road of that name


def decode(s):
    out, at, i = [], [0, 0], 0
    while i < len(s):
        for k in (0, 1):
            shift = value = 0
            while True:
                b = ord(s[i]) - 63
                i += 1
                value |= (b & 31) << shift
                shift += 5
                if b < 32:
                    break
            at[k] += ~(value >> 1) if value & 1 else value >> 1
        out.append((at[0] / 1e5, at[1] / 1e5))
    return out


def flat(lat, lon):
    s = math.sin(math.radians(lat))
    return (lon + 180) / 360 * waters.WORLD, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * waters.WORLD


def tidy(name):
    """MCKENZIE ROAD -> McKenzie Road"""
    words = ' '.join(name.split()).lower()
    words = re.sub(r"(^|[\s(/-])(\w)", lambda m: m[1] + m[2].upper(), words)
    words = re.sub(r"\b(Mc|O')(\w)", lambda m: m[1] + m[2].upper(), words)
    return re.sub(r'(?<=\s)(Of|The|And)\b', lambda m: m[0].lower(), words)


def tile_of(p):
    return int(p[0] // SIZE), int(p[1] // SIZE)


def named(tile):
    data = linz.fetch('topographic-v2', f'{Z}/{tile[0]}/{tile[1]}', 'pbf')
    layer = mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('streets') if data else None
    out, k = [], SIZE / waters.TILE
    for f in layer['features'] if layer else []:
        p = f['properties']
        name = f"SH {p['ref'].replace(',', ', ')}" if p.get('ref') else tidy(p.get('name') or '')
        if name and p.get('kind') in ('secondary', 'primary', 'motorway'):  # not tracks or railways
            out += [('', name, [(tile[0] * SIZE + a * k, tile[1] * SIZE + b * k) for a, b in line]) for line in waters.rings(f['geometry'])]
    return out


def bake_area(r):
    data = json.loads((bake.OUT / f"{r['id']}.json").read_text())
    if not data.get('access'):
        return r['id'], 0
    k = 1 / math.cos(math.radians(r['lat']))
    points = []  # (place, metres it stands for)
    for l in data['access']['lines']:
        p = [flat(*q) for q in decode(l['line'])]
        for a, b in zip(p, p[1:]):
            n = max(1, round(math.dist(a, b) / k / STEP))
            points += [((a[0] + (b[0] - a[0]) * (i + 0.5) / n, a[1] + (b[1] - a[1]) * (i + 0.5) / n), math.dist(a, b) / k / n) for i in range(n)]
    finder = bake.Finder([l for t in {tile_of(p) for p, _ in points} for l in named(t)], 400)
    along = collections.defaultdict(list)
    for p, worth in points:
        hit = finder.near(p, SAME * k)
        if hit:
            along[finder.lines[hit[2]][1]].append((*p, worth))
    out = []
    for name, all_of in along.items():
        for part in waters.parts(all_of):
            at = [(round(lat * 1e4), round(lon * 1e4), turn) for lat, lon, turn in waters.spots(part)]
            if at:
                a, b, _ = at[0]
                out.append([name, max(1, round(part[:, 2].sum() / 1000)), *at[0], *(v for lat, lon, turn in at[1:] for v in (lat - a, lon - b, turn))])
    out.sort(key=lambda n: (-n[1], n[0], n[2]))
    bake.fill(r, access={**data['access'], 'names': out})
    return r['id'], len(out)


def main():
    areas = [r for r in bake.load('regions.json') + bake.load('gaps.json') if not sys.argv[1:] or r['id'] in sys.argv[1:]]
    tiles = {tile_of(flat(*q)) for r in areas for l in json.loads((bake.OUT / f"{r['id']}.json").read_text()).get('access', {}).get('lines', []) for q in decode(l['line'])}
    print(len(tiles), 'tiles', flush=True)
    with cf.ThreadPoolExecutor(12) as pool:
        list(pool.map(lambda t: linz.fetch('topographic-v2', f'{Z}/{t[0]}/{t[1]}', 'pbf'), tiles))
    with cf.ProcessPoolExecutor() as pool:
        for id, n in pool.map(bake_area, areas):
            print(id, n, flush=True)


if __name__ == '__main__':
    main()
