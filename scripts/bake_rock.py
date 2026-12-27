"""Builds public/rock/<area>.json, what the ground is made of, from GNS Science's geological map (scripts/rock.py
fetches it).

  pip install numpy shapely
  python scripts/bake_rock.py          # or name areas to bake just those

Each file is {"words": [text], "rocks": [[main, others, unit, age, about, terrane, group, origin, youngest, oldest, [polygon]]]}.
The first eight are places in "words", the ages are in millions of years, and a polygon is a list of encoded rings, as
in the land files: the outside first, then any holes. Neighbours of the same rock are joined, and the lines between
rocks are eased together, so that no gaps open between them.
Data: GNS Science, Geological Map of New Zealand 1:250 000 (4th ed., 2023), CC BY 4.0.
"""
import collections
import concurrent.futures
import json
import math
import multiprocessing
import pathlib
import sys

import numpy as np
import shapely

import rock
from bake_land import M, box, encode

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/rock'
EASE = 40  # metres a line may move. The map was drawn to be read at 1:250 000, where this is a sixth of a millimetre
LEAST = 8000  # square metres: smaller pieces than this are cut away at an area's edge
FIELDS = ('mainrock', 'subrocks', 'mapname', 'geolhist', 'descr', 'terrequiv', 'rockgroup', 'simplename')


def facts(properties):
    text = [' '.join((properties[k] or '').split()) for k in FIELDS]
    if properties['typename'] == 'mass movement unit':
        text[-1] = 'landslide'
    return *text, *(round(properties[k] or 0, 4) for k in ('absmin_ma', 'absmax_ma'))


def ring(line, wide):
    pts = [(round(y / M * 1e4), round(x / wide * 1e4)) for x, y in line.coords]  # to about 10 m
    pts = [p for i, p in enumerate(pts) if i == 0 or p != pts[i - 1]]
    return encode(pts) if len(pts) > 3 else None


def bake(region):
    west, south, east, north = edge = box(region)
    wide = M * math.cos(math.radians((south + north) / 2))
    groups = collections.defaultdict(list)
    for i in TREE.query(shapely.box(*edge)):
        groups[FACTS[i]].append(SHAPES[i])
    keys, shapes = sorted(groups), []
    for k in keys:
        parts = shapely.make_valid(shapely.clip_by_rect(shapely.make_valid(np.array(groups[k], dtype=object)), *edge))
        parts = shapely.get_parts(shapely.get_parts(parts))
        parts = parts[shapely.get_type_id(parts) == 3]
        shapes.append(shapely.union_all(shapely.set_precision(shapely.transform(parts, lambda p: p * (wide, M)), 0.5)))
    some = [i for i, g in enumerate(shapes) if not g.is_empty]
    keys, shapes = [keys[i] for i in some], [shapely.MultiPolygon([p for p in shapely.get_parts(shapes[i]) if p.geom_type == 'Polygon']) for i in some]
    shapes = shapely.coverage_simplify(np.array(shapes, dtype=object), EASE, simplify_boundary=False)
    words, rocks = {'': 0}, []
    for k, whole in zip(keys, shapes):
        polygons = []
        for g in shapely.get_parts(whole):
            if g.geom_type == 'Polygon' and g.area >= LEAST:
                rings = [ring(r, wide) for r in (g.exterior, *g.interiors)]
                if rings[0]:
                    polygons.append([r for r in rings if r])
        if polygons:
            rocks.append([*(words.setdefault(w, len(words)) for w in k[:8]), *k[8:], polygons])
    path = OUT / f"{region['id']}.json"
    path.write_text(json.dumps({'words': list(words), 'rocks': rocks}, ensure_ascii=False, separators=(',', ':')) + '\n')
    return region['id'], path.stat().st_size, len(rocks)


def main():
    global SHAPES, FACTS, TREE
    regions = [r for f in ('regions', 'gaps') for r in json.loads((ROOT / f'src/data/{f}.json').read_text())]
    units = [f for f in rock.fetch() if f['geometry']]
    SHAPES = shapely.from_geojson([json.dumps(f['geometry']) for f in units])
    FACTS = [facts(f['properties']) for f in units]
    TREE = shapely.STRtree(SHAPES)
    OUT.mkdir(exist_ok=True)
    todo = [r for r in regions if not sys.argv[1:] or r['id'] in sys.argv[1:]]
    # Forked workers share the units rather than each loading them.
    with concurrent.futures.ProcessPoolExecutor(3, mp_context=multiprocessing.get_context('fork')) as pool:
        for done in pool.map(bake, todo):
            print(*done, flush=True)


if __name__ == '__main__':
    main()
