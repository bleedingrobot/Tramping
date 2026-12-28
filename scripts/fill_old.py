"""Fills the blanks in the old maps from the nearest other year (see src/old.js and scripts/pack_old.py).

  python scripts/fill_old.py            # or --count to see how many tiles that is. Needs numpy, pillow and opencv-python-headless
  python scripts/fill_old.py --gaps     # only the outlines

MapsPast has no sheet of some places for some years, so a year's pack leaves them blank. This keeps those packs as they
are, as remaking them would double their room in the repository, and makes a small one beside them, "old-<area>-fill":
  "<year>/z/x/y"  a tile that a year has only part of, made up from the years in FROM, or one that 1949 has and 1939 doesn't
Where a year has nothing of a tile and another pack has it whole, the page takes it from there, so it isn't in here twice.
"old-nz-fill" has the whole country at zooms 5 to 8, which the packs of the areas don't.
src/data/old-gaps.json has the outline of each filled part, with a place for its label, so none passes for the year chosen.

Run it again after pack_old.py. Tiles are kept in .cache/old, so a stopped run carries on.
"""
import concurrent.futures as cf
import io
import json
import math
import multiprocessing as mp
import sys

import cv2
import numpy as np
from PIL import Image

import pack_old
import pack_topo
from pack_old import CACHE, HOME, PAPER, QUALITY, WHITE, load
from pack_topo import OUT, ROOT

# Where each year is filled from, nearest first, as in src/old.js. 1949 is a series of its own for this only: it isn't one of the years to pick.
FROM = {1939: [1949, 1969, 1979, 1999], 1969: [1979, 1999], 1979: [1999], 1999: [1979]}
SERIES = {**pack_old.YEARS, 1949: ['nzms15-1949']}
X0, Y0, NX, NY = 984, 612, 40, 56  # New Zealand in tiles of zoom 10, where the gaps are measured
LEAST = 0.005  # a smaller share of a tile than this isn't worth filling
WORKERS, EACH = 4, 16
SEA = (208, 231, 244)
MADE = CACHE / 'fill'


def scan(series, key, keep=False):
    """A tile's colours, and where it has any, or None."""
    data = pack_old.fetch(series, key, keep)
    if not data:
        return None
    img = np.asarray(Image.open(io.BytesIO(data)).convert('RGBA'))
    return img[..., :3], (img[..., 3] >= 128) & ~(img[..., :3] >= WHITE).all(-1)


def cover_tile(job):
    got = scan(job[0], f'10/{X0 + job[1]}/{Y0 + job[2]}', keep=True)
    return job, None if got is None else np.packbits(got[1])


def threaded(args):
    job, items = args
    pack_old.PER_SECOND = 40 / WORKERS  # between them they ask no more often than pack_old.py does
    with cf.ThreadPoolExecutor(EACH) as pool:
        return list(pool.map(job, items))


def spread(job, items, size=400):
    """Runs a job on many things, on every core. The order is not kept."""
    cv2.setNumThreads(1)
    with mp.Pool(WORKERS) as pool:
        for some in pool.imap_unordered(threaded, [(job, items[i:i + size]) for i in range(0, len(items), size)]):
            yield from some


def cover():
    """What each year has a map of, as {year: picture at zoom 10}."""
    at = CACHE / 'cover.npz'
    if not at.exists():
        out = {y: np.zeros((NY * 256, NX * 256), bool) for y in SERIES}
        of = {s: y for y, names in SERIES.items() for s in names}
        for (s, x, y), bits in spread(cover_tile, [(s, x, y) for s in of for x in range(NX) for y in range(NY)]):
            if bits is not None:
                out[of[s]][y * 256:y * 256 + 256, x * 256:x * 256 + 256] |= np.unpackbits(bits).astype(bool).reshape(256, 256)
        np.savez_compressed(at, **{str(y): np.packbits(m) for y, m in out.items()})
    kept = np.load(at)
    return {int(y): np.unpackbits(kept[y]).astype(bool).reshape(NY * 256, NX * 256) for y in kept.files}


def land():
    """Where today's map has land, at zoom 10."""
    out, parts = np.zeros((NY * 256, NX * 256), np.uint8), {}
    for key, (part, start, size) in json.loads((OUT / 'nz.json').read_text()).items():
        z, x, y = map(int, key.split('/'))
        if z != 10 or not (0 <= x - X0 < NX and 0 <= y - Y0 < NY):
            continue
        parts.setdefault(part, None)
        parts[part] = parts[part] or (OUT / f'nz-{part}.bin').read_bytes()
        img = np.asarray(Image.open(io.BytesIO(parts[part][start:start + size])).convert('RGB').resize((256, 256))).astype(int)
        out[(y - Y0) * 256:(y - Y0 + 1) * 256, (x - X0) * 256:(x - X0 + 1) * 256] = np.abs(img - SEA).max(-1) > 14
    return cv2.morphologyEx(out, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8)).astype(bool)


def share(mask):
    """A function for how much of a tile is in a mask."""
    total = np.pad(mask.cumsum(0, dtype=np.int64).cumsum(1), ((1, 0), (1, 0)))

    def of(key):
        z, x, y = map(int, key.split('/'))
        wide = 2 ** (18 - z)
        a, b = x * wide - X0 * 256, y * wide - Y0 * 256
        c, d = np.clip([a, a + wide], 0, NX * 256), np.clip([b, b + wide], 0, NY * 256)
        return (total[d[1], c[1]] - total[d[0], c[1]] - total[d[1], c[0]] + total[d[0], c[0]]) / wide ** 2
    return of


def sources(year):
    return [(y, s) for y in [year, *FROM[year]] for s in SERIES[y]]


def make(job):
    """A year's tile with its gaps filled, as webp, kept in .cache/old/fill."""
    year, key, years = job
    path = MADE / str(year) / f'{key}.webp'
    if path.exists():
        return
    out, gap = np.full((256, 256, 3), PAPER, np.uint8), np.ones((256, 256), bool)
    for y, series in sources(year):
        got = scan(series, key) if y in years else None
        if got:
            use = gap & got[1]
            out[use] = got[0][use]
            gap &= ~use
            if not gap.any():
                break
    data = io.BytesIO()
    if gap.mean() < 1 - LEAST:
        Image.fromarray(out).save(data, 'webp', quality=QUALITY, method=5)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data.getvalue())


def wanted(has):
    """The tiles to make, as {area: [(year, key, the years that have some of it)]}."""
    areas, places = {a['id']: a for a in load('regions.json') + load('gaps.json')}, load('huts.json') + load('roadends.json')
    keys = {**{i: pack_old.tiles(areas[i], [p for p in places if p['region'] == i]) for i in HOME}, **pack_old.rest()}
    some = {y: share(m) for y, m in has.items()}
    blank = {y: share(~has[y] & np.logical_or.reduce([has[v] for v in FROM[y]])) for y in FROM}
    out = {}
    for area, list_ in keys.items():
        packs = {y: set(json.loads(p.read_text())) if (p := OUT / f'old-{area}-{y}.json').exists() else set() for y in FROM}
        jobs = []
        for year in FROM:
            for key in list_:
                there = [y for y in [year, *FROM[year]] if some[y](key) > 0]
                if blank[year](key) > LEAST and (key in packs[year] or (year == 1939 and some[1949](key) > LEAST)):
                    jobs.append((year, key, there))
        out[area] = jobs
    wide = [f'8/{x}/{y}' for x in range(X0 // 4, (X0 + NX) // 4) for y in range(Y0 // 4, (Y0 + NY) // 4)]
    out['nz'] = [(year, key, there) for year in FROM for key in wide if (there := [y for y in [year, *FROM[year]] if some[y](key) > 0])]
    return out


def wider(year):
    """Zooms 7 to 5, from the four tiles under each. Returns their keys."""
    keys = []
    for z in (7, 6, 5):
        k = 2 ** (10 - z)
        for x in range(X0 // k, (X0 + NX - 1) // k + 1):
            for y in range(Y0 // k, (Y0 + NY - 1) // k + 1):
                out, any_ = Image.new('RGB', (512, 512), PAPER), False
                for i in range(4):
                    at = MADE / str(year) / f'{z + 1}/{2 * x + i % 2}/{2 * y + i // 2}.webp'
                    if at.exists() and at.stat().st_size:
                        out.paste(Image.open(at), (256 * (i % 2), 256 * (i // 2)))
                        any_ = True
                if any_:
                    path = MADE / str(year) / f'{z}/{x}/{y}.webp'
                    path.parent.mkdir(parents=True, exist_ok=True)
                    out.resize((256, 256), Image.LANCZOS).save(path, 'webp', quality=60, method=5)
                    keys.append(f'{year}/{z}/{x}/{y}')
    return keys


def encode(points):
    """[lat, lon] points as an encoded polyline."""
    out, was = [], (0, 0)
    for now in ([round(v * 1e5) for v in p] for p in points):
        for d in (now[0] - was[0], now[1] - was[1]):
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 32:
                out.append(chr((32 | d & 31) + 63))
                d >>= 5
            out.append(chr(d + 63))
        was = now
    return ''.join(out)


def outline(has):
    """The filled parts, as {year: [[the year it is from, [rings], [lat, lon of its label], km from there to its edge]]}."""
    def where(x, y):
        n = 1024 * 256
        return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y + Y0 * 256) / n)))), (x + X0 * 256) / n * 360 - 180

    ground, out = land(), {}
    near = cv2.dilate(ground.astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (41, 41)))  # no line round open sea: only to about 2 km off the coast
    for year in FROM:
        left, out[year] = ~has[year], []
        for y in FROM[year]:
            part = (left & has[y]).astype(np.uint8) & near
            left &= ~has[y]
            part = cv2.morphologyEx(cv2.morphologyEx(part, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)), cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))  # not the slivers between sheets
            n, names, stats, _ = cv2.connectedComponentsWithStats(part, connectivity=4)
            for i in range(1, n):
                x, t, w, h = stats[i][:4]
                one = (names[t:t + h, x:x + w] == i).astype(np.uint8)
                dry = one & ground[t:t + h, x:x + w]
                if dry.sum() < 600:  # about 8 square km. The rest is sea, or a strip along an edge
                    continue
                one = np.pad(one, 1)
                rings, _ = cv2.findContours(one, cv2.RETR_CCOMP, cv2.CHAIN_APPROX_NONE)
                rings = [r[:, 0] for r in (cv2.approxPolyDP(r, 2, True) for r in rings if cv2.contourArea(r) > 80) if len(r) > 2]
                far = cv2.distanceTransform(np.pad(dry, 1), cv2.DIST_L2, 5) if dry.mean() > 0.02 else cv2.distanceTransform(one, cv2.DIST_L2, 5)
                b, a = np.unravel_index(far.argmax(), far.shape)
                inside = cv2.distanceTransform(one, cv2.DIST_L2, 5)[b, a]
                lat, lon = where(x - 1 + a, t - 1 + b)
                km = inside * 40075 * math.cos(math.radians(lat)) / (1024 * 256)
                out[year].append([y, [encode([where(x - 1 + p + 0.5, t - 1 + q + 0.5) for p, q in r]) for r in rings], [round(lat, 4), round(lon, 4)], round(float(km), 1)])
        print(year, len(out[year]), 'parts filled', flush=True)
    (ROOT / 'src/data/old-gaps.json').write_text(json.dumps(out, separators=(',', ':')) + '\n')


def main():
    has = cover()
    outline(has)
    if '--gaps' in sys.argv:
        return
    jobs = wanted(has)
    every = [j for list_ in jobs.values() for j in list_]
    for year in FROM:
        print(year, sum(j[0] == year for j in every), 'tiles', flush=True)
    if '--count' in sys.argv:
        return
    left = [j for j in every if not (MADE / str(j[0]) / f'{j[1]}.webp').exists()]
    for n, _ in enumerate(spread(make, left, 100), 1):
        if n % 2000 == 0:
            print(n, 'of', len(left), flush=True)
    for area, list_ in jobs.items():
        keys = [f'{year}/{key}' for year, key, _ in list_]
        if area == 'nz':
            keys += [k for year in FROM for k in wider(year)]
        if any((MADE / f'{k}.webp').stat().st_size for k in keys):
            pack_topo.pack(f'old-{area}-fill', keys, lambda k: (MADE / f'{k}.webp').read_bytes())


if __name__ == '__main__':
    main()
