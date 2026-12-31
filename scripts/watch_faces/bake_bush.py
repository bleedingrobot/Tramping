"""Bakes a real photo of a stream in the Tararua bush for the bush watch face, into watch-faces/bush/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_bush.py <folder holding Jost[wght].ttf>

The photo is "Barra Track Mini-Waterfall" by Geoff McKay (flickr.com/photos/129472387@N07/53278171999), Creative Commons
Attribution 2.0 (https://creativecommons.org/licenses/by/2.0/). It is cropped, coloured and darkened here. Keep the
credit in the store listing.
"""
import io
import math
import urllib.request

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur

import bake

S = 932  # drawn at twice the size
OUT = bake.FACES / "bush/sizes"
PHOTO = "https://live.staticflickr.com/65535/53278171999_f0774192df_b.jpg"
LOOKS = {  # tint, how strong the colours are, and the colour of the dots
    "day": ((.86, 1.02, .84), 1.1, (248, 244, 226)),
    "golden": ((1.06, .88, .6), 1.0, (255, 236, 204)),
    "night": ((.36, .52, .62), .7, (206, 218, 224)),
}
yy, xx = np.mgrid[0:S, 0:S].astype(float)


def photo():
    ask = urllib.request.Request(PHOTO, headers={"User-Agent": "photo-check/1.0"})
    im = Image.open(io.BytesIO(urllib.request.urlopen(ask, timeout=30).read())).convert("RGB")
    return im.crop((290, 0, 973, 683)).resize((S, S), Image.LANCZOS)


def dots():
    """One for each hour, bigger at the quarters."""
    im = Image.new("L", (S, S))
    d = ImageDraw.Draw(im)
    for i in range(12):
        x, y, r = 466 + 434 * math.sin(i * math.pi / 6), 466 - 434 * math.cos(i * math.pi / 6), 9 if i % 3 == 0 else 5
        d.ellipse([x - r, y - r, x + r, y + r], fill=255)
    return np.asarray(im).astype(float) / 255


def grade(im, tint, colour, dot):
    a = (np.asarray(im).astype(float) / 255) ** 1.12
    grey = a.mean(-1, keepdims=True)
    a = (grey + (a - grey) * colour) * np.array(tint)
    a *= 1 - .72 * np.clip((np.hypot(xx - 466, yy - 466) - 250) / 216, 0, 1)[..., None] ** 1.6
    a *= 1 - .6 * np.exp(-((yy - 716) / 62) ** 2 - ((xx - 466) / 190) ** 2)[..., None]  # behind the words
    m = dots()
    a *= 1 - (blur(m, 9) * .9 + blur(m, 3) * .4).clip(0, .8)[..., None]
    return Image.fromarray(((a * (1 - m[..., None]) + np.array(dot) / 255 * m[..., None]).clip(0, 1) * 255).astype(np.uint8))


def icon(im):
    im = im.crop((256, 256, 756, 756)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "bush/resources/drawables/icon.png")


if __name__ == "__main__":
    whole = photo()
    icon(Image.eval(whole, lambda v: min(255, round(v * 1.15))))
    pictures = {name: grade(whole, *look) for name, look in LOOKS.items()}
    pictures["asleep"] = Image.fromarray((dots()[..., None] * np.array((110, 116, 104))).astype(np.uint8))
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        for name, im in pictures.items():
            small = im.resize((n, n), Image.LANCZOS)
            (small if name == "asleep" else bake.grain(small)).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "date", "Jost[wght]", 17, words, weight=500, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 16, words, weight=500, apart=1)
