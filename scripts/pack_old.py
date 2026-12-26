"""Packs old maps of an area for the slider on the topo map (see src/old.js and src/packs.js).

  python scripts/pack_old.py <area> [<area> ...]     # or --count to see how many tiles that is
  python scripts/pack_old.py --rest [--count]        # every area but the four home ones, and the sheets between them

Makes a pack for each year, "old-<area>-<year>", beside the area's own (see scripts/pack_topo.py). Zooms 9 to 13
cover the whole crop and zoom 14 follows the huts and tracks. Tiles are kept in .cache/old, so a stopped run carries on.

The home areas each hold all of their crop. The rest are one download for the whole country (src/areas.js), so a tile
that two of them share is only in the first, and only land that today's map has a tile for is looked at.

The scans come from https://mapspast.org.nz, whose owner said yes to this on 25 December 2026 and asked that requests
name the site. Outside the areas packed, the page loads them from there itself (src/old.js).
Maps: LINZ and its predecessors, CC BY 3.0 NZ. Scanned by the University of Auckland, georeferenced by them and MapsPast.
"""
import concurrent.futures as cf
import io
import json
import sys
import threading
import time
import urllib.error
import urllib.request

import numpy as np
from PIL import Image

import pack_topo
from pack_topo import OUT, ROOT, load, wanted

CACHE = ROOT / '.cache/old'
SITE = 'https://object-storage.nz-por-1.catalystcloud.io/v1/AUTH_b1d1ad52024f4f1b909bfea0e41fbff8/mapspast/3857'
# Each year's series, best first: a later one fills in where the sheet is missing.
YEARS = {
    1939: ['nzms13-1939'],
    1969: ['nzms1-1969', 'nzms1-1959'],
    1979: ['nzms1-1979'],
    1999: ['nzms260-1999'],
}
PAPER = (239, 232, 214)  # where no sheet was printed, as in src/style.css
WHITE = 250  # the scans' own paper is never this light, and the gaps are 254 as often as 255
WIDE, CLOSE = 9, 14
QUALITY = 38
PER_SECOND = 40
AGENT = 'tramping.vercel.app old map copier'
lock, next_slot = threading.Lock(), [0.0]


def fetch(series, key, keep=True):
    """The tile as bytes, empty where the series has none."""
    path = CACHE / series / f'{key}.png'
    if path.exists():
        return path.read_bytes()
    for attempt in range(5):
        with lock:
            slot = next_slot[0] = max(next_slot[0] + 1 / PER_SECOND, time.time())
        time.sleep(max(0, slot - time.time()))
        try:
            with urllib.request.urlopen(urllib.request.Request(f'{SITE}/{series}/{key}.png', headers={'User-Agent': AGENT}), timeout=30) as r:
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
    if not keep:
        return data
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(f'.{threading.get_ident()}')
    part.write_bytes(data)
    part.rename(path)
    return data


def sheet(year, key, keep=True):
    """A year's tile, or None where nothing was printed. White is the gap between sheets."""
    out, gap = np.full((256, 256, 3), PAPER, np.uint8), np.ones((256, 256), bool)
    for series in YEARS[year]:
        data = fetch(series, key, keep)
        if data:
            img = np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'))
            blank = (img[..., 3] < 128) | (img[..., :3] >= WHITE).all(-1)
            use = gap & ~blank
            out[use] = img[..., :3][use]
            gap &= blank
        if not gap.any():
            break
    return None if gap.mean() > 0.995 else Image.fromarray(out)


def drawn(year, key, keep=True):
    """A year's tile as webp."""
    img, out = sheet(year, key, keep), io.BytesIO()
    if img:
        img.save(out, 'webp', quality=QUALITY, method=5)
    return out.getvalue()


def tiles(region, places):
    out = []
    for z in range(WIDE, CLOSE):
        k = 2 ** (z - 12) / 256
        x0, x1 = int(region['x0'] * k), int((region['x0'] + region['w'] - 1) * k)
        y0, y1 = int(region['y0'] * k), int((region['y0'] + region['h'] - 1) * k)
        out += [f'{z}/{x}/{y}' for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]
    return out + [k for k in wanted(region, places) if k.startswith(f'{CLOSE}/')]


HOME = ('tararua', 'aorangi', 'ruahine', 'taranaki')


def rest():
    """The tiles of each area and sheet but the home ones, as {id: keys}, each tile once, the wider zooms first."""
    held = lambda name: set(json.loads((OUT / f'{name}.json').read_text()))
    areas, places = load('regions.json') + load('gaps.json'), load('huts.json') + load('roadends.json')
    land = {k for name in [a['id'] for a in areas] + ['nz', 'nz-between'] for k in held(name) if int(k.split('/')[0]) <= 12}
    over = lambda z, x, y: f'{min(z, 12)}/{x >> max(0, z - 12)}/{y >> max(0, z - 12)}'
    mine = lambda a: [p for p in places if p['region'] == a['id']]
    seen = {k for a in areas if a['id'] in HOME for k in tiles(a, mine(a))}
    out = {}
    for a in areas:
        if a['id'] in HOME:
            continue
        keys = tiles(a, mine(a))
        out[a['id']] = [k for k in dict.fromkeys(keys) if k not in seen and over(*map(int, k.split('/'))) in land]
        seen.update(out[a['id']])
    return out


def pack_rest(count):
    """Fetches everything first, into .cache/old/webp, then packs it."""
    areas = rest()
    every = sorted({k for keys in areas.values() for k in keys}, key=lambda k: int(k.split('/')[0]))
    print(len(every), 'tiles a year', flush=True)
    if count:
        return
    at = lambda year, key: CACHE / 'webp' / str(year) / f'{key}.webp'

    def get(year, key):
        path = at(year, key)
        if path.exists():
            return
        z, x, y = map(int, key.split('/'))
        up = at(year, f'{z - 1}/{x >> 1}/{y >> 1}')
        data = b'' if up.exists() and not up.stat().st_size else drawn(year, key, keep=False)  # nothing was printed there
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(f'.{threading.get_ident()}')
        part.write_bytes(data)
        part.rename(path)

    with cf.ThreadPoolExecutor(80) as pool:
        for z in range(WIDE, CLOSE + 1):
            for year in YEARS:
                keys = [k for k in every if k.startswith(f'{z}/')]
                for _ in pool.map(lambda k: get(year, k), keys):
                    pass
                print(z, year, 'fetched', flush=True)
    for name, keys in areas.items():
        for year in YEARS:
            if any(at(year, k).stat().st_size for k in keys):
                pack_topo.pack(f'old-{name}-{year}', keys, lambda key: at(year, key).read_bytes())


def main():
    if '--rest' in sys.argv:
        return pack_rest('--count' in sys.argv)
    places, names = load('huts.json') + load('roadends.json'), [a for a in sys.argv[1:] if a != '--count']
    for r in load('regions.json'):
        if r['id'] not in names:
            continue
        keys = tiles(r, [p for p in places if p['region'] == r['id']])
        print(r['id'], len(keys), 'tiles a year', flush=True)
        if '--count' in sys.argv:
            continue
        for year in YEARS:
            pack_topo.pack(f"old-{r['id']}-{year}", keys, lambda key: drawn(year, key))


if __name__ == '__main__':
    main()
