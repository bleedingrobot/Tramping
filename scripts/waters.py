"""Writes src/data/waters.json: the names of rivers, lakes and the sea for the 3D map, and where to write them.

    curl -o gaz.csv https://gazetteer.linz.govt.nz/gaz.csv
    LINZ_KEY=... python scripts/waters.py gaz.csv      # about 500 requests the first time

Needs numpy, shapely and mapbox-vector-tile. Places are in 1/10,000 of a degree.
  rivers  [name, km, lat, lon, turn, lat, lon, turn, ...], the longest first. Each three is a spot where the name can go, the best
          first. From the second on, the place is how far it is from the first. turn is the way the water lies there, in degrees
          clockwise from north, 0 to 179
  lakes   [name, km across, lat, lon, lat, lon, ...], the widest first. The first place is the one furthest from any shore, and the others,
          counted from it, are spread over a lake wide enough to look at a part of
  sea     [name, km across, lat, lon]. The register has no sizes, so these are rough: by hand in SEAS, or by the kind of water
Data: Topo50 and the New Zealand Gazetteer, LINZ, CC BY 4.0.
"""
import collections
import concurrent.futures as cf
import csv
import json
import math
import pathlib
import re
import sys

import mapbox_vector_tile
import numpy as np
from shapely import contains_xy, maximum_inscribed_circle
from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

import linz

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/waters.json'
Z, TILE = 10, 4096  # the widest zoom that has every named stream
WORLD = 40075016.686  # metres around the equator
STEP = 100  # metres between the points a river is measured by
CELL = 1000  # metres: water of one name in cells that touch, or miss by one, is one river
SPOT = 700  # metres of river each way that a name lies along
APART = 2200  # metres between two spots of one river
SHORTEST = 1.5  # km: shorter streams are left out
SMALLEST = 0.12  # km across: so are smaller lakes

# Open water, with a few spots each so that one is in sight along the coast. All placed by hand.
SEAS = [
    ('Tasman Sea / Te Tai-o-Rēhua', 400, [(-35.3, 172.7), (-36.6, 174.0), (-37.9, 174.45), (-39.0, 173.5), (-39.95, 174.6), (-40.5, 172.2), (-41.6, 171.4), (-42.6, 170.6), (-43.4, 169.4), (-44.2, 168.0), (-45.3, 166.6)]),
    ('Pacific Ocean / Te Moana-nui-a-Kiwa', 400, [(-34.8, 173.9), (-36.0, 175.0), (-37.0, 176.2), (-38.4, 178.7), (-39.9, 177.4), (-40.9, 176.6), (-41.6, 175.9), (-42.6, 173.9), (-43.5, 173.3), (-44.4, 171.8), (-45.5, 171.2), (-46.5, 170.1), (-47.1, 168.6)]),
    ('Cook Strait / Te Moana-o-Raukawa', 90, [(-41.25, 174.5), (-41.5, 174.75), (-40.85, 174.75)]),
    ('Foveaux Strait / Te Ara-a-Kiwa', 60, [(-46.65, 168.1), (-46.5, 167.6)]),
    ('Hauraki Gulf / Tīkapa Moana', 70, [(-36.5, 175.1)]),
    ('Bay of Plenty / Te Moana-a-Toi', 100, [(-37.75, 176.9), (-37.55, 176.5)]),
    ('Hawke Bay', 70, [(-39.35, 177.3)]),
    ('South Taranaki Bight', 90, [(-39.95, 174.35)]),
    ('North Taranaki Bight', 90, [(-38.75, 174.3)]),
    ('Karamea Bight', 60, [(-41.45, 171.85)]),
    ('Pegasus Bay', 50, [(-43.3, 172.95)]),
    ('Canterbury Bight', 90, [(-44.1, 172.0)]),
    ('Tasman Bay / Te Tai-o-Aorere', 50, [(-41.0, 173.25)]),
    ('Golden Bay / Mohua', 35, [(-40.68, 172.85)]),
    ('Palliser Bay', 28, [(-41.47, 175.08)]),
    ('Te Waewae Bay', 25, [(-46.27, 167.5)]),
]
BY_HAND = {re.sub(r'\W+', ' ', part.lower()).strip() for name, _, _ in SEAS for part in name.split('/')} | {'cook strait', 'te moana a toi', 'te moana a toitehuatahi', 'kaikoura canyon'}
# Else by the word for it. The first that fits counts.
KINDS = [(r'\b(Gulf|Firth|Bight|Strait)\b', 20), (r'\b(Harbour|Sound|Fiord|Moana|Bay of Islands)\b', 9), (r'\b(Inlet|Estuary|Arm|Passage|Channel|Reach|Lagoon)\b', 4), (r'\b(Bay|Te Whanga)\b', 2.5), (r'', 1.2)]


def tiles():
    """The zoom 10 tiles that the site's own topo maps hold, which are all those with land."""
    return sorted({k for f in (ROOT / 'public/topo').glob('*.json') if isinstance(d := json.loads(f.read_text()), dict) for k in d if k.startswith(f'{Z}/')})


def tidy(name):
    return re.sub(r'\s*/\s*', ' / ', ' '.join((name or '').split()))


def latlon(p):
    """From metres on the web's square map."""
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * p[1] / WORLD)))), p[0] / WORLD * 360 - 180


def true(y):
    """How long a metre of that map is on the ground."""
    return 1 / math.cosh(math.pi * (1 - 2 * y / WORLD))


def rings(g):
    kind, c = g['type'], g['coordinates']
    return {'LineString': lambda: [c], 'MultiLineString': lambda: c, 'Polygon': lambda: c[:1], 'MultiPolygon': lambda: [p[0] for p in c]}.get(kind, list)()


def in_tile(key):
    """The named water of one tile: { name: points along its rivers }, how much river each point stands for, and its lakes' shapes."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    _, x, y = map(int, key.split('/'))
    size = WORLD / 2 ** Z
    rivers, lakes = collections.defaultdict(list), collections.defaultdict(list)
    for layer, box in (mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}) if data else {}).items():
        if layer not in ('water_lines', 'water_polygons'):
            continue
        for f in box['features']:
            name, kind = tidy(f['properties'].get('name')), f['properties'].get('kind')
            if not name:
                continue
            if kind == 'water':
                g = shape(f['geometry']).buffer(0)
                for p in getattr(g, 'geoms', [g]):
                    if isinstance(p, Polygon) and not p.is_empty:
                        lakes[name].append(Polygon([((x + a / TILE) * size, (y + b / TILE) * size) for a, b in p.exterior.coords]))
            elif kind == 'river':
                worth = 1 if layer == 'water_lines' else 0.5  # both banks of a wide river are drawn
                for line in rings(f['geometry']):
                    for a, b in zip(line, line[1:]):
                        a, b = np.array(a, float), np.array(b, float)
                        long = np.hypot(*(b - a)) / TILE * size * true((y + a[1] / TILE) * size)
                        n = max(1, round(long / STEP))
                        for i in range(n):
                            p = a + (b - a) * (i + 0.5) / n
                            if (0 <= p).all() and (p < TILE).all():  # tiles overlap a little
                                rivers[name].append(((x + p[0] / TILE) * size, (y + p[1] / TILE) * size, long / n * worth))
    return rivers, lakes


def parts(points):
    """Tells apart the rivers that share a name."""
    k = 1 / true(points[0][1]) * CELL
    cells = collections.defaultdict(list)
    for p in points:
        cells[int(p[0] // k), int(p[1] // k)].append(p)
    while cells:
        todo, found = [next(iter(cells))], []
        while todo:
            c = todo.pop()
            if c not in cells:
                continue
            found += cells.pop(c)
            todo += [(c[0] + i, c[1] + j) for i in range(-2, 3) for j in range(-2, 3) if (c[0] + i, c[1] + j) in cells]
        yield np.array(found)


def reach(p):
    """About how many km of country a river runs through. A braided one has far more water drawn than that."""
    k = CELL / true(p[:, 1].mean())
    return round(min(p[:, 2].sum() / 1000, len({(x // k, y // k) for x, y, _ in p})))


def spots(p):
    """Where to write a river's name along it: straight stretches first, and near its middle where there is a choice."""
    k = true(p[:, 1].mean())
    xy = p[:, :2] * k
    out = []
    centre = xy.mean(0)
    spread = np.hypot(*(xy - centre).T).max() + 1
    seen = []
    for at in xy[::5]:
        near = xy[np.hypot(*(xy - at).T) < SPOT]
        mid = near.mean(0)
        if len(near) < 5:
            continue
        w, v = np.linalg.eigh(np.cov((near - mid).T))
        bend = math.sqrt(max(w[0], 0) / max(w[1], 1))  # 0 for a straight line
        dx, dy = v[:, 1]
        seen.append((bend + 0.25 * np.hypot(*(at - centre)) / spread, bend, mid if bend < 0.2 else at, round(math.degrees(math.atan2(dx, -dy))) % 180))
    seen.sort(key=lambda s: s[0])
    for _, bend, at, turn in seen:
        if (bend < 0.35 or not out) and all(np.hypot(*(at - b)) > APART for b, _ in out):
            out.append((at, turn))
    return [(*latlon(at / k), turn) for at, turn in out]


def around(p, at, across):
    """More spots for the name of a wide lake, well off the shore and evenly spread."""
    apart = max(1500, across * 1000 / 6) / true(at[1])
    inner = p.buffer(-350 / true(at[1]))
    if across < 2 or inner.is_empty:
        return []
    x0, y0, x1, y1 = inner.bounds
    grid = [(at[0] + i * apart, at[1] + j * apart) for i in range(math.floor((x0 - at[0]) / apart), math.ceil((x1 - at[0]) / apart) + 1) for j in range(math.floor((y0 - at[1]) / apart), math.ceil((y1 - at[1]) / apart) + 1) if i or j]
    return [latlon(g) for g in grid if contains_xy(inner, *g)]


def sea(path):
    out = [[name, km, *at] for name, km, places in SEAS for at in places]
    for r in csv.DictReader(open(path, encoding='utf-8-sig')):
        if r['feat_type'] not in ('Bay', 'Channel', 'Estuary', 'Sea') or re.search('Replaced|Discontinued|Original', r['status']) or not r['crd_latitude']:
            continue
        lat, lon, name = float(r['crd_latitude']), float(r['crd_longitude']), tidy(r['name'])
        if not (-47.6 < lat < -34 and 166 < lon < 179) or any(re.sub(r'\W+', ' ', part.lower()).strip() in BY_HAND for part in name.split('/')):
            continue
        out.append([name, next(km for words, km in KINDS if re.search(words, name)), lat, lon])
    out.sort(key=lambda s: (-s[1], s[0], s[2]))
    kept = []
    for s in out:  # the register has some twice, under an old and a new spelling
        if not any(s[0] == o[0] and abs(s[2] - o[2]) < 0.03 and abs(s[3] - o[3]) < 0.03 for o in kept[-40:]):
            kept.append(s)
    return kept


def main():
    keys = tiles()
    with cf.ThreadPoolExecutor(16) as pool:
        list(pool.map(lambda k: linz.fetch('topographic-v2', k, 'pbf'), keys))
    points, shapes = collections.defaultdict(list), collections.defaultdict(list)
    with cf.ProcessPoolExecutor() as pool:
        for r, l in pool.map(in_tile, keys, chunksize=8):
            for name, p in r.items():
                points[name] += p
            for name, p in l.items():
                shapes[name] += p
    rivers, lakes = [], []
    whole = [(name, p) for name, all_of in points.items() for p in parts(all_of) if p[:, 2].sum() / 1000 >= SHORTEST]
    with cf.ProcessPoolExecutor() as pool:
        for (name, p), found in zip(whole, pool.map(spots, [p for _, p in whole], chunksize=64)):
            if found:
                at = [(round(lat * 1e4), round(lon * 1e4), turn) for lat, lon, turn in found]
                a, b, _ = at[0]
                rivers.append([name, reach(p), *at[0], *(v for lat, lon, turn in at[1:] for v in (lat - a, lon - b, turn))])
    for name, polys in shapes.items():
        g = unary_union([p.buffer(8) for p in polys])
        for p in getattr(g, 'geoms', [g]):
            at = maximum_inscribed_circle(p, tolerance=20).coords[0]
            across = math.sqrt(p.area) * true(at[1]) / 1000
            if across >= SMALLEST:
                lat, lon = latlon(at)
                a, b = round(lat * 1e4), round(lon * 1e4)
                lakes.append([name, round(across, 1), a, b, *(v for y, x in around(p, at, across) for v in (round(y * 1e4) - a, round(x * 1e4) - b))])
    rivers.sort(key=lambda r: (-r[1], r[0], r[2]))
    lakes.sort(key=lambda r: (-r[1], r[0], r[2]))
    coast = [[n, km, round(lat * 1e4), round(lon * 1e4)] for n, km, lat, lon in sea(sys.argv[1])]
    say = lambda rows: ',\n'.join(json.dumps(r, ensure_ascii=False, separators=(',', ':')) for r in rows)
    OUT.write_text(f'{{"rivers":[\n{say(rivers)}\n],"lakes":[\n{say(lakes)}\n],"sea":[\n{say(coast)}\n]}}\n')
    print(len(rivers), 'rivers and streams at', sum((len(r) - 2) // 3 for r in rivers), 'spots,', len(lakes), 'lakes,', len(coast), 'on the coast,', OUT.stat().st_size // 1024, 'kB')


if __name__ == '__main__':
    main()
