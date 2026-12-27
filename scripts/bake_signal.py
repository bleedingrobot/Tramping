"""Builds public/signal/<area>.json, where a phone is likely to have a signal, worked out from where the cell towers are.

  pip install numba numpy pillow pyarrow pyproj scipy shapely
  python scripts/bake_signal.py <file> 2025-06-30        # the networks' own coverage and the day it is for, see below

A place has a signal if it has a clear line over the ground to a tower: likely within 15 km, possible within 35. On farmland
there is the networks' own coverage to go by as well, which the Commerce Commission publishes. That file marks each parcel of land as
all in or all out, by whether half of it is covered, so it says nothing about a forest park, which is one parcel. It is only
used off conservation land and reserves (from public/land, so run this after bake_land.py).

The Commission's site turns scripts away, so download the 4G file in a browser from
https://www.comcom.govt.nz/regulated-industries/telecommunications/monitoring-the-telecommunications-market/telecommunications-connectivity-map
It is a GeoPackage in NZTM, packed with gzip or zip, or on its own.

How it was checked, on 27 December 2026. On farmland, the networks say they cover this much of the ground with a clear line to a
tower: 96% within 5 km, 93% at 5 to 10, 85% at 10 to 15, 77% at 15 to 20, 68% at 20 to 30, 56% at 30 to 40; and 45% of the ground
with none. In the Tararuas it agrees with every place in https://wtmc.org.nz/newsletter/5-bar-tararua-tramping/: signal on the main range,
Mt Hector and the Jumbo circuit, unreliable at Maungahuka Hut, and none at Totara Flats, Mitre Flats and Waitewaewae.

Each file here is {"date", "step": zoom 12 pixels to a square, "maybe": text, "rows": text}, where maybe holds every square that has
a signal or may have, and rows the likely ones. The text has, for each row of squares, how many runs it has and how long each is, off and
on by turns from off, in the letters of the track files. 0 runs is the row above again.
Data: towers © OpenStreetMap contributors, ODbL 1.0, from Overture Maps' copy. Coverage: Commerce Commission, CC BY 4.0.
Elevation: Terrain Tiles on AWS.
"""
import concurrent.futures as cf
import datetime
import gzip
import io
import json
import math
import pathlib
import re
import shutil
import sqlite3
import sys
import tempfile
import urllib.request
import zipfile

import numba
import numpy as np
import shapely
from PIL import Image, ImageDraw
from pyproj import Transformer
from scipy import ndimage

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/signal'
STEP = 2
WORLD = 256 * 2048  # zoom 11, where a pixel is one square
LIKELY, MAYBE = 15000, 35000  # metres
MAST, EYE = 20, 1.5  # metres above the ground: a tower whose height is not known, and a phone
CRUMB = 4  # squares: patches and gaps smaller than this are left out
BUCKET = 'overturemaps-us-west-2'
ELEVATION = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/11/{}/{}.png'
ENVELOPE = [0, 32, 48, 48, 64]  # bytes of a GeoPackage shape's bounds, by the sort it says it has


def project(lon, lat):
    s = np.sin(np.radians(lat))
    return (lon + 180) / 360 * WORLD, (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD


def ground(x0, y0, x1, y1):
    """Heights in whole metres for these zoom 11 tiles."""
    out = np.zeros(((y1 - y0) * 256, (x1 - x0) * 256), np.int16)

    def get(at):
        for tries in range(3):
            try:
                raw = urllib.request.urlopen(ELEVATION.format(*at), timeout=60).read()
                break
            except OSError:
                if tries == 2:
                    raise
        a = np.asarray(Image.open(io.BytesIO(raw)).convert('RGB')).astype(np.int32)
        a = a[..., 0] * 256 + a[..., 1] - 32768
        return at, np.where((a > 3800) | (a < 0), 0, a)  # the sea, and a few broken readings
    with cf.ThreadPoolExecutor(32) as pool:
        for (x, y), a in pool.map(get, [(x, y) for x in range(x0, x1) for y in range(y0, y1)]):
            out[(y - y0) * 256:(y - y0 + 1) * 256, (x - x0) * 256:(x - x0 + 1) * 256] = a
    return out


def towers(west=166, south=-47.6, east=179, north=-34):
    """(lon, lat, metres high) of every mobile phone tower OpenStreetMap has."""
    import pyarrow.fs as fs
    import pyarrow.parquet as pq
    listing = urllib.request.urlopen(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
    release = max(re.findall(r'release/(\d{4}-[\d.-]+)/', listing))
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')

    def scan(path):
        f = pq.ParquetFile(s3.open_input_file(path))
        at = {f.metadata.schema.column(i).path: i for i in range(f.metadata.num_columns)}
        out = []
        for g in range(f.metadata.num_row_groups):
            s = {k: f.metadata.row_group(g).column(at[f'bbox.{k}']).statistics for k in ('xmin', 'ymin', 'xmax', 'ymax')}
            if s['xmin'].min > east or s['xmax'].max < west or s['ymin'].min > north or s['ymax'].max < south:
                continue
            for r in f.read_row_group(g, columns=['bbox', 'class', 'height']).to_pylist():
                lon, lat = (r['bbox']['xmin'] + r['bbox']['xmax']) / 2, (r['bbox']['ymin'] + r['bbox']['ymax']) / 2
                if r['class'] == 'mobile_phone_tower' and west <= lon <= east and south <= lat <= north:
                    out.append((lon, lat, min(60, max(12, r['height'] or MAST))))
        return out
    files = [x.path for x in s3.get_file_info(fs.FileSelector(f'{BUCKET}/release/{release}/theme=base/type=infrastructure'))]
    with cf.ThreadPoolExecutor(16) as pool:
        return np.array([t for found in pool.map(scan, files) for t in found])


@numba.njit(parallel=True)
def sweep(land, masts, far, eye):
    """For each square, how far off the nearest tower in plain sight is, in tens of metres. masts: (x, y, metres high, metres to a square)."""
    out = np.full(land.shape, 65535, np.uint16)
    h, w = land.shape
    for k in range(len(masts)):
        x, y, high, mpp = masts[k]
        cx, cy = int(x), int(y)
        if cx < 2 or cy < 2 or cx >= w - 2 or cy >= h - 2:
            continue
        top = float(land[cy - 1:cy + 2, cx - 1:cx + 2].max()) + high
        reach = int(far / mpp)
        rays = int(2 * np.pi * reach * 1.3)
        for q in numba.prange(rays):
            dx, dy = np.cos(2 * np.pi * q / rays), np.sin(2 * np.pi * q / rays)
            steepest = -1e9
            for i in range(1, reach + 1):
                px, py = int(x + dx * i), int(y + dy * i)
                if px < 0 or py < 0 or px >= w or py >= h:
                    break
                d = i * mpp
                g = land[py, px] - d * d / 17e6 - top  # the curve of the earth, less what the air bends
                if (g + eye) / d >= steepest and d / 10 < out[py, px]:
                    out[py, px] = np.uint16(d / 10)
                steepest = max(steepest, g / d)
    return out


def unpack(path, into):
    """The GeoPackage inside a download."""
    head = path.open('rb').read(4)
    out = into / 'coverage.gpkg'
    if head[:2] == b'\x1f\x8b':
        with gzip.open(path) as a, out.open('wb') as b:
            shutil.copyfileobj(a, b)
        return unpack(out.rename(into / 'inner'), into)
    if head == b'PK\x03\x04':
        with zipfile.ZipFile(path) as z:
            name = next(n for n in z.namelist() if n.endswith('.gpkg'))
            with z.open(name) as a, out.open('wb') as b:
                shutil.copyfileobj(a, b)
        return out
    return path


def coverage(path):
    """The networks' polygons, each as a list of rings in zoom 11 pixels."""
    db = sqlite3.connect(f'file:{path}?mode=ro', uri=True)
    to_degrees = Transformer.from_crs(2193, 4326, always_xy=True)
    for table, column, srs in db.execute('select table_name, column_name, srs_id from gpkg_geometry_columns').fetchall():
        if srs != 2193:
            sys.exit(f'{table} is in {srs}, not NZTM')
        for (blob,) in db.execute(f'select "{column}" from "{table}" where "{column}" is not null'):
            for p in shapely.get_parts(shapely.get_parts(shapely.from_wkb(blob[8 + ENVELOPE[blob[3] >> 1 & 7]:]))):
                if p.geom_type == 'Polygon':
                    yield [np.stack(project(*to_degrees.transform(*shapely.get_coordinates(r).T)), 1) for r in (p.exterior, *p.interiors)]


def decode(text):
    """An encoded ring of public/land, in zoom 11 pixels."""
    out, i, lat, lon = [], 0, 0, 0
    while i < len(text):
        pair = []
        for _ in range(2):
            n = shift = 0
            while True:
                c = ord(text[i]) - 63
                i += 1
                n |= (c & 31) << shift
                shift += 5
                if c < 32:
                    break
            pair.append(~(n >> 1) if n & 1 else n >> 1)
        lat, lon = lat + pair[0], lon + pair[1]
        out.append((lon / 1e5, lat / 1e5))
    return np.stack(project(*np.array(out).T), 1)


def reserved():
    """Conservation land and reserves, as coverage() gives its polygons."""
    for f in sorted((ROOT / 'public/land').glob('*.json')):
        for kind, _, _, _, polygons in json.loads(f.read_text())['land']:
            if kind in 'cr':
                yield from ([decode(r) for r in p] for p in polygons)


def paint(shape, corner, polygons):
    """The squares whose middle is in any of the polygons."""
    grid = np.zeros(shape, dtype=bool)
    for rings in polygons:
        rings = [r - corner - 0.5 for r in rings]
        l, t = np.maximum(np.floor(rings[0].min(0)).astype(int), 0)
        r, b = np.minimum(np.ceil(rings[0].max(0)).astype(int) + 1, shape[::-1])
        if l >= r or t >= b:
            continue
        patch = Image.new('1', (int(r - l), int(b - t)))
        draw = ImageDraw.Draw(patch)
        for i, ring in enumerate(rings):
            draw.polygon((ring - (l, t)).ravel().tolist(), fill=i == 0)
        grid[t:b, l:r] |= np.asarray(patch)
    return grid


def tidy(grid):
    """Leaves out crumbs, and fills in pinholes."""
    for on in (True, False):
        marks, _ = ndimage.label(grid == on)
        small = np.bincount(marks.ravel()) < CRUMB
        small[0] = False
        grid = np.where(small[marks], not on, grid)
    return grid


def encode(grid):
    out = []

    def add(n):
        while n >= 32:
            out.append(chr((32 | n & 31) + 63))
            n >>= 5
        out.append(chr(n + 63))
    was = None
    for row in grid:
        if was is not None and (row == was).all():
            add(0)
            continue
        ends = [0, *np.flatnonzero(np.diff(row, prepend=False)).tolist(), len(row)]
        add(len(ends) - 1)
        for a, b in zip(ends, ends[1:]):
            add(b - a)
        was = row
    return ''.join(out)


def main():
    path, date = sys.argv[1:]
    areas = [r for f in ('regions', 'gaps') for r in json.loads((ROOT / f'src/data/{f}.json').read_text())]
    x0, y0 = (min(r[k] for r in areas) // 512 - 2 for k in ('x0', 'y0'))
    x1, y1 = (max(r[k] + r[n] for r in areas) // 512 + 3 for k, n in (('x0', 'w'), ('y0', 'h')))
    corner = np.array([x0 * 256, y0 * 256])
    land = ground(x0, y0, x1, y1)
    masts = towers()
    print(len(masts), 'towers', flush=True)
    x, y = project(masts[:, 0], masts[:, 1])
    size = 40075016.686 * np.cos(np.radians(masts[:, 1])) / WORLD
    sight = sweep(land, np.stack([x - corner[0], y - corner[1], masts[:, 2], size], 1), float(MAYBE), EYE)
    with tempfile.TemporaryDirectory() as tmp:
        told = paint(land.shape, corner, coverage(unpack(pathlib.Path(path), pathlib.Path(tmp))))
    told &= ~paint(land.shape, corner, reserved())
    likely, maybe = told | (sight <= LIKELY // 10), told | (sight <= MAYBE // 10)
    OUT.mkdir(exist_ok=True)
    made = datetime.date.today().isoformat()
    for r in areas:
        rows = (r['y0'] + STEP * np.arange(math.ceil(r['h'] / STEP)) + 1) // 2 - corner[1]
        across = (r['x0'] + STEP * np.arange(math.ceil(r['w'] / STEP)) + 1) // 2 - corner[0]
        a, b = (tidy(g[np.ix_(rows, across)]) for g in (likely, maybe))
        out = OUT / f"{r['id']}.json"
        out.write_text(json.dumps({'date': date, 'made': made, 'step': STEP, 'maybe': encode(a | b), 'rows': encode(a)}, separators=(',', ':')) + '\n')
        print(r['id'], out.stat().st_size, f'{a.mean():.0%} likely, {(b & ~a).mean():.0%} possible', flush=True)


if __name__ == '__main__':
    main()
