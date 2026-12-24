"""Bake the 3D terrain for each range into public/terrain/.

For every region in src/data/regions.json this writes
  <id>-height.png  heights in metres, (R << 8 | G), one sample per two map pixels
  <id>-dawn.webp   ground colour with dawn light, shadows and rivers painted in
  <id>-swiss.webp  the same with blue-green shade and valley mist
  <id>-plain.webp  the ground colour alone, for the moving sun to light
  <id>-slope.webp  which way the ground faces (R east, G south) and how open it is (B)
  <id>-*2.webp     again at twice the detail, for larger screens (not plain)
and fills in each hut's altitude in src/data/huts.json.

Needs: pip install numpy scipy pillow
Elevation: Terrain Tiles on AWS (Mapzen; NZ data from LINZ).
"""
import concurrent.futures as cf
import heapq
import io
import json
import math
import pathlib
import sys
import urllib.request

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as ndi

ROOT = pathlib.Path(__file__).resolve().parent.parent
CACHE = ROOT / ".cache"
OUT = ROOT / "public/terrain"
URL = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{}/{}/{}.png"
WORLD = 256 * 4096  # zoom 12, the units used in regions.json
HAZE = np.array([233, 211, 180], float)  # matches --haze in the page


def tile(zoom, x, y):
    f = CACHE / f"{zoom}_{x}_{y}.png"
    if not f.exists():
        with urllib.request.urlopen(URL.format(zoom, x, y), timeout=60) as r:
            f.write_bytes(r.read())
    a = np.asarray(Image.open(io.BytesIO(f.read_bytes())).convert("RGB")).astype(np.float32)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def mosaic(zoom, x0, y0, w, h):
    tx0, ty0, tx1, ty1 = x0 // 256, y0 // 256, (x0 + w - 1) // 256, (y0 + h - 1) // 256
    big = np.zeros(((ty1 - ty0 + 1) * 256, (tx1 - tx0 + 1) * 256), np.float32)
    jobs = [(x, y) for x in range(tx0, tx1 + 1) for y in range(ty0, ty1 + 1)]
    with cf.ThreadPoolExecutor(12) as ex:
        for (x, y), t in zip(jobs, ex.map(lambda j: tile(zoom, *j), jobs)):
            big[(y - ty0) * 256:(y - ty0 + 1) * 256, (x - tx0) * 256:(x - tx0 + 1) * 256] = t
    ox, oy = x0 - tx0 * 256, y0 - ty0 * 256
    return big[oy:oy + h, ox:ox + w]


def drainage(z):
    """Priority-flood from the edges; returns downstream cell and upstream area."""
    h, w = z.shape
    flat = z.ravel().tolist()
    n = h * w
    down = [-1] * n
    seen = bytearray(n)
    heap = []
    for i in range(n):
        r, c = divmod(i, w)
        if r in (0, h - 1) or c in (0, w - 1) or flat[i] <= 0:
            seen[i] = 1
            heap.append((flat[i], i))
    heapq.heapify(heap)
    order = []
    nbrs = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (-1, 1), (1, -1), (1, 1)]
    while heap:
        e, i = heapq.heappop(heap)
        order.append(i)
        r, c = divmod(i, w)
        for dr, dc in nbrs:
            rr, cc = r + dr, c + dc
            if 0 <= rr < h and 0 <= cc < w:
                j = rr * w + cc
                if not seen[j]:
                    seen[j] = 1
                    down[j] = i
                    heapq.heappush(heap, (max(e, flat[j]), j))
    area = [1] * n
    for i in reversed(order):
        if down[i] >= 0:
            area[down[i]] += area[i]
    return down, area


def smooth(a, lo, hi):
    t = np.clip((a - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return a + (np.asarray(b, float) - a) * t[..., None]


def paint(z, res, region):
    """Returns the (dawn, swiss) pictures."""
    return [_paint(z, res, region, mist) for mist in (False, True)]


def slope(z, res):
    """Ground facing for the moving sun, with the same exaggerated heights as the pictures."""
    k = 2 if res < 20 else 1
    z = np.maximum(z, 0)
    gy, gx = np.gradient(ndi.gaussian_filter(z, 0.7) * 1.5, res)
    norm = np.sqrt(gx * gx + gy * gy + 1)
    around = ndi.zoom(ndi.gaussian_filter(z[::4 * k, ::4 * k], 5), 4 * k, order=1)[:z.shape[0], :z.shape[1]]
    open_sky = np.clip(0.5 + (z - around) / 500, 0, 1)
    return np.dstack([128 - 127 * gx / norm, 128 - 127 * gy / norm, 255 * open_sky]).round().astype(np.uint8)


def _paint(z, res, region, mist, light_it=True):
    """`res` is metres per pixel; `k` keeps features the same size at either detail."""
    h, w = z.shape
    k = 2 if res < 20 else 1
    sea = ndi.binary_opening(z <= 0.3, iterations=2 * k)
    z = np.maximum(z, 0)
    gy, gx = np.gradient(ndi.gaussian_filter(z, 0.7) * 1.5, res)
    norm = np.sqrt(gx * gx + gy * gy + 1)
    az, alt = math.radians(62), math.radians(24)  # early sun from the north-east
    sx, sy, sz = math.sin(az) * math.cos(alt), -math.cos(az) * math.cos(alt), math.sin(alt)
    sun = np.clip((-gx * sx - gy * sy + sz) / norm, 0, 1)
    sky = 1 / norm

    # Cast shadows: walk towards the sun on a half-size grid.
    s = z[::2 * k, ::2 * k] * 1.5
    d_res = res * 2 * k
    lit = np.full(s.shape, 1e3)
    for d in (x * k / 2 for x in range(2, 180, 2)):
        shifted = ndi.shift(s, (-d * sy / math.cos(alt), -d * sx / math.cos(alt)), order=1, mode="nearest")
        lit = np.minimum(lit, d * d_res * math.tan(alt) - (shifted - s))
    shade = ndi.zoom(smooth(lit, -25, 25), 2 * k, order=1)[:h, :w]
    sun = sun * (0.25 + 0.75 * shade)

    relief = ndi.maximum_filter(z[::4 * k, ::4 * k], 13) - ndi.minimum_filter(z[::4 * k, ::4 * k], 13)
    relief = ndi.zoom(ndi.gaussian_filter(relief, 5), 4 * k, order=1)[:h, :w]
    rng = np.random.default_rng(7)
    noise = sum(ndi.zoom(rng.standard_normal((h // (n * k) + 2, w // (n * k) + 2)), n * k, order=1)[:h, :w] * g
                for n, g in ((2, .35), (8, .35), (32, .3)))

    bush = smooth(relief + noise * 25, 110, 260)
    if region["id"] == "taranaki":  # the national park is a near-perfect circle of forest
        s = math.sin(math.radians(-39.2968))
        cx = ((174.0634 + 180) / 360 * WORLD - region["x0"]) * k
        cy = ((0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - region["y0"]) * k
        yy, xx = np.mgrid[0:h, 0:w]
        bush = np.maximum(bush * smooth(relief, 170, 300), 1 - smooth(np.hypot(xx - cx, yy - cy) * res + noise * 60, 9500, 9750))
    col = np.broadcast_to(np.array([168, 176, 116.]), (h, w, 3)).copy()             # paddocks
    col = mix(col, [70, 112, 66], bush)
    col = mix(col, [58, 96, 62], smooth(z + noise * 40, 500, 950) * smooth(relief, 150, 300))
    line = 1080 if region["id"] in ("tararua", "taranaki", "ruahine") else 1150
    col = mix(col, [186, 158, 84], smooth(z + noise * 60, line, line + 170))        # tussock tops
    if region["id"] == "taranaki":
        col = mix(col, [150, 128, 112], smooth(z + noise * 60, 1500, 1800))         # scoria
        col = mix(col, [250, 244, 236], smooth(z + noise * 90, 2150, 2380))         # summit snow
    light = (sky * .52)[..., None] * np.array([.86, .98, 1.08]) + (sun * 1.12)[..., None] * np.array([1.16, .98, .74])
    if light_it:
        col = col * light
    if mist:
        # Shaded faces lean blue-green, and pale mist settles in the valley floors.
        col = mix(col, [38, 84, 92], (1 - smooth(sun, .08, .5)) * .42 * smooth(relief, 80, 240))
        floor = ndi.zoom(ndi.gaussian_filter(ndi.minimum_filter(z[::4 * k, ::4 * k], 9), 4), 4 * k, order=1)[:h, :w]
        col = mix(col, [188, 206, 196], (1 - smooth(z - floor, 10, 170)) * smooth(relief, 170, 380) * .26)

    # Rivers, sized by the land they drain.
    half = z[::2 * k, ::2 * k]
    down, area = drainage(ndi.gaussian_filter(half, 0.6))
    hh, hw = half.shape
    km2 = (2 * k * res / 1000) ** 2
    layer = Image.new("L", (w, h), 0)
    d = ImageDraw.Draw(layer)
    hot = [i for i in range(hh * hw) if area[i] * km2 > 2.2 and down[i] >= 0]
    def point(i):  # average with neighbours downstream so lines curve instead of stepping
        xs = ys = n = 0
        for _ in range(5):
            r, c = divmod(i, hw)
            xs += c; ys += r; n += 1
            if down[i] < 0:
                break
            i = down[i]
        return ((xs / n * 2 + 1) * k, (ys / n * 2 + 1) * k)
    for i in sorted(hot, key=lambda i: area[i]):
        a = area[i] * km2
        d.line([point(i), point(down[i])], fill=int(min(235, 95 + 42 * math.log(a / 2))), width=(1 if a < 25 else 2 if a < 160 else 3) * k)
    river = np.asarray(layer.filter(ImageFilter.GaussianBlur(0.6 * k)), float) / 255
    col = mix(col, [176, 204, 204], river * .8)

    depth = smooth(ndi.distance_transform_edt(sea), 0, 60 * k)
    water = mix(np.broadcast_to(np.array([150, 188, 184.]), (h, w, 3)).copy(), [94, 146, 156], depth)
    col = np.where(sea[..., None], water, col)

    # Dissolve the borders into the dawn haze the page uses as its sky.
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.minimum.reduce([xx, yy, w - 1 - xx, h - 1 - yy])
    col = mix(col, HAZE, 1 - smooth(edge, 4 * k, 210 * k))
    return np.clip(col, 0, 255).astype(np.uint8)


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    regions = json.loads((ROOT / "src/data/regions.json").read_text())
    huts = json.loads((ROOT / "src/data/huts.json").read_text())
    only = sys.argv[1:]  # name ranges to bake just those
    for r in regions:
        if only and r["id"] not in only:
            continue
        w, h = r["w"], r["h"]
        z = mosaic(12, r["x0"], r["y0"], w + 1, h + 1)
        res = 40075016.686 * math.cos(math.radians(r["lat"])) / WORLD
        grid = np.clip(ndi.gaussian_filter(z, 0.6)[::2, ::2], 0, None).round().astype(np.uint16)
        rgb = np.dstack([grid >> 8, grid & 255, np.zeros_like(grid)]).astype(np.uint8)
        Image.fromarray(rgb).save(OUT / f"{r['id']}-height.png")
        fine = mosaic(13, r["x0"] * 2, r["y0"] * 2, w * 2, h * 2)
        for size, grid_z, m, q in (("", z[:h, :w], res, 82), ("2", fine, res / 2, 74)):
            for style, pic in zip(("dawn", "swiss"), paint(grid_z, m, r)):
                Image.fromarray(pic).save(OUT / f"{r['id']}-{style}{size}.webp", quality=q, method=5)
            Image.fromarray(slope(grid_z, m)).save(OUT / f"{r['id']}-slope{size}.webp", quality=q, method=5)
        Image.fromarray(_paint(z[:h, :w], res, r, False, light_it=False)).save(OUT / f"{r['id']}-plain.webp", quality=84, method=5)
        for hut in (x for x in huts if x["region"] == r["id"]):
            s = math.sin(math.radians(hut["lat"]))
            px = (hut["lon"] + 180) / 360 * WORLD - r["x0"]
            py = (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - r["y0"]
            hut["alt"] = int(round(float(ndi.map_coordinates(z, [[py], [px]], order=1)[0]), -1))
        print(r["id"], z.min(), z.max())
    if only:
        return
    (ROOT / "src/data/huts.json").write_text(
        "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in huts) + "\n]\n")


main()
