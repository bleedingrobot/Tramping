"""Bake the 3D terrain for each range into public/terrain/.

For every region in src/data/regions.json, and every sheet in gaps.json (the land in no hut area), this writes
  <id>-height.png  heights in metres, (R << 8 | G), one sample per two map pixels
  <id>-dawn.webp   ground colour with dawn light, shadows and rivers painted in
  <id>-swiss.webp  the same with blue-green shade and valley mist
  <id>-plain.webp  the ground colour alone, for the moving sun to light
  <id>-slope.webp  which way the ground faces (R east, G south) and how open it is (B)
  <id>-*2.webp     again at twice the detail, for larger screens (not plain, and not for gaps.json)
and fills in each hut's altitude in src/data/huts.json.

A region with "step": 2 is baked from half the detail, as it covers a lot of ground. One with "tiles" takes its
forest, scrub, scree, ice and lakes from LINZ Topo50 polygons at that zoom, so it needs LINZ_KEY the first time.
The first four ranges have neither: their ground cover is worked out from the shape of the land.

Needs: pip install numpy scipy pillow mapbox-vector-tile
Elevation: Terrain Tiles on AWS (Mapzen; NZ data from LINZ). Ground cover: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import heapq
import io
import json
import math
import os
import pathlib
import sys
import threading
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
            part = f.with_suffix(f".{threading.get_ident()}.{os.getpid()}")
            part.write_bytes(r.read())
            part.rename(f)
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
    out = big[oy:oy + h, ox:ox + w]
    if out.max() > 3800 or out.min() < -900:  # higher than Aoraki: a row of broken readings, as there is across Aotea
        mid = ndi.median_filter(out, (7, 3))
        out = np.where(np.abs(out - mid) > 300, mid, out)
    return out


COVER = {"forest": 1, "scrub": 2, "mangrove": 2, "vineyard": 0, "ice": 3, "snow": 3, "scree": 4, "moraine": 4, "moraine_wall": 4, "rock": 4, "shingle": 5, "sand": 5, "gravel_pit": 5}
LAKE = 6


def cover(region, size):
    """The Topo50 ground cover as a picture of COVER numbers, `size` = (w, h)."""
    import mapbox_vector_tile
    import linz
    zoom = region["tiles"]
    k = 2 ** (zoom - 12) / 256  # tiles for each zoom 12 pixel
    sx, sy = size[0] / region["w"], size[1] / region["h"]
    pic = Image.new("L", size, 0)
    d = ImageDraw.Draw(pic)
    todo = [(x, y) for x in range(int(region["x0"] * k), int((region["x0"] + region["w"] - 1) * k) + 1)
            for y in range(int(region["y0"] * k), int((region["y0"] + region["h"] - 1) * k) + 1)]
    for x, y in todo:
        data = linz.fetch("topographic-v2", f"{zoom}/{x}/{y}", "pbf")
        layers = mapbox_vector_tile.decode(data, default_options={"y_coord_down": True}) if data else {}
        shapes = []
        for f in layers.get("land", {}).get("features", []):
            c = COVER.get(f["properties"].get("kind"))
            if c:
                shapes.append((c, f["geometry"]))
        shapes.sort(key=lambda s: s[0])
        shapes += [(LAKE, f["geometry"]) for f in layers.get("water_polygons", {}).get("features", []) if f["properties"].get("kind") in ("water", "river", "lake", "lagoon", "reservoir")]
        # Each tile is drawn alone and pasted, so the overlap that tiles carry past their edges is cut off.
        box = [round(((x / k) - region["x0"]) * sx), round(((y / k) - region["y0"]) * sy), round((((x + 1) / k) - region["x0"]) * sx), round((((y + 1) / k) - region["y0"]) * sy)]
        w, h = box[2] - box[0], box[3] - box[1]
        if not shapes or w < 1 or h < 1:
            continue
        one = Image.new("L", (w, h), 0)
        draw = ImageDraw.Draw(one)
        for c, g in shapes:
            for poly in [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"] if g["type"] == "MultiPolygon" else []:
                rings = [[(px / 4096 * w, py / 4096 * h) for px, py in ring] for ring in poly]
                if len(rings) == 1:
                    if len(rings[0]) > 2:
                        draw.polygon(rings[0], fill=c)
                    continue
                mask = Image.new("1", (w, h), 0)
                m = ImageDraw.Draw(mask)
                for i, ring in enumerate(rings):
                    if len(ring) > 2:
                        m.polygon(ring, fill=0 if i else 1)
                one.paste(c, (0, 0), mask)
        pic.paste(one, (box[0], box[1]))
    return np.asarray(pic)


def ground(z, relief, noise, land, k, region):
    """The colour of the ground from its real cover: farms, bush, scrub, tussock, rock and ice."""
    h, w = z.shape
    soft = lambda *kinds: np.clip(ndi.gaussian_filter(np.isin(land, kinds).astype(np.float32), 0.9 * k), 0, 1)
    south = np.clip((-region["lat"] - 38) / 9, 0, 1)
    tops = 1300 - 450 * south  # about where the bush gives out
    col = np.broadcast_to(np.array([168, 176, 116], np.float32), (h, w, 3)).copy()  # paddocks
    col = mix(col, [186, 162, 92], np.maximum(smooth(relief + noise * 40, 130, 330), smooth(z + noise * 60, 600, 900)))  # dry hills and tussock
    col = mix(col, [150, 134, 116], smooth(z + noise * 110, tops + 650, tops + 1050))  # bare tops
    col = mix(col, [108, 130, 74], soft(2) * 0.85)
    col = mix(col, [146, 134, 120], soft(4) * 0.85)
    col = mix(col, [196, 190, 172], soft(5))
    bush = soft(1)
    col = mix(col, mix(np.broadcast_to(np.array([70, 112, 66], np.float32), (h, w, 3)), [56, 92, 60], smooth(z + noise * 60, 400, 950)), bush)
    return mix(col, [246, 247, 246], np.maximum(soft(3), smooth(z + noise * 140, tops + 1250, tops + 1650) * 0.9))


kept = {}


def drainage(z):
    """The same land is painted several ways, so its rivers are only worked out once."""
    key = (z.shape, float(z.sum()))
    if key not in kept:
        kept[key] = _drainage(z)
    return kept[key]


def _drainage(z):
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
    return a + (np.asarray(b, np.float32) - a) * t[..., None].astype(np.float32)


def paint(z, res, region, k):
    """Returns the (dawn, swiss) pictures."""
    return [_paint(z, res, region, mist, k) for mist in (False, True)]


def slope(z, res, k):
    """Ground facing for the moving sun, with the same exaggerated heights as the pictures."""
    z = np.maximum(z, 0)
    gy, gx = np.gradient(ndi.gaussian_filter(z, 0.7) * 1.5, res)
    norm = np.sqrt(gx * gx + gy * gy + 1)
    around = ndi.zoom(ndi.gaussian_filter(z[::4 * k, ::4 * k], 5), 4 * k, order=1)[:z.shape[0], :z.shape[1]]
    open_sky = np.clip(0.5 + (z - around) / 500, 0, 1)
    return np.dstack([128 - 127 * gx / norm, 128 - 127 * gy / norm, 255 * open_sky]).round().astype(np.uint8)


def _paint(z, res, region, mist, k, light_it=True, fade=True):
    """`res` is metres per pixel; `k`, 2 for the pictures with twice the detail, keeps features the same size at either detail."""
    h, w = z.shape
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
    noise = sum(ndi.zoom(rng.standard_normal((h // (n * k) + 2, w // (n * k) + 2)).astype(np.float32), n * k, order=1)[:h, :w] * g
                for n, g in ((2, .35), (8, .35), (32, .3)))

    land = cover(region, (w, h)) if "tiles" in region else None
    bush = smooth(relief + noise * 25, 110, 260)
    if region["id"] == "taranaki":  # the national park is a near-perfect circle of forest
        s = math.sin(math.radians(-39.2968))
        cx = ((174.0634 + 180) / 360 * WORLD - region["x0"]) * k
        cy = ((0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - region["y0"]) * k
        yy, xx = np.mgrid[0:h, 0:w]
        bush = np.maximum(bush * smooth(relief, 170, 300), 1 - smooth(np.hypot(xx - cx, yy - cy) * res + noise * 60, 9500, 9750))
    col = np.broadcast_to(np.array([168, 176, 116], np.float32), (h, w, 3)).copy()             # paddocks
    col = mix(col, [70, 112, 66], bush)
    col = mix(col, [58, 96, 62], smooth(z + noise * 40, 500, 950) * smooth(relief, 150, 300))
    line = 1080 if region["id"] in ("tararua", "taranaki", "ruahine") else 1150
    col = mix(col, [186, 158, 84], smooth(z + noise * 60, line, line + 170))        # tussock tops
    if region["id"] == "taranaki":
        col = mix(col, [150, 128, 112], smooth(z + noise * 60, 1500, 1800))         # scoria
        col = mix(col, [250, 244, 236], smooth(z + noise * 90, 2150, 2380))         # summit snow
    if land is not None:
        col = ground(z, relief, noise, land, k, region)
    light = (sky * .52)[..., None] * np.array([.86, .98, 1.08], np.float32) + (sun * 1.12)[..., None] * np.array([1.16, .98, .74], np.float32)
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
    river = np.asarray(layer.filter(ImageFilter.GaussianBlur(0.6 * k)), np.float32) / 255
    col = mix(col, [176, 204, 204], river * .8)

    depth = smooth(ndi.distance_transform_edt(sea).astype(np.float32), 0, 60 * k)
    water = mix(np.broadcast_to(np.array([150, 188, 184], np.float32), (h, w, 3)).copy(), [94, 146, 156], depth)
    col = np.where(sea[..., None], water, col)

    if land is not None:  # lakes and the beds of wide rivers
        lake = land == LAKE
        wet = np.clip(ndi.gaussian_filter(lake.astype(np.float32), 0.7 * k), 0, 1)
        col = mix(col, mix(np.broadcast_to(np.array([150, 188, 184], np.float32), (h, w, 3)), [94, 146, 156], smooth(ndi.distance_transform_edt(lake).astype(np.float32), 0, 14 * k)), wet)

    if not fade:
        return np.clip(col, 0, 255).astype(np.uint8)
    # Dissolve the borders into the dawn haze the page uses as its sky. src/map.js takes the haze out again, to blend them into the land beyond.
    xx, yy = np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32)[:, None]
    edge = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
    col = mix(col, HAZE, 1 - smooth(edge, 4 * k, 210 * k / region.get("step", 1)))
    return np.clip(col, 0, 255).astype(np.uint8)


def main():
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    regions = [r for f in ("regions", "gaps") for r in json.loads((ROOT / f"src/data/{f}.json").read_text())]
    huts = json.loads((ROOT / "src/data/huts.json").read_text())
    only = sys.argv[1:]  # name ranges to bake just those
    for r in regions:
        if only and r["id"] not in only:
            continue
        step = r.get("step", 1)
        zoom = 12 if step == 1 else 11
        x0, y0, w, h = (r[k] // step for k in ("x0", "y0", "w", "h"))
        z = mosaic(zoom, x0, y0, w + 1, h + 1)
        res = 40075016.686 * math.cos(math.radians(r["lat"])) / WORLD * step
        grid = np.clip(ndi.gaussian_filter(z, 0.6)[::2, ::2], 0, None).round().astype(np.uint16)
        rgb = np.dstack([grid >> 8, grid & 255, np.zeros_like(grid)]).astype(np.uint8)
        Image.fromarray(rgb).save(OUT / f"{r['id']}-height.png")
        sizes = [("", z[:h, :w], res, 82, 1)]
        if "gap" not in r:
            sizes.append(("2", mosaic(zoom + 1, x0 * 2, y0 * 2, w * 2, h * 2), res / 2, 74 if "tiles" not in r else 60, 2))
        for size, grid_z, m, q, k in sizes:
            for style, pic in zip(("dawn", "swiss"), paint(grid_z, m, r, k)):
                Image.fromarray(pic).save(OUT / f"{r['id']}-{style}{size}.webp", quality=q, method=5)
            Image.fromarray(slope(grid_z, m, k)).save(OUT / f"{r['id']}-slope{size}.webp", quality=q, method=5)
        Image.fromarray(_paint(z[:h, :w], res, r, False, 1, light_it=False)).save(OUT / f"{r['id']}-plain.webp", quality=84, method=5)
        kept.clear()
        for hut in (x for x in huts if x["region"] == r["id"]):
            s = math.sin(math.radians(hut["lat"]))
            px = ((hut["lon"] + 180) / 360 * WORLD - r["x0"]) / step
            py = ((0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - r["y0"]) / step
            hut["alt"] = int(round(float(ndi.map_coordinates(z, [[py], [px]], order=1)[0]), -1))
        print(r["id"], z.min(), z.max(), flush=True)
    if only:
        return
    (ROOT / "src/data/huts.json").write_text(
        "[\n" + ",\n".join(json.dumps(x, ensure_ascii=False) for x in huts) + "\n]\n")


if __name__ == "__main__":
    main()
