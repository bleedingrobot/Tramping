"""Packs old maps of an area for the slider on the topo map (see src/old.js and src/packs.js).

  python scripts/pack_old.py <area> [<area> ...]     # or --count to see how many tiles that is

Makes a pack for each year, "old-<area>-<year>", beside the area's own (see scripts/pack_topo.py). Zoom 13 covers the
whole crop and zoom 14 follows the huts and tracks. The wider zooms are drawn from zoom 13. Tiles are kept in .cache/old.

The scans are served by one person's site, https://mapspast.org.nz, so they are fetched slowly and the page never
loads them from there. Maps: LINZ and its predecessors, CC BY 3.0 NZ. Scanned by the University of Auckland,
georeferenced by them and MapsPast.
"""
import concurrent.futures as cf
import io
import sys
import threading
import time
import urllib.error
import urllib.request

import numpy as np
from PIL import Image

import pack_topo
from pack_topo import ROOT, load, wanted

CACHE = ROOT / '.cache/old'
SITE = 'https://object-storage.nz-por-1.catalystcloud.io/v1/AUTH_b1d1ad52024f4f1b909bfea0e41fbff8/mapspast/3857'
# Each year's series, best first: a later one fills in where the sheet is missing.
YEARS = {
    1939: ['nzms13-1939'],
    1969: ['nzms1-1969', 'nzms1-1959'],
    1979: ['nzms1-1979'],
    1999: ['nzms260-1999'],
}
PAPER = (239, 232, 214)  # where no sheet was printed, as in src/topo.js
WIDE, FULL, CLOSE = 9, 13, 14
QUALITY = 38
PER_SECOND = 6
lock, next_slot = threading.Lock(), [0.0]


def fetch(series, key):
    """The tile as bytes, empty where the series has none."""
    path = CACHE / series / f'{key}.png'
    if path.exists():
        return path.read_bytes()
    for attempt in range(5):
        with lock:
            slot = next_slot[0] = max(next_slot[0] + 1 / PER_SECOND, time.time())
        time.sleep(max(0, slot - time.time()))
        try:
            with urllib.request.urlopen(f'{SITE}/{series}/{key}.png', timeout=30) as r:
                data = r.read()
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                data = b''
                break
            if e.code not in (429, 500, 502, 503, 504):
                raise
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            pass
        time.sleep(2 ** attempt)
    else:
        raise RuntimeError(f'{series} {key} did not arrive')
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return data


def sheet(year, key):
    """A year's tile, or None where nothing was printed. Pure white is the gap between sheets."""
    out, gap = np.full((256, 256, 3), PAPER, np.uint8), np.ones((256, 256), bool)
    for series in YEARS[year]:
        data = fetch(series, key)
        if data:
            img = np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'))
            blank = (img[..., 3] < 128) | (img[..., :3] == 255).all(-1)
            use = gap & ~blank
            out[use] = img[..., :3][use]
            gap &= blank
        if not gap.any():
            break
    return None if gap.mean() > 0.995 else Image.fromarray(out)


def webp(img):
    out = io.BytesIO()
    img.save(out, 'webp', quality=QUALITY, method=5)
    return out.getvalue()


def draw(year, keys):
    """Every tile of a year as webp, by key: the ones named, and the wider ones over them."""
    out, level = {}, {}
    with cf.ThreadPoolExecutor(4) as pool:
        for key, img in zip(keys, pool.map(lambda k: sheet(year, k), keys)):
            if img:
                out[key] = webp(img)
                z, x, y = map(int, key.split('/'))
                if z == FULL:
                    level[x, y] = img
    for z in range(FULL - 1, WIDE - 1, -1):
        wider = {}
        for (x, y), img in level.items():
            to = wider.setdefault((x >> 1, y >> 1), Image.new('RGB', (256, 256), PAPER))
            to.paste(img.resize((128, 128), Image.LANCZOS), (x % 2 * 128, y % 2 * 128))
        out.update({f'{z}/{x}/{y}': webp(img) for (x, y), img in wider.items()})
        level = wider
    return out


def tiles(region, places):
    k = 2 ** (FULL - 12) / 256
    x0, x1 = int(region['x0'] * k), int((region['x0'] + region['w'] - 1) * k)
    y0, y1 = int(region['y0'] * k), int((region['y0'] + region['h'] - 1) * k)
    whole = [f'{FULL}/{x}/{y}' for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    return whole + [k for k in wanted(region, places) if k.startswith(f'{CLOSE}/')]


def main():
    places, names = load('huts.json') + load('roadends.json'), [a for a in sys.argv[1:] if a != '--count']
    for r in load('regions.json'):
        if r['id'] not in names:
            continue
        keys = tiles(r, [p for p in places if p['region'] == r['id']])
        print(r['id'], len(keys), 'tiles a year', flush=True)
        if '--count' in sys.argv:
            continue
        for year in YEARS:
            drawn = draw(year, keys)
            if drawn:
                pack_topo.pack(f"old-{r['id']}-{year}", sorted(drawn, key=lambda k: tuple(map(int, k.split('/')))), drawn.get)


if __name__ == '__main__':
    main()
