"""Works out how high every track goes, from heights every 8 m or so along it, and puts it in public/range/<area>.json.

  pip install numpy pillow
  python scripts/climbs.py            # or name areas to do just those

Run it after bake_tracks.py, which has only the 3D map's heights, about 60 m apart. For every track it writes
"up" and "down" in metres, from its end a to its end b, and "rise", the shape of the ground along it: the distance in
tens of metres and the height in metres of enough points to be within 4 m of the ground, encoded like "line".
src/network.js uses "rise" when a plan leaves a track part of the way along. The sums are those of src/climb.js.

Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ), kept in .cache.
"""
import concurrent.futures as cf
import json
import math
import pathlib
import sys

import numpy as np
from PIL import Image
import io
import threading
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / '.cache'
URL = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png'
ZOOM, STEP, JITTER, CLOSE = 14, 25, 10, 4  # tile zoom, then metres: between looks at the ground, bumps left out, and how true the shape is


def tile(x, y):
    f = CACHE / f'{ZOOM}_{x}_{y}.png'
    if not f.exists():
        with urllib.request.urlopen(URL.format(ZOOM, x, y), timeout=60) as r:
            part = f.with_suffix(f'.{threading.get_ident()}')
            part.write_bytes(r.read())
            part.rename(f)
    a = np.asarray(Image.open(io.BytesIO(f.read_bytes())).convert('RGB')).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def numbers(text):
    out, i, was = [], 0, [0, 0]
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
            was[k] += ~(n >> 1) if n & 1 else n >> 1
        out.append(tuple(was))
    return out


def encode(pairs):
    out, was = [], (0, 0)
    for now in pairs:
        for d in (now[0] - was[0], now[1] - was[1]):
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20:
                out.append(chr((0x20 | (d & 0x1f)) + 63))
                d >>= 5
            out.append(chr(d + 63))
        was = now
    return ''.join(out)


def walk(line):
    """A line as points close together: metres along it, and pixels on the tiles."""
    lat, lon = np.array(numbers(line), float).T / 1e5
    wide = 111320 * np.cos(np.radians(lat[0]))
    far = np.concatenate([[0], np.cumsum(np.hypot(np.diff(lat) * 111320, np.diff(lon) * wide))])
    at = np.unique(np.concatenate([np.linspace(0, far[-1], max(2, round(far[-1] / STEP) + 1)), far]))
    lat, lon = np.interp(at, far, lat), np.interp(at, far, lon)
    n = 2 ** ZOOM * 256
    return at, (lon + 180) / 360 * n - 0.5, (1 - np.arcsinh(np.tan(np.radians(lat))) / math.pi) / 2 * n - 0.5


def simplify(at, h):
    keep, stack = {0, len(h) - 1}, [(0, len(h) - 1)]
    while stack:
        a, b = stack.pop()
        if b - a < 2:
            continue
        off = np.abs(h[a:b + 1] - (h[a] + (h[b] - h[a]) * (at[a:b + 1] - at[a]) / ((at[b] - at[a]) or 1)))
        k = int(off.argmax())
        if off[k] > CLOSE:
            keep.add(a + k)
            stack += [(a, a + k), (a + k, b)]
    return sorted(keep)


def climb(h):
    """The same as gains() in src/climb.js, for the whole line."""
    turns, way, low, high = [0], 0, 0, 0
    for i in range(1, len(h)):
        if way >= 0 and h[i] > h[high]:
            high = i
        if way <= 0 and h[i] < h[low]:
            low = i
        if way == 0 and h[high] - h[low] >= JITTER:
            way = 1 if low < high else -1
            turns.append(min(low, high))
            low = high = max(low, high)
        elif way > 0 and h[high] - h[i] >= JITTER:
            turns.append(high)
            way, low = -1, i
        elif way < 0 and h[i] - h[low] >= JITTER:
            turns.append(low)
            way, high = 1, i
    turns += [high if way > 0 else low if way < 0 else 0, len(h) - 1]
    steps = [h[b] - h[a] for a, b in zip(turns, turns[1:])]
    return sum(s for s in steps if s > 0), -sum(s for s in steps if s < 0)


def main():
    CACHE.mkdir(exist_ok=True)
    for path in sorted((ROOT / 'public/range').glob('*.json')):
        if sys.argv[1:] and path.stem not in sys.argv[1:]:
            continue
        data = json.loads(path.read_text())
        edges = data.get('edges') or []
        if not edges:
            continue
        lines = [walk(e['line']) for e in edges]
        X, Y = (np.concatenate([l[k] for l in lines]) for k in (1, 2))
        need = sorted({(int(x) // 256, int(y) // 256) for dx in (0, 1) for dy in (0, 1) for x, y in zip(X + dx, Y + dy)})
        with cf.ThreadPoolExecutor(24) as pool:
            got = dict(zip(need, pool.map(lambda t: tile(*t), need)))
        number, stack = {k: i for i, k in enumerate(need)}, np.stack([got[k] for k in need])

        def ground(x, y):
            return stack[[number[a, b] for a, b in zip(x // 256, y // 256)], y % 256, x % 256]
        c, r = X.astype(int), Y.astype(int)
        u, v = X - c, Y - r
        H = (ground(c, r) * (1 - u) + ground(c + 1, r) * u) * (1 - v) + (ground(c, r + 1) * (1 - u) + ground(c + 1, r + 1) * u) * v
        was, i, steep = (sum(e['up'] for e in edges), sum(e['down'] for e in edges)), 0, 0
        for e, (at, _, _) in zip(edges, lines):
            h = np.maximum(H[i:i + len(at)], 0)
            i += len(at)
            steep = max(steep, float(np.abs(np.diff(h)).max()))
            pairs = [(round(at[k] / 10), round(float(h[k]))) for k in simplify(at, h)]
            up, down = climb([p[1] for p in pairs])
            e.update(up=up, down=down, rise=encode(pairs))
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
        print(path.stem, len(edges), 'tracks', len(need), 'tiles, up', was[0], '->', sum(e['up'] for e in edges), 'down', was[1], '->', sum(e['down'] for e in edges),
              f'steepest step {steep:.0f} m, {path.stat().st_size // 1024} KB', flush=True)


if __name__ == '__main__':
    main()
