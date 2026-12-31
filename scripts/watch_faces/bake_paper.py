"""Bakes the tops as layers of cut paper, for the two paper watch faces: the hills around Mitre into watch-faces/paper/,
and those around Mount Hector into watch-faces/paper-digital/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_paper.py <folder holding Jost[wght].ttf>

Jost is by Owen Earl, SIL Open Font License, from github.com/google/fonts (ofl/jost). Heights: Terrain Tiles on AWS
(Mapzen; NZ data from LINZ).
"""
import math
import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as blur, map_coordinates, shift

import bake
from dem import grid, xy
from ridge import noise

S = 932  # drawn at twice the size
ZOOM, SCALE = 13, .62
STEP = 95  # metres of height to each sheet of paper
CONTOURS = (1130, 1320)  # metres, for a lowered wrist
INK = (250, 244, 230)
LOOKS = {  # paper colours, from the valleys to the tops
    "day": [(0, (16, 44, 48)), (.25, (28, 82, 78)), (.48, (84, 134, 108)), (.68, (176, 184, 132)), (.85, (236, 214, 164)), (1, (252, 242, 220))],
    "golden": [(0, (34, 20, 48)), (.25, (84, 36, 74)), (.48, (158, 66, 84)), (.68, (222, 120, 88)), (.85, (246, 184, 122)), (1, (255, 232, 188))],
    "night": [(0, (6, 10, 20)), (.3, (14, 28, 48)), (.55, (28, 54, 82)), (.78, (66, 96, 126)), (1, (168, 188, 206))],
}


def heights(lat, lon):
    ground, gx, gy = grid(lat + .1, lat - .1, lon - .12, lon + .12, ZOOM)
    cx, cy = xy(lat, lon, ZOOM)
    yy, xx = np.mgrid[0:S, 0:S]
    return blur(map_coordinates(blur(ground, 2.6), [cy - gy + (yy - S / 2) * SCALE, cx - gx + (xx - S / 2) * SCALE], order=1), 3)


def moved(a, by):
    return shift(a, by, order=0, mode="nearest")


def paper(e, look, words, marks):
    """Each sheet is cut along a contour, and throws a shadow down and to the right on the ones below."""
    colour = lambda t: np.array([np.interp(t, [p for p, _ in look], [c[k] for _, c in look]) for k in range(3)])
    sheets = np.arange(np.percentile(e, 4), e.max() - 15, STEP)
    steep = np.hypot(*np.gradient(e)) + .05
    grain = noise(S, S, 1.2, 1.2, 5) * 1.6 + noise(S, S, 14, 14, 6) * 1.3
    im = np.ones((S, S, 3)) * colour(0)
    for i, height in enumerate(sheets):
        m = np.clip((e - height) / steep + .5, 0, 1)
        shadow = np.clip(moved(blur(m, 9), (13, 9)) * .42 + moved(blur(m, 3), (4, 3)) * .34, 0, .75)
        im *= (1 - shadow * (1 - m))[..., None]
        face = colour((i + 1) / len(sheets)) + grain[..., None] * (1 + i * .12)
        face = face + np.clip(m - moved(m, (2, 2)), 0, 1)[..., None] * 38  # light on the cut edge
        im = im * (1 - m[..., None]) + face * m[..., None]
    # a soft shade behind the words, which the watch draws here
    yy, xx = np.mgrid[0:S, 0:S]
    shade = .58 * np.exp(-(np.abs((xx - words[0]) / 195) ** 3 + np.abs((yy - words[1]) / 62) ** 3))
    im = Image.fromarray((im * (1 - shade[..., None])).clip(0, 255).astype(np.uint8))
    d = ImageDraw.Draw(im)
    for q in range(60 if marks else 0):
        t, big = math.radians(q * 6), q % 5 == 0
        for off, colour in ((2, (22, 30, 30)), (0, INK)):  # a dark edge below keeps the marks clear of pale paper
            d.line([(466 + off + math.sin(t) * k, 466 + off - math.cos(t) * k) for k in (418 if big else 430, 446)], fill=colour, width=5 if big else 3)
    return im


def asleep(e, clear):
    """For when the wrist is down: black, but for two contours around the tops, clear of the time if it is in numbers."""
    steep = np.hypot(*np.gradient(e)) + .05
    im = sum(np.clip(1.6 - np.abs(e - h) / steep, 0, 1)[..., None] * np.array(c, float) for h, c in zip(CONTOURS, ((56, 77, 67), (120, 99, 67))))
    yy, xx = np.mgrid[0:S, 0:S]
    im *= (np.hypot(xx - 466, yy - 466) < 430)[..., None]
    if clear:
        im *= np.clip((np.abs(yy - 440) - 100) / 60, 0, 1)[..., None]
    return Image.fromarray(im.clip(0, 255).astype(np.uint8))


def icon(day, face, hands):
    im = day.crop((236, 126, 716, 606)).resize((260, 260), Image.LANCZOS)
    d = ImageDraw.Draw(im)
    for end, width in (((70, 84), 18), ((206, 70), 13)) if hands else ():
        d.line([(130, 130), end], fill=INK, width=width)
    if hands:
        d.ellipse([117, 117, 143, 143], fill=(243, 112, 33))
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / f"{face}/resources/drawables/icon.png")


def face(name, lat, lon, words, hands):
    e = heights(lat, lon)
    pictures = {look: paper(e, colours, words, hands) for look, colours in LOOKS.items()}
    icon(pictures["day"], name, hands)
    out = bake.FACES / name / "sizes"
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (out / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        for look, im in pictures.items():
            bake.grain(im.resize((n, n), Image.LANCZOS)).save(out / f"{n}/drawables/{look}.png", optimize=True)
        asleep(e, not hands).resize((n, n), Image.LANCZOS).save(out / f"{n}/drawables/asleep.png", optimize=True)
    bake.fonts(out, "words", "Jost[wght]", 19, "".join(chr(c) for c in range(32, 127)), weight=500, apart=2)
    return out


if __name__ == "__main__":
    face("paper", -40.8090, 175.4570, (510, 666), True)  # Mitre sits just above the middle
    out = face("paper-digital", -40.9517, 175.2960, (466, 666), False)
    for name, how in (("time", dict(weight=600)), ("time_shadow", dict(weight=600, shadow=True)), ("time_thin", dict(weight=250))):
        bake.fonts(out, name, "Jost[wght]", 144, "0123456789:", **how)
