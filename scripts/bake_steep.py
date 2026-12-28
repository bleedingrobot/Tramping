"""Builds public/steep/, how steep the ground is and how high the tracks go, for every area and every sheet in gaps.json.

  pip install numpy scipy pillow
  python scripts/bake_steep.py          # or name areas to bake just those. About 30,000 height tiles (2.5 GB in .cache) the first time

  <id>_0.webp, <id>_1.webp ...  the slope of the ground, one dot to a zoom 12 pixel (about 29 m), as a grey of its degrees divided
             by 3. Each is a strip 1,024 dots high, from the north, so that a phone never has to unpack a large picture in one go
  nz_0.webp ...  the whole country in the same way at an eighth of the detail, for when the map is far out
  <id>.json  {"lines": [text]}, the heights along each line of public/range/<id>.json, in the same order. They are evenly spaced from
             one end to the other, about 25 m apart, in whole metres, each as its step from the one before in the letters of the track lines

Run it after bake_tracks.py and join_tracks.py: a test fails if the lines no longer match.

The slope is taken between dots 14 m apart, lightly smoothed, and then averaged. The heights come from the 20 m contours of the Topo50
maps, so a bluff lower than that is not in them, and anything short and steep comes out gentler than it is.
Elevation: Terrain Tiles on AWS (Mapzen; NZ data from LINZ, CC BY 4.0).
"""
import json
import math
import multiprocessing
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from bake_terrain import ROOT, WORLD, mosaic

OUT = ROOT / 'public/steep'
DEGREES = 3  # to a shade
APART = 25  # metres
STRIP = 1024  # dots
FAR = 8  # zoom 12 pixels to a dot of the whole country
ROOM = 4  # dots past the edge, so that the slope there is right


def decode(text):
    out, i, at = [], 0, [0, 0]
    while i < len(text):
        for k in (0, 1):
            n = shift = 0
            while True:
                c = ord(text[i]) - 63
                i += 1
                n |= (c & 31) << shift
                shift += 5
                if c < 32:
                    break
            at[k] += ~(n >> 1) if n & 1 else n >> 1
        out.append((at[0] / 1e5, at[1] / 1e5))
    return np.array(out)


def encode(numbers):
    out, last = [], 0
    for v in numbers:
        n = (int(v) - last) * 2
        last = int(v)
        n = ~n if n < 0 else n
        while n >= 32:
            out.append(chr((32 | n & 31) + 63))
            n >>= 5
        out.append(chr(n + 63))
    return ''.join(out)


def along(points):
    """Places evenly spaced along a line, as (lat, lon)."""
    d = np.diff(points, axis=0) * [111320, 111320 * math.cos(math.radians(points[0][0]))]
    far = np.concatenate([[0], np.cumsum(np.hypot(*d.T))])
    at = np.linspace(0, far[-1], max(1, round(far[-1] / APART)) + 1)
    return np.stack([np.interp(at, far, points[:, k]) for k in (0, 1)], 1)


def save(name, deg):
    grey, size = (deg / DEGREES).round().astype(np.uint8), 0
    for n in range(math.ceil(len(grey) / STRIP)):
        out = OUT / f'{name}_{n}.webp'
        Image.fromarray(grey[n * STRIP:(n + 1) * STRIP]).save(out, lossless=True, quality=60, method=5)
        size += out.stat().st_size
    return size


def country(areas):
    """Puts the areas together. src/steep.js works out the same corner and size."""
    x0, y0 = (min(r[k] for r in areas) // FAR * FAR for k in ('x0', 'y0'))
    w, h = (math.ceil((max(r[a] + r[b] for r in areas) - c) / FAR) for a, b, c in (('x0', 'w', x0), ('y0', 'h', y0)))
    total, count = np.zeros((h, w), np.float32), np.zeros((h, w), np.float32)
    for r in areas:
        grey = np.vstack([np.asarray(Image.open(OUT / f"{r['id']}_{n}.webp").convert('L')) for n in range(math.ceil(r['h'] / STRIP))])
        l, t = -((x0 - r['x0']) // FAR), -((y0 - r['y0']) // FAR)  # the first whole square inside the area
        cut = grey[t * FAR + y0 - r['y0']:, l * FAR + x0 - r['x0']:]
        b, a = cut.shape[0] // FAR, cut.shape[1] // FAR
        total[t:t + b, l:l + a] += cut[:b * FAR, :a * FAR].reshape(b, FAR, a, FAR).mean((1, 3))
        count[t:t + b, l:l + a] += 1
    return save('nz', total / np.maximum(count, 1) * DEGREES)


def bake(r):
    x0, y0 = r['x0'] * 2 - ROOM, r['y0'] * 2 - ROOM
    z = ndi.gaussian_filter(np.maximum(mosaic(13, x0, y0, r['w'] * 2 + 2 * ROOM, r['h'] * 2 + 2 * ROOM), 0), 0.9)
    gy, gx = np.gradient(z, 40075016.686 * math.cos(math.radians(r['lat'])) / WORLD / 2)
    deg = np.degrees(np.arctan(np.hypot(gx, gy)))[ROOM:-ROOM, ROOM:-ROOM]
    deg = ndi.gaussian_filter(deg.reshape(r['h'], 2, r['w'], 2).mean((1, 3)), 0.5)
    size = save(r['id'], deg)
    lines = []
    for e in json.loads((ROOT / f"public/range/{r['id']}.json").read_text())['edges']:
        lat, lon = along(decode(e['line'])).T
        s = np.sin(np.radians(lat))
        px, py = (lon + 180) / 360 * WORLD * 2 - x0 - 0.5, (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD * 2 - y0 - 0.5
        lines.append(encode(ndi.map_coordinates(z, [py, px], order=1, mode='nearest').round()))
    notes = OUT / f"{r['id']}.json"
    notes.write_text(json.dumps({'lines': lines}, separators=(',', ':')) + '\n')
    return r['id'], size, notes.stat().st_size, [round(float((deg > d).mean()) * 100, 1) for d in (15, 25, 35, 45)]


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    areas = [r for f in ('regions', 'gaps') for r in json.loads((ROOT / f'src/data/{f}.json').read_text())]
    every = areas
    areas = [r for r in areas if not sys.argv[1:] or r['id'] in sys.argv[1:]]
    with multiprocessing.Pool(3) as pool:
        for told in pool.imap_unordered(bake, sorted(areas, key=lambda r: -r['w'] * r['h'])):
            print(*told, flush=True)
    print('nz', country(every))


if __name__ == '__main__':
    main()
