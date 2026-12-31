"""Bakes the hut maps, pictures and numerals for the topo watch face into watch-faces/topo/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_topo.py <folder holding the BarlowCondensed .ttf files>

Contours come from Terrain Tiles on AWS (Mapzen; NZ data from LINZ), and tracks and huts from this site's own data
(LINZ Topo50 and the Department of Conservation, CC BY 4.0). Bush and open tops are guessed from height, as on no real
map, so this is a picture and not for finding the way.
"""
import json
import math
import pathlib
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as blur, map_coordinates

import bake
from dem import grid, xy
from ridge import noise

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "watch-faces/topo/sizes"
SIZES = (390, 416, 454, 466)  # the screens whose watches have the editor this face needs
FONTS = pathlib.Path(sys.argv[1])
S = 932  # drawn at twice the size
ZOOM = 14
SCALE = .93  # height samples to each drawn pixel
PANEL = 300  # where the map stops and the numbers start
HUTS = ["Powell", "Jumbo", "Kime", "Maungahuka", "Arete", "Te Matawai"]
DAY = dict(tops=(238, 232, 206), bush=(186, 212, 160), line=(176, 120, 66), thin=.4, thick=.95, track=(196, 40, 32), ink=(30, 34, 30), edge=(236, 234, 212), rim=(255, 255, 255))
NIGHT = dict(tops=(40, 37, 30), bush=(14, 33, 26), line=(196, 142, 82), thin=.3, thick=.85, track=(232, 92, 70), ink=(240, 236, 220), edge=(14, 22, 18), rim=(20, 20, 20))
PLATE = (17, 24, 20)


def unpack(s):
    out, i, at = [], 0, [0, 0]
    while i < len(s):
        for k in (0, 1):
            shift = value = 0
            while True:
                b = ord(s[i]) - 63
                i += 1
                value |= (b & 31) << shift
                shift += 5
                if b < 32:
                    break
            at[k] += ~(value >> 1) if value & 1 else value >> 1
        out.append((at[0] / 1e5, at[1] / 1e5))
    return out


def hut_map(hut, huts, tracks, look):
    lat, lon = hut["lat"] - .006, hut["lon"]  # the hut sits a little above the middle
    ground, gx0, gy0 = grid(lat + .045, lat - .045, lon - .055, lon + .055, ZOOM)
    ground = blur(ground, 1.6)
    cx, cy = xy(lat, lon, ZOOM)
    yy, xx = np.mgrid[0:S, 0:S]
    e = blur(map_coordinates(ground, [cy - gy0 + (yy - S / 2) * SCALE, cx - gx0 + (xx - S / 2) * SCALE], order=1), 1.2)
    metres = 156543.034 * math.cos(math.radians(lat)) / 2 ** ZOOM * SCALE
    gy, gx = np.gradient(e, metres)
    slope = np.hypot(gx, gy) + 1e-6
    face = np.stack([-gx, -gy, np.ones_like(gx)], -1) / np.sqrt(1 + slope * slope)[..., None]
    shade = (face @ np.array([-.5, -.5, .707])).clip(0, 1)
    bush = 1 / (1 + np.exp((e - 1080 + noise(S, S, 7, 7, 3) * 38) / 9))[..., None]
    img = (np.array(look["tops"], float) * (1 - bush) + np.array(look["bush"], float) * bush) * (.5 + .7 * shade)[..., None]

    def contours(step, width):
        away = np.abs((e / step + .5) % 1 - .5) * step
        return np.clip(width - away / (slope * metres) + .5, 0, 1)

    lines = np.maximum(contours(40, .6) * look["thin"], contours(200, 1.4) * look["thick"])[..., None]
    im = Image.fromarray((img * (1 - lines) + np.array(look["line"], float) * lines).clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)

    def at(la, lo):
        x, y = xy(la, lo, ZOOM)
        return (x - cx) / SCALE + S / 2, (y - cy) / SCALE + S / 2

    for t in tracks:
        pts = [at(*p) for p in t]
        if not any(-60 < x < S + 60 and -60 < y < S + 60 for x, y in pts):
            continue
        gone = 0
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            length = math.hypot(x1 - x0, y1 - y0)
            t0 = 0
            while t0 < length:
                step = min(length - t0, 3)
                if gone % 17 < 11:
                    a, b = t0 / length, (t0 + step) / length
                    d.line([(x0 + (x1 - x0) * a, y0 + (y1 - y0) * a), (x0 + (x1 - x0) * b, y0 + (y1 - y0) * b)], fill=look["track"], width=4)
                gone += step
                t0 += step
    f = ImageFont.truetype(str(FONTS / "BarlowCondensed-SemiBold.ttf"), 44)
    for h in huts:
        x, y = at(h["lat"], h["lon"])
        if math.hypot(x - S / 2, y - S / 2) > S * .4 or y > PANEL * 2 - 24:
            continue
        d.rectangle([x - 10, y - 10, x + 10, y + 10], fill=look["ink"], outline=look["rim"], width=2)
        left = x > S * .62
        d.text((x + (-17 if left else 17), y), h["name"].replace(" Hut", ""), font=f, fill=look["ink"], anchor="rm" if left else "lm", stroke_width=5, stroke_fill=look["edge"])

    r = np.hypot(xx - S / 2, yy - S / 2)
    a = np.asarray(im).astype(float)
    a *= (1 - .35 * np.exp(-((r - 398) / 14) ** 2) * (r < 405))[..., None]
    plate = np.clip((r - 404) / 3, 0, 1)
    plate[PANEL * 2:] = 1
    a = a * (1 - plate[..., None]) + np.array(PLATE, float) * plate[..., None]
    im = Image.fromarray(a.clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for q in range(60):
        t, big = math.radians(q * 6), q % 5 == 0
        ends = [(466 + math.sin(t) * k * 2, 466 - math.cos(t) * k * 2) for k in (214 if big else 220, 226)]
        d.line(ends, fill=(240, 236, 220) if big else (130, 136, 124), width=6 if big else 2)
    return im


def fitted(im, size):
    im = im.resize((size, size), Image.LANCZOS)
    top = math.ceil((PANEL + 1) * size / 466)
    keep = im.crop((0, top, size, size))  # no grain on the plain part, which keeps the file small
    im = bake.grain(im)
    im.paste(keep, (0, top))
    return im


if __name__ == "__main__":
    data = json.load(open(ROOT / "src/data/huts.json"))
    huts = [h for h in data if h["region"] == "tararua"]
    tracks = [unpack(e["line"]) for e in json.load(open(ROOT / "public/range/tararua.json"))["edges"] if e["kind"] in ("track", "route")]
    for name in HUTS:
        hut = next(h for h in huts if h["name"] == name + " Hut")
        for when, look in (("day", DAY), ("night", NIGHT)):
            im = hut_map(hut, huts, tracks, look)
            for size in SIZES:
                fitted(im, size).save(OUT / f"{size}/drawables/{name.lower().replace(' ', '_')}_{when}.png", optimize=True)
    im = Image.open(OUT / "466/drawables/powell_day.png").crop((133, 60, 333, 260)).resize((260, 260), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    d.line([(130, 130), (62, 92)], fill=(243, 112, 33), width=20)
    d.line([(130, 130), (214, 70)], fill=(243, 112, 33), width=16)
    d.ellipse([116, 116, 144, 144], fill=(26, 30, 28))
    m = Image.new("L", (260, 260))
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", (260, 260))
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(ROOT / "watch-faces/topo/resources/drawables/icon.png")
    bake.fonts(OUT, "time_small", "BarlowCondensed-Bold", 78, "0123456789:", SIZES)
