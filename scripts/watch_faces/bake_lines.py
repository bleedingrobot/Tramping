"""Bakes the ridges of the Tararuas as thin glowing lines for the lines watch face, into watch-faces/lines/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_lines.py <folder holding Jost[wght].ttf>

The lines are the real ridges, seen from above with the Wairarapa side at the bottom. They are found by turning the
ground upside down, so that ridges become rivers, and following the water: the more ground a ridge gathers, the brighter
it is. The colour is its height. Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ).
"""
import heapq
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, map_coordinates

import bake
from dem import grid, xy

S = 932  # drawn at twice the size
OUT = bake.FACES / "lines/sizes"
LAT, LON, ZOOM = -40.83, 175.40, 12  # the middle of the range
UP, METRES, MIDDLE = 302, 48, 400  # the bearing at the top, metres to a pixel, and how far down the middle sits
BOX = (-40.35, -41.3, 174.85, 176.0)
yy, xx = np.mgrid[0:S, 0:S].astype(float)
LOOKS = {  # colours from low to high
    "dawn": [(0, (44, 48, 130)), (.35, (170, 64, 150)), (.65, (255, 120, 92)), (1, (255, 232, 176))],
    "day": [(0, (10, 70, 90)), (.4, (30, 160, 150)), (.7, (150, 220, 170)), (1, (250, 250, 214))],
    "dusk": [(0, (90, 24, 70)), (.35, (200, 44, 70)), (.65, (255, 128, 54)), (1, (255, 224, 130))],
    "night": [(0, (24, 40, 90)), (.45, (66, 104, 180)), (.75, (150, 180, 236)), (1, (240, 246, 255))],
}


def ground():
    land, gx, gy = grid(*BOX, ZOOM)
    land = blur(land, 1.2)
    metres = 156543.034 * math.cos(math.radians(LAT)) / 2 ** ZOOM
    px, py = xy(LAT, LON, ZOOM)
    across, up = (xx - S / 2) * METRES, (MIDDLE - yy) * METRES
    s, c = math.sin(math.radians(UP)), math.cos(math.radians(UP))
    east, north = across * c + up * s, up * c - across * s
    return map_coordinates(land, [py - gy - north / metres, px - gx + east / metres], order=1, mode="nearest")


def gathered(land):
    """How much ground drains through each point. Water is followed back up from the edges, lowest first, and goes
    straight down into any hollow, so that each one drains along a single line."""
    height = land.ravel().tolist()
    seen, down, order, heap = bytearray(S * S), [-1] * (S * S), [], []
    for i in range(S):
        for k in (i, i + S * (S - 1), i * S, i * S + S - 1):
            if not seen[k]:
                seen[k] = 1
                heapq.heappush(heap, (height[k], k))
    while heap:
        _, k = heapq.heappop(heap)
        order.append(k)
        y, x = divmod(k, S)
        for v, u in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1), (y - 1, x - 1), (y - 1, x + 1), (y + 1, x - 1), (y + 1, x + 1)):
            if 0 <= v < S and 0 <= u < S and not seen[v * S + u]:
                seen[v * S + u] = 1
                down[v * S + u] = k
                heapq.heappush(heap, (height[v * S + u], v * S + u))
    out = [1] * (S * S)
    for k in reversed(order):
        if down[k] >= 0:
            out[down[k]] += out[k]
    return np.array(out).reshape(S, S)


def draw(land, ridges, look, least=3.0, glow=1.0, light=1.0):
    strong = np.clip((np.log(ridges) - least) / (8.2 - least), 0, 1) ** 1.15 * np.clip((land - 140) / 260, 0, 1)
    high = np.clip((land - 200) / 1150, 0, 1)
    colour = np.stack([np.interp(high, [p for p, _ in look], [c[k] for _, c in look]) for k in range(3)], -1)
    a = blur(strong, .9) * 1.7 + (blur(strong, 4) * .9 + blur(strong, 14) * .5) * glow
    a *= 1 - np.clip((yy - 520) / 90, 0, 1)  # dark behind the time
    a *= np.clip((474 - np.hypot(xx - S / 2, yy - S / 2)) / 40, 0, 1)
    return Image.fromarray((colour * a[..., None] * light).clip(0, 255).astype(np.uint8))


def icon(im):
    im = im.crop((250, 130, 690, 570)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "lines/resources/drawables/icon.png")


def make(land, high=None):
    ridges = gathered(-land)
    land = land if high is None else high  # what the colours and brightness go by
    pictures = {name: draw(land, ridges, look) for name, look in LOOKS.items()}
    pictures["asleep"] = draw(land, ridges, LOOKS["dawn"], 6.2, 0, .55)
    icon(pictures["dusk"])
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        for name, im in pictures.items():
            im.resize((n, n), Image.LANCZOS).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "time", "Jost[wght]", 95, "0123456789:", weight=250)
    bake.fonts(OUT, "time_thin", "Jost[wght]", 95, "0123456789:", weight=200)
    bake.fonts(OUT, "date", "Jost[wght]", 17, words, weight=450, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 16, words, weight=450, apart=1)


if __name__ == "__main__":
    make(ground())
