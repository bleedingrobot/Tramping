"""What the drawn watch faces share: noise, the real skyline as lines, and saving a picture at every screen size."""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur

import bake
import ridge

S = 932  # drawn at twice the size
yy, xx = np.mgrid[0:S, 0:S].astype(float)
noise = ridge.noise


def fbm(seed, sx=60, sy=30):
    """Soft cloudy noise, coarse and fine together."""
    return sum(noise(S, S, max(.6, sy / 2 ** i), max(.6, sx / 2 ** i), seed * 10 + i) * .55 ** i for i in range(5)) / 1.6


def pic(a):
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def arr(im):
    return np.asarray(im.convert("RGB")).astype(float)


def topline(hit, dist, far, soft=1.2):
    """How far down the screen the ground nearer than this many metres begins."""
    m = hit & (dist < far)
    return blur(np.where(m.any(0), m.argmax(0), S).astype(float), soft)


def save(face, name, im, grain=True):
    for n in bake.SIZES:
        folder = bake.FACES / f"{face}/sizes/{n}/drawables"
        folder.mkdir(parents=True, exist_ok=True)
        small = im.resize((round(im.width * n / S), round(im.height * n / S)), Image.LANCZOS)
        (bake.grain(small) if grain else small).save(folder / f"{name}.png", optimize=True)


def icon(face, im, box):
    im = im.crop(box).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    folder = bake.FACES / f"{face}/resources/drawables"
    folder.mkdir(parents=True, exist_ok=True)
    out.resize((65, 65), Image.LANCZOS).save(folder / "icon.png")


def fonts(face, time="Jost[wght]", size=88, weight=300, thin=200):
    """The numerals, awake and asleep, and the small words."""
    out = bake.FACES / f"{face}/sizes"
    for n in bake.SIZES:
        (out / f"{n}/fonts").mkdir(parents=True, exist_ok=True)
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(out, "time", time, size, "0123456789:", weight=weight)
    bake.fonts(out, "time_thin", "Jost[wght]", size, "0123456789:", weight=thin)
    bake.fonts(out, "date", "Jost[wght]", 17, words, weight=500, apart=3)
    bake.fonts(out, "words", "Jost[wght]", 16, words, weight=500, apart=1)
