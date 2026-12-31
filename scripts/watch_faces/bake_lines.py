"""Bakes the range as thin glowing lines for the lines watch face, into watch-faces/lines/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_lines.py <folder holding Jost[wght].ttf>

Each line is the real height of the ground along one strip, 50 km from end to end beside the main range. The strips
step back across the range from the Wairarapa side. Heights: Terrain Tiles on AWS (Mapzen; NZ data from LINZ).
"""
import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, map_coordinates

import bake
from dem import grid, xy

W = 1864  # drawn at four times the size
OUT = bake.FACES / "lines/sizes"
LAT, LON, ZOOM, ALONG = -40.815, 175.42, 12, 32  # the middle of the range, and the way it runs in degrees from north
STRIPS, NEAR, FAR = 30, 1504, 900  # how many lines, and where the first and last sit on the screen
LOOKS = {  # colours from the nearest line to the furthest
    "dawn": [(0, (255, 196, 120)), (.35, (255, 128, 104)), (.7, (190, 104, 190)), (1, (96, 110, 220))],
    "day": [(0, (210, 236, 170)), (.5, (120, 214, 190)), (1, (90, 170, 240))],
    "dusk": [(0, (255, 214, 110)), (.3, (255, 138, 72)), (.65, (226, 66, 96)), (1, (128, 60, 160))],
    "night": [(0, (110, 130, 190)), (.5, (120, 150, 220)), (1, (200, 214, 255))],
}


def strips():
    ground, gx, gy = grid(-40.5, -41.15, 175.05, 175.85, ZOOM)
    ground = blur(ground, 1.1)
    metres = 156543.034 * math.cos(math.radians(LAT)) / 2 ** ZOOM
    px, py = xy(LAT, LON, ZOOM)
    s, c = math.sin(math.radians(ALONG)), math.cos(math.radians(ALONG))
    t = np.linspace(25000, -25000, W)
    return [blur(map_coordinates(ground, [py - gy + (t * -c + d * s) / metres, px - gx + (t * s + d * c) / metres], order=1), 5)
            for d in np.linspace(9500, -11000, STRIPS)]


def draw(heights, look, every=1, light=1.0):
    im = Image.new("RGB", (W, W))
    d = ImageDraw.Draw(im)
    x = np.arange(W)
    fade = np.exp(-((x - W / 2) / (W * .42)) ** 4)
    for i in range(STRIPS - 1, -1, -every):
        f = i / (STRIPS - 1)
        y = NEAR + (FAR - NEAR) * f - (heights[i] - 250).clip(0) * .22 * fade
        d.polygon([(0, W)] + list(zip(x.tolist(), y.tolist())) + [(W, W)], fill=(0, 0, 0))  # nearer ground hides what is behind
        colour = np.array([np.interp(f, [p for p, _ in look], [q[k] for _, q in look]) for k in range(3)]) * light
        for s in range(0, W - 6, 6):
            tall = np.clip((heights[i][s] - 250) / 1100, 0, 1)
            c = (colour * (.38 + .75 * tall) * fade[s] ** .8).clip(0, 255)
            d.line([(x[q], y[q]) for q in (s, s + 3, s + 6)], fill=tuple(int(v) for v in c), width=5, joint="curve")
    return im


def icon(im):
    im = im.crop((560, 800, 1360, 1600)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "lines/resources/drawables/icon.png")


if __name__ == "__main__":
    heights = strips()
    pictures = {name: draw(heights, look) for name, look in LOOKS.items()}
    pictures["asleep"] = draw(heights, LOOKS["dawn"], every=3, light=.45)
    icon(pictures["dawn"])
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        for name, im in pictures.items():
            im.resize((n, n), Image.LANCZOS).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "time", "Jost[wght]", 105, "0123456789:", weight=250)
    bake.fonts(OUT, "time_thin", "Jost[wght]", 105, "0123456789:", weight=200)
    bake.fonts(OUT, "date", "Jost[wght]", 18, words, weight=400, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 17, words, weight=450, apart=1)
