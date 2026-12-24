"""Builds public/land/<area>.json, the land the public has a right to walk on, from the Outdoor Access Commission's
Public Access Areas (scripts/land.py fetches them).

  pip install numpy shapely
  python scripts/bake_land.py          # or name areas to bake just those

Each file is {"date": when the data was downloaded, "words": [text], "land": [[kind, type, name, manager, [polygon]]]}.
type, name and manager are places in "words", and a polygon is a list of encoded rings, as in the track files: the
outside first, then any holes. Neighbouring parcels of the same sort are joined, and the outlines are eased by a few
metres to keep the files small.
Kinds: c conservation land, r reserves and parks, p unformed ("paper") roads, f formed legal roads, e easements, o other.
Data: Herenga ā Nuku Aotearoa, the Outdoor Access Commission, CC BY 4.0, from LINZ, DOC and councils.
"""
import collections
import concurrent.futures
import json
import math
import pathlib
import sys
import time

import numpy as np
import shapely

import land

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/land'
M = 111320
EASE = {'c': 8, 'r': 6, 'p': 3, 'f': 4, 'e': 2, 'o': 6}  # metres an outline may move
KIND = {'easements': 'e', 'reserves': 'r', 'conservation': 'c', 'parks': 'r', 'other': 'o'}
BLANK = {None, '', 'None', 'Unknown', 'none', 'unknown'}


def box(region):
    """An area's map as (west, south, east, north)."""
    n = 256 * 4096
    lat = lambda y: math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n))))
    lon = lambda x: x / n * 360 - 180
    return lon(region['x0']), lat(region['y0'] + region['h']), lon(region['x0'] + region['w']), lat(region['y0'])


def load():
    """Every parcel as (shapes, facts), where facts are (kind, type, name, manager), and the date of the data."""
    shapes, facts, date = [], [], 0
    for layer, paths in land.fetch().items():
        for path in paths:
            for f in land.read(path):
                p = f['properties']
                if not f['geometry'] or p['public_access'] != 'yes':
                    continue
                tidy = lambda v: '' if v in BLANK else ' '.join(v.split())
                what = tidy(p['paa_type'])
                kind = KIND.get(layer) or ('p' if what.startswith('Unformed') else 'f')
                shapes.append(shapely.from_geojson(json.dumps(f['geometry'])))
                who = tidy(p['managed_by']).replace('Department Of', 'Department of').replace('Enviornment', 'Environment')
                facts.append((kind, what, tidy(p['common_name']), who))
                date = max(date, p['download_date'] or 0)
    return np.array(shapes, dtype=object), facts, time.strftime('%Y-%m-%d', time.gmtime(date / 1000))


def encode(points):
    out, was = [], (0, 0)
    for now in points:
        for d in (now[0] - was[0], now[1] - was[1]):
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20:
                out.append(chr((0x20 | (d & 0x1f)) + 63))
                d >>= 5
            out.append(chr(d + 63))
        was = now
    return ''.join(out)


def ring(line, wide):
    pts = [(round(y / M * 1e5), round(x / wide * 1e5)) for x, y in line.coords]
    pts = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
    return encode(pts) if len(pts) > 3 else None


def bake(region):
    west, south, east, north = edge = box(region)
    wide = M * math.cos(math.radians((south + north) / 2))  # metres in a degree of longitude, near enough across one area
    groups = collections.defaultdict(list)
    for i in TREE.query(shapely.box(*edge)):
        groups[FACTS[i]].append(SHAPES[i])
    words, land_, size = {'': 0}, [], collections.Counter()
    for (kind, what, name, who), parts in sorted(groups.items()):
        parts = shapely.make_valid(np.array(parts, dtype=object))
        parts = shapely.make_valid(shapely.transform(shapely.clip_by_rect(parts, *edge), lambda p: p * (wide, M)))
        whole = shapely.union_all(shapely.set_precision(parts, 0.5))
        whole = shapely.make_valid(whole.buffer(0.6, join_style='mitre').buffer(-0.6, join_style='mitre').simplify(EASE[kind]))
        polygons = []
        for g in shapely.get_parts(shapely.get_parts(whole)):
            if g.geom_type != 'Polygon' or g.area < 60:
                continue
            rings = [ring(g.exterior, wide)] + [ring(h, wide) for h in g.interiors if shapely.Polygon(h).area > 400]
            if rings[0]:
                polygons.append([r for r in rings if r])
        if not polygons:
            continue
        land_.append([kind, *(words.setdefault(w, len(words)) for w in (what, name, who)), polygons])
        size[kind] += sum(len(r) for p in polygons for r in p)
    path = OUT / f"{region['id']}.json"
    path.write_text(json.dumps({'date': DATE, 'words': list(words), 'land': land_}, ensure_ascii=False, separators=(',', ':')) + '\n')
    return region['id'], path.stat().st_size, dict(size)


def main():
    global SHAPES, FACTS, DATE, TREE
    regions = json.loads((ROOT / 'src/data/regions.json').read_text())
    SHAPES, FACTS, DATE = load()
    TREE = shapely.STRtree(SHAPES)
    OUT.mkdir(exist_ok=True)
    todo = [r for r in regions if not sys.argv[1:] or r['id'] in sys.argv[1:]]
    # Forked workers share the parcels rather than each loading them.
    with concurrent.futures.ProcessPoolExecutor(3, mp_context=__import__('multiprocessing').get_context('fork')) as pool:
        for done in pool.map(bake, todo):
            print(*done, flush=True)


if __name__ == '__main__':
    main()
