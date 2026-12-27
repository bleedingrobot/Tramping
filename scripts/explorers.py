"""Draws the ways of the early explorers and writes src/data/explorers.json.

scripts/explorers.json holds the stories, kept by hand: the places each account names, in order, with `via` for points on the
way to a place. No account draws a line, so this finds the easiest way on foot over the land between them, on the same heights
as the 3D map (public/terrain). It keeps to valley floors and goes round lakes.

    pip install numpy scipy pillow
    python scripts/explorers.py [id ...]    # with ids, only those are drawn again
"""
import json
import math
import pathlib
import sys

import numpy as np
from PIL import Image
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra

ROOT = pathlib.Path(__file__).resolve().parents[1]
OUT = ROOT / 'src/data/explorers.json'
WORLD = 256 * 4096
STEPS = [(0, 1), (1, 0), (1, 1), (1, -1), (1, 2), (2, 1), (1, -2), (2, -1)]
WATER = 12  # how many times harder water is to cross than flat land


def region(name):
    for f in ('regions', 'gaps'):
        for r in json.loads((ROOT / f'src/data/{f}.json').read_text()):
            if r['id'] == name:
                return r
    raise SystemExit(f'No area called {name}')


class Land:
    def __init__(self, name):
        r = self.r = region(name)
        px = np.asarray(Image.open(ROOT / f'public/terrain/{name}-height.png').convert('RGB')).astype(np.float32)
        self.h = px[..., 0] * 256 + px[..., 1]
        self.rows, self.cols = self.h.shape
        self.cell = 40075016.686 * math.cos(math.radians(r['lat'])) / WORLD * r['w'] / (self.cols - 1)

    def spot(self, lat, lon):
        r, s = self.r, math.sin(math.radians(lat))
        x = ((lon + 180) / 360 * WORLD - r['x0']) / r['w'] * (self.cols - 1)
        y = ((0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - r['y0']) / r['h'] * (self.rows - 1)
        if not (0 <= x <= self.cols - 1 and 0 <= y <= self.rows - 1):
            raise SystemExit(f'{lat}, {lon} is off the {r["id"]} map')
        return round(y), round(x)

    def place(self, row, col):
        r = self.r
        y = r['y0'] + row / (self.rows - 1) * r['h']
        x = r['x0'] + col / (self.cols - 1) * r['w']
        return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / WORLD)))), x / WORLD * 360 - 180

    def way(self, a, b):
        """The easiest way between two cells, searched for in a box around them."""
        room = max(25, round(max(abs(a[0] - b[0]), abs(a[1] - b[1])) * 0.6))
        top, left = max(0, min(a[0], b[0]) - room), max(0, min(a[1], b[1]) - room)
        h = self.h[top:max(a[0], b[0]) + room + 1, left:max(a[1], b[1]) + room + 1]
        rows, cols = h.shape
        num = np.arange(rows * cols).reshape(rows, cols)
        # Water is a patch at one height. Real ground hardly ever is.
        pad = np.pad(h, 1, mode='edge')
        around = [pad[1 + i:1 + i + rows, 1 + j:1 + j + cols] for i in (-1, 0, 1) for j in (-1, 0, 1)]
        wet = (np.max(around, 0) == np.min(around, 0)) | (h <= 0)
        i, j, w = [], [], []
        for dr, dc in STEPS:
            c0, c1 = max(0, -dc), cols - max(0, dc)
            p, q = np.s_[:rows - dr, c0:c1], np.s_[dr:, c0 + dc:c1 + dc]
            far = math.hypot(dr, dc) * self.cell
            slope = np.abs(h[q] - h[p]) / far
            cost = far * (1 + 3 * slope + 14 * slope ** 2) * np.where(wet[p] | wet[q], WATER, 1)
            i.append(num[p].ravel()); j.append(num[q].ravel()); w.append(cost.ravel())
        net = coo_matrix((np.concatenate(w), (np.concatenate(i), np.concatenate(j))), shape=(rows * cols,) * 2).tocsr()
        start, end = num[a[0] - top, a[1] - left], num[b[0] - top, b[1] - left]
        _, back = dijkstra(net, directed=False, indices=start, return_predecessors=True)
        path = [end]
        while path[-1] != start:
            path.append(back[path[-1]])
        return [(p // cols + top, p % cols + left) for p in path[::-1]]


def metres(a, b):
    wide = math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * wide) * 111320


def simplify(points, tolerance):
    """Douglas-Peucker, without recursion as some lines have thousands of points."""
    keep, todo = {0, len(points) - 1}, [(0, len(points) - 1)]
    while todo:
        a, b = todo.pop()
        wide = math.cos(math.radians(points[a][0]))
        (ay, ax), (by, bx) = ((p[0] * 111320, p[1] * wide * 111320) for p in (points[a], points[b]))
        long, worst, at = math.hypot(bx - ax, by - ay), tolerance, None
        for i in range(a + 1, b):
            y, x = points[i][0] * 111320, points[i][1] * wide * 111320
            f = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long ** 2)) if long else 0
            off = math.hypot(x - ax - f * (bx - ax), y - ay - f * (by - ay))
            if off > worst:
                worst, at = off, i
        if at:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [points[i] for i in sorted(keep)]


def encode(points):
    out, last = [], (0, 0)
    for p in points:
        now = tuple(round(v * 1e5) for v in p)
        for v in (now[0] - last[0], now[1] - last[1]):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32:
                out.append(chr((v & 31 | 32) + 63))
                v >>= 5
            out.append(chr(v + 63))
        last = now
    return ''.join(out)


def draw(j):
    land, stops, line, km = Land(j['region']), [], [], 0
    last = None
    for s in j['stops']:
        for at in [*s.get('via', []), s['at']]:
            here = land.spot(*at)
            if last and here != last:
                piece = [tuple(land.place(*c)) for c in land.way(last, here)]
                piece = simplify(piece, 25)
                line += piece if not line else piece[1:]
            last = here
        if not line:
            line.append(tuple(land.place(*last)))
        km = sum(metres(a, b) for a, b in zip(line, line[1:])) / 1000
        stops.append({**{k: v for k, v in s.items() if k != 'via'}, 'at': [round(v, 5) for v in line[-1]], 'km': round(km, 2)})
    print(f'{j["id"]:20} {km:6.1f} km  {len(line)} points')
    return {**j, 'km': round(km, 1), 'stops': stops, 'line': encode(line)}


if __name__ == '__main__':
    kept = {j['id']: j for j in json.loads(OUT.read_text())} if OUT.exists() else {}
    want = sys.argv[1:]
    out = [kept[j['id']] if want and j['id'] not in want and j['id'] in kept else draw(j) for j in json.loads((ROOT / 'scripts/explorers.json').read_text())]
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')) + '\n')
