"""Builds public/ice/, how thick the ice was about 20,000 years ago, when the last ice age was at its coldest.

  pip install numba numpy pillow pyproj scipy
  python scripts/bake_ice.py lgm_thick.tif

Three sources, as nobody has mapped the whole country in one go:
- The South Island: the published model of William James and others (2019), "A geomorphology based reconstruction of ice
  volume distribution at the Last Glacial Maximum across the Southern Alps of New Zealand", https://doi.org/10.17632/78djdtkpgv.1,
  CC BY 4.0. The site turns scripts away, so download lgm_thick.tif (113 MB) in a browser. Without it only the North Island is made.
- Ruapehu and Tongariro: worked out here. Snow gathers above a line and melts below it, and the ice flows downhill under its own weight
  until the two balance. The line is at 1,550 m, in the middle of the 1,500 to 1,600 m that McArthur and Shepherd (1990) found and inside
  the 1,380 to 1,660 m of Eaves and others (2016, https://doi.org/10.5194/cp-12-943-2016). With it the ice ends at about 1,100 to 1,200 m,
  as the moraines do. Ngāuruhoe is only about 7,000 years old, so its cone is taken off the ground first.
- The Tararua Range: the two small glaciers that Brook and Kirkbride (2018, https://discovery.dundee.ac.uk/en/publications/reconstruction-and-paleoclimatic-significance-of-late-quaternary-/) worked out, of
  0.45 square kilometres at the head of Park Valley and 0.18 beside Mt Aston. Their outlines here are drawn from those sizes
  and the shape of the ground, not copied from the paper.

Each <area>.png covers that area's map edge to edge, and nz.png the grid of src/data/beyond.json. A dot is the square root of the metres of ice,
times 6, so that thin ice keeps its detail. src/data/ice.json lists the areas that had any.
Elevation: Terrain Tiles on AWS.
"""
import json
import math
import sys

import numba
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from bake_terrain import CACHE, ROOT, mix, mosaic, smooth

OUT = ROOT / 'public/ice'
STEP = 4  # zoom 12 pixels to a dot
FINE = {'tararua': 1}  # small glaciers need more
LEAST = 8  # metres: thinner ice is left out
WORLD = 256 * 4096


def pixel(lat, lon):
    s = np.sin(np.radians(lat))
    return (np.asarray(lon) + 180) / 360 * WORLD, (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD


def place(x, y):
    return np.degrees(np.arctan(np.sinh(math.pi * (1 - 2 * y / WORLD)))), x / WORLD * 360 - 180


def metres(lat):
    return 40075016.686 * math.cos(math.radians(lat)) / WORLD


@numba.njit(fastmath=True)
def flow(bed, dx, line, years, melt=0.008, most=2.0):
    """Ice that has settled on a bed: the shallow ice equation, with snow above `line` and melt below it. Metres and years."""
    ny, nx = bed.shape
    ice, spread, t = np.zeros((ny, nx)), np.zeros((ny, nx)), 0.0
    soft = 8 * 1e-16 / 5 * (910 * 9.81) ** 3
    while t < years:
        top = bed + ice
        fastest = 1e-9
        for j in range(ny - 1):
            for i in range(nx - 1):
                gx = (top[j, i + 1] - top[j, i] + top[j + 1, i + 1] - top[j + 1, i]) / (2 * dx)
                gy = (top[j + 1, i] - top[j, i] + top[j + 1, i + 1] - top[j, i + 1]) / (2 * dx)
                h = (ice[j, i] + ice[j, i + 1] + ice[j + 1, i] + ice[j + 1, i + 1]) / 4
                spread[j, i] = soft * h ** 5 * (gx * gx + gy * gy)
                fastest = max(fastest, spread[j, i])
        dt = min(1.0, 0.2 * dx * dx / fastest)
        for j in range(1, ny - 1):
            for i in range(1, nx - 1):
                e, w = (spread[j - 1, i] + spread[j, i]) / 2, (spread[j - 1, i - 1] + spread[j, i - 1]) / 2
                n, s = (spread[j - 1, i - 1] + spread[j - 1, i]) / 2, (spread[j, i - 1] + spread[j, i]) / 2
                z = top[j, i]
                moved = (e * (top[j, i + 1] - z) - w * (z - top[j, i - 1]) + s * (top[j + 1, i] - z) - n * (z - top[j - 1, i])) / (dx * dx)
                ice[j, i] = max(0.0, ice[j, i] + dt * (moved + min(most, melt * (z - line))))
        t += dt
    return ice


def volcanoes():
    """(ice, left, top, step) for Ruapehu and Tongariro."""
    (x0, y0), (x1, y1) = (map(int, pixel(*p)) for p in ((-39.04, 175.42), (-39.40, 175.80)))
    w, h = (x1 - x0) // STEP * STEP, (y1 - y0) // STEP * STEP
    ground = mosaic(12, x0, y0, w, h).reshape(h // STEP, STEP, w // STEP, STEP).mean((1, 3)).astype(float)
    dx = metres(-39.22) * STEP
    cx, cy = pixel(-39.1569, 175.6321)
    yy, xx = np.mgrid[:ground.shape[0], :ground.shape[1]]
    off = np.hypot(xx - (cx - x0) / STEP, yy - (cy - y0) / STEP) * dx
    bed = np.where(off < 1500, np.minimum(ground, 1650), ground)
    bed = ndi.gaussian_filter(bed, 0.6)
    ice = flow(bed, dx, 1550, 400)
    return np.maximum(0, bed + ice - ground) * (ice > LEAST), x0, y0, STEP


def valley(way, wide, thick):
    """(ice, left, top, step) for a small glacier. `way` is its middle, from its end to its head, as (lat, lon)."""
    px, py = pixel(*np.array(way).T)
    x0, y0, x1, y1 = int(px.min()) - 24, int(py.min()) - 24, int(px.max()) + 24, int(py.max()) + 24
    fine = 4  # dots to a zoom 12 pixel, while it is worked out
    ground = ndi.gaussian_filter(mosaic(14, x0 * fine, y0 * fine, (x1 - x0) * fine, (y1 - y0) * fine), 1.5)
    m = metres(way[0][0])
    yy, xx = np.mgrid[:ground.shape[0], :ground.shape[1]] / fine
    line = [(np.interp(t, range(len(px)), px) - x0, np.interp(t, range(len(px)), py) - y0) for t in np.linspace(0, len(px) - 1, 120)]
    away = np.stack([np.hypot(xx - x, yy - y) for x, y in line])
    near = away.argmin(0)
    bed = np.array([ground[int(y * fine), int(x * fine)] for x, y in line])
    bed = np.maximum.accumulate(ndi.gaussian_filter1d(bed, 4))
    along = np.linspace(0, 1, len(line))
    top = bed + thick * np.sqrt(np.clip(np.minimum(along / 0.35, (1.06 - along) / 0.3), 0, 1))
    ice = np.clip(top[near] - ground, 0, thick * 1.5) * (away.min(0) * m < wide)
    ice = ndi.gaussian_filter(ice, 2)
    ice[ice < 4] = 0
    print(f'  {(ice > 0).sum() * (m / fine) ** 2 / 1e6:.2f} square km, {ice.max():.0f} m')
    return ice, x0, y0, 1 / fine


def alps(path):
    """A sampler for the published map: metres of ice at zoom 12 pixels."""
    from pyproj import Transformer
    Image.MAX_IMAGE_PIXELS = None
    dx, _, _, dy, west, north = map(float, path.with_suffix('.tfw').read_text().split()) if path.with_suffix('.tfw').exists() else tags(path)
    a = np.asarray(Image.open(path)).astype(np.float32)
    a[~np.isfinite(a) | (a < 0) | (a > 5000)] = 0
    shrink = max(1, round(60 / dx))
    h, w = (n // shrink * shrink for n in a.shape)
    a = a[:h, :w].reshape(h // shrink, shrink, w // shrink, shrink).mean((1, 3))
    a = ndi.gaussian_filter(a, 60 / (dx * shrink))
    turn = Transformer.from_crs(4326, 2193, always_xy=True)

    def at(x, y):
        lat, lon = place(x, y)
        e, n = turn.transform(lon, lat)
        return ndi.map_coordinates(a, [(n - north) / (dy * shrink), (e - west) / (dx * shrink)], order=1, cval=0)
    return at


def tags(path):
    t = Image.open(path).tag_v2
    size, tie = t[33550], t[33922]
    return size[0], 0, 0, -size[1], tie[3] + size[0] / 2, tie[4] - size[1] / 2


def picture(alps_ice, patches):
    """public/art/ice-age.webp: the country with the sea 120 m lower, for the Ice Age page."""
    k = 5  # zoom 7 pixels to zoom 12 ones, as a power of two
    (x0, y0), (x1, y1) = (tuple(int(v) >> k for v in pixel(*p)) for p in ((-33.6, 165.4), (-48.2, 179.6)))
    w, h = x1 - x0, y1 - y0
    z = mosaic(7, x0, y0, w, h)
    x, y = np.meshgrid((np.arange(w) + x0 + 0.5) * 2 ** k, (np.arange(h) + y0 + 0.5) * 2 ** k)
    lat = np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * y[:, :1] / WORLD))))
    ice = alps_ice(x, y)
    for a, l, t, step in patches:
        ice = np.maximum(ice, ndi.map_coordinates(a, [(y - t) / step - 0.5, (x - l) / step - 0.5], order=1, cval=0))
    was, now = (ndi.gaussian_filter((z > level).astype(np.float32), 0.7) for level in (-120, 0.5))
    top = np.maximum(z, -120) + ice
    gy, gx = np.gradient(ndi.gaussian_filter(top, 0.7) * 3.4, 900)
    norm = np.sqrt(gx * gx + gy * gy + 1)
    sun = np.clip((-gx * 0.8 + gy * 0.43 + 0.42) / norm, 0, 1)
    line = np.interp(-lat, [39.3, 40.85, 44, 47], [1550, 1270, 900, 700])
    col = np.broadcast_to(np.array([196, 164, 96], np.float32), (h, w, 3)).copy()
    col = mix(col, [104, 122, 70], smooth(lat, -37.6, -36.4) * np.ones((1, w)))
    col = mix(col, [150, 122, 78], smooth(top, 250, 900))
    col = mix(col, [240, 240, 240], smooth(top, line - 260, line + 150))
    col = col * ((0.5 / norm)[..., None] * np.array([.86, .98, 1.08]) + (sun * 1.25)[..., None] * np.array([1.16, .98, .74]))
    cold = np.array([226, 240, 250]) * ((0.62 / norm)[..., None] * np.array([.84, .96, 1.08]) + (sun * 1.0)[..., None] * np.array([1.05, 1, .92]))
    col = mix(col, cold, smooth(ndi.gaussian_filter(ice, 0.5), 5, 40))
    sea = mix(np.broadcast_to(np.array([58, 120, 128], np.float32), (h, w, 3)).copy(), [22, 62, 78], smooth(-z, 150, 1500))
    col = mix(sea, col, was)
    shore = np.clip(1 - np.abs(now - 0.5) * 2.6, 0, 1) * (ice < 5)
    col = mix(col, [60, 40, 22], shore * 0.75)
    Image.fromarray(np.clip(col, 0, 255).round().astype(np.uint8)).resize((w * 3 // 4, h * 3 // 4), Image.LANCZOS).save(ROOT / 'public/art/ice-age.webp', quality=82, method=6)
    print('ice-age.webp', w * 3 // 4, h * 3 // 4)


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(exist_ok=True)
    patches = [volcanoes(),
               valley([(-40.7692, 175.4240), (-40.7665, 175.4262), (-40.7641, 175.4285), (-40.7628, 175.4296)], 225, 45),
               valley([(-40.9722, 175.2668), (-40.9708, 175.2645), (-40.9697, 175.2625)], 175, 30)]
    model = alps(__import__('pathlib').Path(sys.argv[1])) if len(sys.argv) > 1 else None

    def sheet(x0, y0, w, h, cols, rows):
        x, y = np.meshgrid(x0 + np.linspace(0, w, cols), y0 + np.linspace(0, h, rows))
        ice = model(x, y) if model and place(x0, y0 + h)[0] < -40.3 else np.zeros(x.shape, np.float32)
        for a, l, t, step in patches:
            ice = np.maximum(ice, ndi.map_coordinates(a, [(y - t) / step - 0.5, (x - l) / step - 0.5], order=1, cval=0))
        return np.where(ice < 4, 0, ice)

    def save(name, ice):
        Image.fromarray(np.clip(np.sqrt(ice) * 6, 0, 255).round().astype(np.uint8)).save(OUT / f'{name}.png', optimize=True)

    found = []
    for r in [r for f in ('regions', 'gaps') for r in json.loads((ROOT / f'src/data/{f}.json').read_text())]:
        step = FINE.get(r['id'], STEP)
        ice = sheet(r['x0'], r['y0'], r['w'], r['h'], r['w'] // step + 1, r['h'] // step + 1)
        (OUT / f"{r['id']}.png").unlink(missing_ok=True)
        if (ice > 0).sum() * (metres(r['lat']) * step) ** 2 > 5e4:
            save(r['id'], ice)
            found.append(r['id'])
            print(r['id'], ice.shape, f'{ice.max():.0f} m', (OUT / f"{r['id']}.png").stat().st_size, flush=True)
    b = json.loads((ROOT / 'src/data/beyond.json').read_text())
    save('nz', sheet(b['x0'] * 4, b['y0'] * 4, b['cols'] * b['side'] * 4, b['rows'] * b['side'] * 4, b['cols'] * b['side'] // 4 + 1, b['rows'] * b['side'] // 4 + 1))
    picture(model or (lambda x, y: np.zeros(x.shape, np.float32)), patches)
    (ROOT / 'src/data/ice.json').write_text(json.dumps({'areas': found, 'alps': bool(model)}) + '\n')


if __name__ == '__main__':
    main()
