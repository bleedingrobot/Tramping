"""Fetches LINZ Topo50 tiles for each area and packs them for the topo map (see src/packs.js).

  LINZ_KEY=... python scripts/pack_topo.py <area> [<area> ...]     # or --count to see how many tiles that is

Packs only the areas named and leaves the rest, as a repacked area has to be downloaded again by everyone who keeps it.
Bake the tracks first (scripts/bake_tracks.py), as the closest zoom follows them. The four home ranges were packed
with zoom 15 and LINZ's own compression; the others stop at zoom 14, which the page enlarges, and are pressed harder,
so that the whole country fits on a phone.

The key is the free one that https://basemaps.linz.govt.nz gives each visitor.
Maps: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import hashlib
import io
import json
import math
import pathlib
import sys

from PIL import Image

import linz

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/topo'
PART = 8_000_000  # bytes in each file, so a phone that loses its connection loses little
QUALITY = 40  # lines and names stay clear at half the size
NEAR = {13: 10, 14: 4}  # km around huts and road ends; the zooms below cover the whole crop
BESIDE = 1.5  # km either side of a track at zoom 14


def load(name):
    return json.loads((ROOT / 'src/data' / name).read_text())


def tile(lat, lon, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def decode(text):
    """An encoded polyline as [lat, lon] points."""
    out, at, i = [], [0, 0], 0
    while i < len(text):
        for axis in (0, 1):
            n = shift = 0
            while True:
                c = ord(text[i]) - 63
                i += 1
                n |= (c & 31) << shift
                shift += 5
                if c < 32:
                    break
            at[axis] += ~(n >> 1) if n & 1 else n >> 1
        out.append([at[0] / 1e5, at[1] / 1e5])
    return out


def beside(region, z):
    """The tiles within BESIDE of any track."""
    out, reach = set(), BESIDE / (40075 * math.cos(math.radians(region['lat'])) / 2 ** z)
    for e in json.loads((ROOT / f"public/range/{region['id']}.json").read_text())['edges']:
        pts = [tile(lat, lon, z) for lat, lon in decode(e['line'])]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            n = max(1, math.ceil(math.hypot(x1 - x0, y1 - y0) / 0.3))
            for i in range(n + 1):
                x, y = x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n
                out.update((a, b) for a in range(int(x - reach), int(x + reach) + 1) for b in range(int(y - reach), int(y + reach) + 1))
    return out


def wanted(region, places):
    keys = []
    for z in range(9, 15):
        k = 2 ** (z - 12) / 256
        x0, x1 = int(region['x0'] * k), int((region['x0'] + region['w'] - 1) * k)
        y0, y1 = int(region['y0'] * k), int((region['y0'] + region['h'] - 1) * k)
        spots = [(*tile(p['lat'], p['lon'], z), 40075 * math.cos(math.radians(p['lat'])) / 2 ** z) for p in places]
        tracks = beside(region, z) if z == 14 else ()
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if z in NEAR and (x, y) not in tracks and not any(math.hypot(max(x - px, 0, px - x - 1), max(y - py, 0, py - y - 1)) * km <= NEAR[z] for px, py, km in spots):
                    continue
                keys.append(f'{z}/{x}/{y}')
    return keys


def pressed(key):
    data = linz.fetch('topo-raster', key, 'webp')
    if not data:
        return data
    out = io.BytesIO()
    Image.open(io.BytesIO(data)).convert('RGB').save(out, 'webp', quality=QUALITY, method=5)
    return min(data, out.getvalue(), key=len)


def pack(region, names, get=pressed):
    index, parts, buf, digest = {}, [], bytearray(), hashlib.sha256()

    def close():
        (OUT / f'{region}-{len(parts)}.bin').write_bytes(buf)
        parts.append(len(buf))
        buf.clear()

    for old in OUT.glob(f'{region}-[0-9]*.bin'):
        old.unlink()
    with cf.ThreadPoolExecutor(12) as pool:
        for key, data in zip(names, pool.map(get, names)):
            if not data:
                continue
            if len(buf) + len(data) > PART:
                close()
            index[key] = [len(parts), len(buf), len(data)]
            buf += data
            digest.update(data)
    close()
    (OUT / f'{region}.json').write_text(json.dumps(index, separators=(',', ':')))
    info = json.loads((OUT / 'index.json').read_text())
    info['ranges'][region] = {'v': digest.hexdigest()[:12], 'parts': parts}
    (OUT / 'index.json').write_text(json.dumps(info, separators=(',', ':')))
    print(region, len(index), f'{sum(parts) / 1e6:.0f} MB', flush=True)


def main():
    places, names = load('huts.json') + load('roadends.json'), [a for a in sys.argv[1:] if a != '--count']
    for r in load('regions.json'):
        if r['id'] not in names:
            continue
        keys = wanted(r, [p for p in places if p['region'] == r['id']])
        print(r['id'], len(keys), 'tiles', flush=True)
        if '--count' not in sys.argv:
            pack(r['id'], keys)


if __name__ == "__main__":
    main()
