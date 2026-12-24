"""Builds the tracks and main roads of the sheets in src/data/gaps.json, the land that lies in no hut area.

  LINZ_KEY=... python scripts/bake_gaps.py          # after bake_terrain.py, or name sheets to bake just those

Fills in public/range/<sheet>.json in the form that bake_tracks.py and bake_roads.py give the areas, but simpler, as
nothing is planned there: "edges" are LINZ's and DOC's walking tracks, with no places or road ends on them, and
"access" has the highways and the longer sealed two-lane roads, to show where you are.
Data: LINZ, CC BY 4.0, and the Department of Conservation, CC BY.
"""
import collections
import concurrent.futures as cf
import math
import sys

import mapbox_vector_tile

import bake_tracks as bake
import doc
import linz
import osm
import roads as roadnet

LONG = 3000  # metres of one road worth showing, which leaves out the streets of towns


def big_roads(region):
    """{name: pieces} for the highways and sealed roads with two lanes or more."""
    k = 2 ** (bake.Z - 12) / 256
    keys = [(x, y) for x in range(int(region['x0'] * k), int((region['x0'] + region['w'] - 1) * k) + 1)
            for y in range(int(region['y0'] * k), int((region['y0'] + region['h'] - 1) * k) + 1)]
    with cf.ThreadPoolExecutor(12) as pool:
        raw = list(pool.map(lambda t: linz.fetch('topographic-v2', f'{bake.Z}/{t[0]}/{t[1]}', 'pbf'), keys))
    out = collections.defaultdict(list)
    for (x, y), data in zip(keys, raw):
        layer = mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('streets') if data else None
        for f in layer['features'] if layer else []:
            p, g = f['properties'], f['geometry']
            if p.get('kind') not in ('secondary', 'primary', 'motorway') or p.get('status') == 'closed' or not (p.get('ref') or p.get('surface') == 'sealed' and int(p.get('lane_count') or 0) > 1):
                continue
            for part in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']:
                out[f"SH {p['ref']}" if p.get('ref') else p.get('name', '')] += [[(px + x * bake.EXTENT, py + y * bake.EXTENT) for px, py in piece] for piece in bake.clip(part)]
    return out


def chained(pieces):
    """Runs together the pieces that follow on from each other."""
    at = lambda p: (round(p[0]), round(p[1]))
    ends = collections.defaultdict(list)
    for i, p in enumerate(pieces):
        ends[at(p[0])].append(i)
        ends[at(p[-1])].append(i)
    left, out = set(range(len(pieces))), []
    while left:
        line = pieces[left.pop()]
        for _ in range(2):
            while True:
                n = next((i for i in ends[at(line[-1])] if i in left), None)
                if n is None:
                    break
                left.discard(n)
                p = pieces[n]
                line = line + (p if at(p[0]) == at(line[-1]) else p[::-1])[1:]
            line = line[::-1]
        out.append(line)
    return out


def main():
    sheets = [r for r in bake.load('gaps.json') if not sys.argv[1:] or r['id'] in sys.argv[1:]]
    boxes = {}
    for r in sheets:
        bake.aim(r)
        boxes[r['id']] = bake.box(r)
    official = doc.fetch(boxes)
    for region in sheets:
        bake.aim(region)
        (lines, roads), height = bake.read_lines(region), bake.heights(region)
        roads = roadnet.linked(roads, region)
        listed = [{**p, 'points': [bake.unit(lat, lon) for lon, lat in p['points']]} for p in official[region['id']]]
        lines = bake.walked_on(lines, [('', p['name'], p['points']) for p in listed if p['kind'] != 'closed'])
        for kind in ('track', 'route', 'closed'):
            lines += osm.extra([p for p in listed if p['kind'] == kind], bake.Finder(lines), bake.Finder(roads), 1 / bake.UNIT, kind)
        edges, _, _ = bake.network(lines, roads, {}, [], [])
        out, km = [], collections.Counter()
        for a, b, kind, name, pts in edges:
            up, down = bake.climb(pts, height)
            peak, kind = max(pts, key=height), 'vehicle' if kind == 'drive' else kind
            far = sum(math.dist(p, q) for p, q in zip(pts, pts[1:])) * bake.UNIT / 1000
            km[kind] += far
            out.append({'a': a, 'b': b, 'kind': kind, 'name': name, 'km': round(far, 2), 'up': up, 'down': down, 'top': [round(v, 4) for v in bake.latlon(peak)] + [round(height(peak))],
                        'line': bake.encode([bake.latlon(p) for p in bake.simplify(pts, 6 / bake.UNIT)])})
        tarmac = []
        for name, pieces in big_roads(region).items():
            for line in chained(pieces):
                if name.startswith('SH ') or sum(math.dist(p, q) for p, q in zip(line, line[1:])) * bake.UNIT > LONG:
                    tarmac.append({'surface': 'sealed', 'line': bake.encode([bake.latlon(p) for p in bake.simplify(line, 15 / bake.UNIT)])})
        size = bake.fill(region, places={}, edges=out, roads={}, access={'lines': tarmac, 'ends': {}})
        print(region['id'], len(out), 'edges,', {k: round(v) for k, v in km.items()}, 'km,', len(tarmac), f'roads, {size // 1024} KB', flush=True)


if __name__ == '__main__':
    main()
