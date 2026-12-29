"""Puts "creeks" into public/range/<area>.json: a line for each stream that has its name on the 3D map but no line in "streams".

  LINZ_KEY=... python scripts/creeks.py             # after nature/bake.py and waters.py, whose tiles it uses. Name areas to do just those

Without them a name such as Sentry Box Stream lies on the bare ground, and the nearest road or track is taken for the stream.
Each is [lat, lon, then the change to each next point], in 1/10,000 of a degree, from the top to the bottom.
Data: Topo50, LINZ, CC BY 4.0.
"""
import collections
import concurrent.futures as cf
import json
import math
import sys

import mapbox_vector_tile
import numpy as np
from PIL import Image

import bake_tracks as bake
import linz
import waters

UNIT = waters.WORLD / 2 ** waters.Z / waters.TILE  # a tile's units, in metres on the web's square map
SAME = 130  # metres from a line in "streams" that is the same water, as OpenStreetMap and LINZ draw it a little differently
SHORT = 350  # metres: a shorter piece than this is left out, or left in if it is only the end that meets a bigger river
JOIN = 20  # metres between the ends of two pieces of one stream
LOOSE = 14  # metres that a line may be off after points are left out


def metres(lat):
    return UNIT * math.cos(math.radians(lat))


def lines_of(key):
    """{ name: lines } of one tile, in units from the corner of the world's map."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    _, x, y = map(int, key.split('/'))
    out = collections.defaultdict(list)
    layer = mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('water_lines') if data else None
    for f in layer['features'] if layer else []:
        name = waters.tidy(f['properties'].get('name'))
        if name and f['properties'].get('kind') == 'river':
            for line in waters.rings(f['geometry']):
                out[name] += [[(a + x * waters.TILE, b + y * waters.TILE) for a, b in piece] for piece in bake.clip(line)]
    return out


def joined(lines, gap):
    """Runs together the pieces that follow on from each other, the straightest way on where there is a choice."""
    lines = [list(p) for p in lines if len(p) > 1]
    ends = collections.defaultdict(set)
    cell = lambda p: (int(p[0] // gap), int(p[1] // gap))
    for i, p in enumerate(lines):
        for q in (p[0], p[-1]):
            ends[cell(q)].add(i)
    for i in range(len(lines)):
        for _ in range(2):  # on from one end, then from the other
            while lines[i]:
                p = lines[i]
                a, b, (cx, cy) = p[-2], p[-1], cell(p[-1])
                best = None
                for j in {j for dx in (-1, 0, 1) for dy in (-1, 0, 1) for j in ends[cx + dx, cy + dy]}:
                    if j == i or not lines[j]:
                        continue
                    for q in (lines[j], lines[j][::-1]):
                        if math.dist(q[0], b) <= gap:
                            u, v = (b[0] - a[0], b[1] - a[1]), (q[1][0] - q[0][0], q[1][1] - q[0][1])
                            on = (u[0] * v[0] + u[1] * v[1]) / ((math.hypot(*u) * math.hypot(*v)) or 1)
                            if best is None or on > best[0]:
                                best = (on, j, q)
                if not best or best[0] < -0.5:
                    break
                _, j, q = best
                lines[j] = None
                lines[i] = p + (q[1:] if math.dist(q[0], b) < 1 else q)
                ends[cell(lines[i][-1])].add(i)
            if lines[i]:
                lines[i].reverse()
    return [p for p in lines if p]


def fine(p, step):
    out = [p[0]]
    for a, b in zip(p, p[1:]):
        n = max(1, math.ceil(math.dist(a, b) / step))
        out += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
    return out


def size(p):
    return sum(map(math.dist, p, p[1:]))


def missing(p, drawn, m):
    """The stretches of a line that no line already drawn runs along."""
    p = fine(p, 60 / m)
    runs = []
    for q in p:
        near = drawn.near(q, SAME / m) is not None
        if runs and runs[-1][0] == near:
            runs[-1][1].append(q)
        else:
            runs.append([near, ([runs[-1][1][-1]] if runs else []) + [q]])
    # A short stretch beside a bigger river is only where the two meet or cross.
    merged = []
    for near, run in runs:
        near = near and size(run) * m >= SHORT
        if merged and merged[-1][0] == near:
            merged[-1][1] += run[1:]
        else:
            merged.append([near, run])
    return [run for near, run in merged if not near and size(run) * m >= SHORT]


def main():
    named = {r[0] for r in json.loads(waters.OUT.read_text())['rivers']}
    lines = collections.defaultdict(list)
    with cf.ProcessPoolExecutor() as pool:
        for got in pool.map(lines_of, waters.tiles(), chunksize=8):
            for name, l in got.items():
                if name in named:
                    lines[name] += l
    whole = [p for l in lines.values() for p in joined(l, JOIN / metres(-41))]
    boxes = np.array([(min(x for x, _ in p), min(y for _, y in p), max(x for x, _ in p), max(y for _, y in p)) for p in whole])
    k = 2 ** waters.Z * waters.TILE / 2 ** 20  # regions.json counts in pixels of zoom 12
    before = after = 0
    for r in bake.load('regions.json') + bake.load('gaps.json'):
        if sys.argv[1:] and r['id'] not in sys.argv[1:]:
            continue
        path, m = bake.OUT / f"{r['id']}.json", metres(r['lat'])
        data = json.loads(path.read_text())
        x0, y0, w, h = (r[n] * k for n in ('x0', 'y0', 'w', 'h'))
        drawn = []
        for s in data['streams']:
            lat, lon, p = s[1], s[2], []
            for i in range(1, len(s), 2):
                if i > 1:
                    lat, lon = lat + s[i], lon + s[i + 1]
                p.append(place(lat / 1e5, lon / 1e5))
            drawn.append(('', '', p))
        drawn = bake.Finder(drawn, 40)
        rgb = np.asarray(Image.open(bake.ROOT / f"public/terrain/{r['id']}-height.png").convert('RGB')).astype(int)
        high = rgb[..., 0] * 256 + rgb[..., 1]

        def alt(p):
            col, row = (p[0] - x0) / w * (high.shape[1] - 1), (p[1] - y0) / h * (high.shape[0] - 1)
            return high[min(max(round(row), 0), high.shape[0] - 1), min(max(round(col), 0), high.shape[1] - 1)]

        out = []
        for i in np.nonzero((boxes[:, 0] < x0 + w) & (boxes[:, 2] > x0) & (boxes[:, 1] < y0 + h) & (boxes[:, 3] > y0))[0]:
            for piece in inside(whole[i], x0, y0, w, h):
                for run in missing(piece, drawn, m):
                    n = max(1, len(run) // 5)
                    if sum(map(alt, run[:n])) < sum(map(alt, run[-n:])):
                        run.reverse()
                    q = [tuple(round(v * 1e4) for v in latlon(c)) for c in bake.simplify(run, LOOSE / m)]
                    q = [c for j, c in enumerate(q) if not j or c != q[j - 1]]
                    if len(q) > 1:
                        out.append([*q[0], *(v for a, b in zip(q, q[1:]) for v in (b[0] - a[0], b[1] - a[1]))])
        out.sort()
        before += path.stat().st_size
        bake.fill(r, creeks=out)
        after += path.stat().st_size
        print(r['id'], len(data['streams']), 'rivers and', len(out), 'creeks,', sum(len(c) // 2 for c in out), 'points', flush=True)
    print(before // 1024, 'kB before,', after // 1024, 'kB after')


def place(lat, lon):
    s, n = math.sin(math.radians(lat)), 2 ** waters.Z * waters.TILE
    return (lon + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n


def latlon(p):
    n = 2 ** waters.Z * waters.TILE
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * p[1] / n)))), p[0] / n * 360 - 180


def inside(p, x0, y0, w, h):
    """The parts of a line on an area's map."""
    k = bake.EXTENT
    return [[(x0 + a / k * w, y0 + b / k * h) for a, b in piece] for piece in bake.clip([((x - x0) / w * k, (y - y0) / h * k) for x, y in p])]


if __name__ == '__main__':
    main()
