"""Fetches LINZ Topo50 tiles for the four ranges and packs them for the topo map (see src/packs.js).

  LINZ_KEY=... python scripts/pack_topo.py [out folder]

The key is the free one that https://basemaps.linz.govt.nz gives each visitor.
Maps: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import hashlib
import json
import math
import pathlib
import sys

import linz

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'public/topo'
PART = 8_000_000  # bytes in each file, so a phone that loses its connection loses little
NEAR = {14: 8, 15: 5.5}  # km around huts and road ends; the zooms below cover the whole crop


def load(name):
    return json.loads((ROOT / 'src/data' / name).read_text())


def tile(lat, lon, z):
    n = 2 ** z
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def wanted(region, places):
    keys = []
    for z in range(9, 16):
        k = 2 ** (z - 12) / 256
        x0, x1 = int(region['x0'] * k), int((region['x0'] + region['w'] - 1) * k)
        y0, y1 = int(region['y0'] * k), int((region['y0'] + region['h'] - 1) * k)
        spots = [(*tile(p['lat'], p['lon'], z), 40075 * math.cos(math.radians(p['lat'])) / 2 ** z) for p in places]
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                if z in NEAR and not any(math.hypot(max(x - px, 0, px - x - 1), max(y - py, 0, py - y - 1)) * km <= NEAR[z] for px, py, km in spots):
                    continue
                keys.append(f'{z}/{x}/{y}')
    return keys


def main():
    places = load('huts.json') + load('roadends.json')
    plan = {r['id']: wanted(r, [p for p in places if p['region'] == r['id']]) for r in load('regions.json')}
    keys = [k for v in plan.values() for k in v]
    print({k: len(v) for k, v in plan.items()}, len(keys), 'tiles', flush=True)
    if '--count' in sys.argv:
        return
    with cf.ThreadPoolExecutor(12) as pool:
        for i, _ in enumerate(pool.map(lambda k: linz.fetch('topo-raster', k, 'webp'), keys)):
            if i % 500 == 0:
                print(i, flush=True)

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.iterdir():
        old.unlink()
    info, digest = {'ranges': {}}, hashlib.sha256()
    for region, names in plan.items():
        index, parts, buf = {}, [], bytearray()

        def close():
            (OUT / f'{region}-{len(parts)}.bin').write_bytes(buf)
            parts.append(len(buf))
            buf.clear()

        for key in names:
            data = linz.fetch('topo-raster', key, 'webp')
            if not data:
                continue
            if len(buf) + len(data) > PART:
                close()
            index[key] = [len(parts), len(buf), len(data)]
            buf += data
            digest.update(data)
        close()
        (OUT / f'{region}.json').write_text(json.dumps(index, separators=(',', ':')))
        info['ranges'][region] = {'parts': parts}
        print(region, len(index), f'{sum(parts) / 1e6:.0f} MB', flush=True)
    info['version'] = digest.hexdigest()[:12]
    (OUT / 'index.json').write_text(json.dumps(info, separators=(',', ':')))


if __name__ == "__main__":
    main()
