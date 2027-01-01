"""Bakes the Tararua skyline in brush and ink for the ink watch face, into watch-faces/ink/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_ink.py <folder holding Jost[wght].ttf>

The ridges are the real ones seen from the Masterton side, as in ridge.py. Each is a brush line with a wash that fades
down into mist, on paper.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur

import bake
from ridge import noise, scene

S = 932  # drawn at twice the size
OUT = bake.FACES / "ink/sizes"
BANDS = (7000, 9500, 13000, 18000, 30000)  # metres away
VIEW = dict(half=14, ex=3.0, horizon=600)
SUN, MOON, RADIUS = (206, 58, 34), (226, 214, 186), 28
INK, PALE = (26, 30, 36), (196, 206, 216)
LOOKS = {  # paper, ink, and where the rising or setting sun is
    "dawn": ((242, 222, 210), INK, (220, 288)),
    "day": ((236, 230, 216), INK, None),
    "dusk": ((240, 210, 172), INK, (712, 288)),
    "night": ((20, 24, 32), PALE, None),
}
yy, xx = np.mgrid[0:S, 0:S].astype(float)


def ridges():
    hit, dist, *_ = scene(**VIEW)
    out = []
    for i, far in enumerate(BANDS):
        m = hit & (dist < far)
        shake = blur(np.random.default_rng(i).standard_normal(S), 2) * 1.2  # of the hand holding the brush
        out.append(blur(np.where(m.any(0), m.argmax(0), S).astype(float), 1.4) + shake)
    return out


def brushed(shape, seed=6):
    """A disc as one full brush leaves it, a little uneven."""
    return shape * (.9 + .07 * noise(*shape.shape, 3, 24, seed)).clip(.72, 1)


def draw(tops, look):
    paper, ink, sun = look
    dark = sum(paper) < 200
    paper, ink = np.array(paper, float), np.array(ink, float)
    fibres = noise(S, S, 1, 1, 1) * 1.2 + noise(S, S, 1, 30, 2) * 1.6 + noise(S, S, 60, 60, 3) * 2.2
    im = np.tile(paper, (S, S, 1)) + fibres[..., None] * (.5 if dark else .9)
    if sun:
        disc = brushed(np.clip(RADIUS * 2.3 + noise(S, S, 20, 20, 8) * .7 - np.hypot(xx - sun[0], yy - sun[1]), 0, 1))[..., None]
        im = im * (1 - disc) + np.array(SUN) * disc
    for i in range(len(tops) - 1, -1, -1):
        below = yy - tops[i][None]
        deep = np.clip(below, 0, None)
        dark_ink = (.92, .6, .4, .25, .15)[i] * (.62 if dark and i == 0 else 1)  # by night the nearest is paler than the time
        wash = np.exp(-deep / (46 + 18 * i)) * dark_ink * (1 + .22 * noise(S, S, 26, 8, 20 + i) + .14 * noise(S, S, 3, 3, 30 + i))
        dry = np.clip(noise(S, S, 1.2, 10, 40 + i) * .5 + .62, 0, 1)
        line = np.exp(-(deep / (3.6 - .4 * i)) ** 2) * min(1, dark_ink * 1.5) * (.55 + .45 * dry)
        on = np.clip(below + .5, 0, 1)
        clear = (on * .55 * (1 - np.exp(-deep / 70)) + on * (sun is not None) * .85)[..., None].clip(0, 1)  # mist, and no sun through the hills
        im = im * (1 - clear) + paper * clear
        cover = (np.maximum(wash, line) * on).clip(0, .97)[..., None]
        im = im * (1 - cover) + ink * cover
    return Image.fromarray(im.clip(0, 255).astype(np.uint8))


def sun_and_moon():
    """Brushed ones, with no glow, over those that lights() makes."""
    bake.lights(OUT, 72, RADIUS, SUN, RADIUS - 2, MOON, behind=(LOOKS["day"][0], LOOKS["night"][0]), halo=0)
    for folder in [f"{n}" for n in bake.SIZES] + [f"{n}-plain" for n in bake.PLAIN]:
        for name in ["sun"] + [f"moon{i}" for i in range(1, 8)]:
            path = OUT / folder / f"drawables/{name}.png"
            a = np.array(Image.open(path).convert("RGBA")).astype(float)
            wear = (.93 + .07 * noise(*a.shape[:2], 1.2, 9, 6)).clip(.8, 1.04)[..., None]
            paper = np.array(LOOKS["day" if name == "sun" else "night"][0], float)
            a[..., :3] = paper + (a[..., :3] - paper) * wear
            Image.fromarray(a.clip(0, 255).astype(np.uint8)).save(path, optimize=True)


def asleep(tops):
    """For when the wrist is down: black, but for three brush lines."""
    a = np.zeros((S, S, 3))
    for i, colour in ((4, (130, 134, 142)), (2, (104, 108, 116)), (0, (80, 84, 92))):
        away = np.abs(yy - tops[i][None]) / np.hypot(1, np.gradient(tops[i]))
        dry = np.clip(noise(S, S, 1.2, 10, 40 + i) * .5 + .7, 0, 1)
        a = np.maximum(a, (np.clip(2 - away, 0, 1) * dry)[..., None] * np.array(colour))
    return Image.fromarray(a.astype(np.uint8))


def icon(im):
    im = im.crop((440, 170, 900, 630)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "ink/resources/drawables/icon.png")


def make():
    tops = ridges()
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        asleep(tops).resize((n, n), Image.LANCZOS).save(OUT / f"{n}/drawables/asleep.png", optimize=True)
    for name, look in LOOKS.items():
        im = draw(tops, look)
        for n in bake.SIZES:
            bake.grain(im.resize((n, n), Image.LANCZOS)).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
        if name == "dusk":
            icon(im)
    sun_and_moon()
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "time", "Jost[wght]", 76, "0123456789:", weight=300)
    bake.fonts(OUT, "time_thin", "Jost[wght]", 76, "0123456789:", weight=200)
    bake.fonts(OUT, "date", "Jost[wght]", 17, words, weight=500, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 16, words, weight=500, apart=1)


if __name__ == "__main__":
    make()
