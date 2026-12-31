"""Bakes a postage stamp for each of ten huts for the hut stamps watch face, into watch-faces/stamps/.

The huts are the paintings that the site already has. The watch writes the date into the postmark.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_stamps.py <folder holding Jost[wght].ttf and CormorantGaramond[wght].ttf>
"""
import json
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

import bake
from art import S, arr, fonts, icon, noise, pic, save, xx, yy

HUTS = json.loads((bake.ROOT / "src/data/huts.json").read_text())
HUTS = {h["id"]: h for h in (HUTS if isinstance(HUTS, list) else HUTS["huts"])}
ART = bake.ROOT / "public/art/huts"
RANGE, TOWN = "tararua", "MASTERTON"
PAPER, DESK, MARK = (244, 236, 216), (44, 58, 51), (24, 24, 34)
RED, BLUE, GREEN, BROWN = (122, 40, 44), (30, 54, 96), (28, 82, 60), (96, 62, 34)
STAMPS = [("powell-hut", GREEN), ("kime-hut", RED), ("maungahuka-hut", BLUE), ("jumbo-hut", BROWN), ("arete-hut", BLUE), ("te-matawai-hut", GREEN),
          ("field-hut", RED), ("tarn-ridge-hut", BLUE), ("waiopehu-hut", GREEN), ("totara-flats-hut", BROWN)]
WIDE, HIGH, TILT = 560, 474, 2.2
BOX = (156, 60, 780, 612)  # the part that changes from day to day. Keep in step with StampsView.mc
RING = (636, 196)  # the middle of the postmark, where the watch writes the date


def lettering(size):
    f = ImageFont.truetype(str(bake.FONTS / "CormorantGaramond[wght].ttf"), size)
    f.set_variation_by_axes([700])
    return f


def edges():
    """The stamp's shape, with its bitten edges."""
    k = 3
    im = Image.new("L", (WIDE * k, HIGH * k), 255)
    d = ImageDraw.Draw(im)
    r = 8.4 * k
    for i in range(24):
        for y in (0, HIGH * k):
            x = i * WIDE * k / 23
            d.ellipse([x - r, y - r, x + r, y + r], fill=0)
    for i in range(20):
        for x in (0, WIDE * k):
            y = i * HIGH * k / 19
            d.ellipse([x - r, y - r, x + r, y + r], fill=0)
    return im.resize((WIDE, HIGH), Image.LANCZOS)


def desk():
    a = np.array(DESK, float) * (1 + .05 * noise(S, S, 2, 2, 1) + .05 * noise(S, S, 26, 26, 2))[..., None]
    return pic(a * (1 - .6 * np.clip((np.hypot(xx - 466, yy - 466) - 200) / 266, 0, 1) ** 2)[..., None])


def postmark():
    im = Image.new("L", (S * 2, S * 2))
    d = ImageDraw.Draw(im)
    cx, cy = RING[0] * 2, RING[1] * 2
    for r in (184, 136):
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=255, width=7)
    f = ImageFont.truetype(str(bake.FONTS / "Jost[wght].ttf"), 40)
    f.set_variation_by_axes([700])
    for words, top in ((TOWN, 1), ("N.Z.", -1)):
        for i, c in enumerate(words):
            a = (i - (len(words) - 1) / 2) * .22
            one = Image.new("L", (80, 80))
            ImageDraw.Draw(one).text((40, 40), c, font=f, fill=255, anchor="mm")
            im.paste(255, (int(cx + 160 * math.sin(a)) - 40, int(cy - 160 * math.cos(a) * top) - 40), one.rotate(-math.degrees(a) * top, Image.BICUBIC))
    for i in range(4):
        d.line([(x, cy - 40 + i * 42 + 11 * math.sin(x / 34)) for x in range(cx - 430, cx - 192, 6)], fill=255, width=6)
    worn = np.clip(.86 + .16 * noise(S, S, 2, 2, 12) + .1 * noise(S, S, 14, 14, 13), .35, .95)
    return np.asarray(im.resize((S, S), Image.LANCZOS)).astype(float) / 255 * worn


def stamp(hut, ink):
    p = Image.new("RGB", (WIDE, HIGH), PAPER)
    a = arr(Image.open(ART / f"{RANGE}/{hut}.webp").convert("RGB").crop((14, 0, 474, 318)).resize((484, 335), Image.LANCZOS))
    grey = a @ np.array((.3, .59, .11))
    a = a * .74 + np.array(ink) * .10 + np.array(PAPER) * .16
    lines = .5 + .5 * np.sin(np.arange(335) * math.pi / 2)[:, None]  # engraved, where it is dark
    a *= (1 - .20 * lines * np.clip((150 - grey) / 150, 0, 1))[..., None] * (1 + .03 * noise(335, 484, .8, .8, 3))[..., None]
    p.paste(pic(a), (38, 38))
    d = ImageDraw.Draw(p)
    d.rectangle([38, 38, 521, 372], outline=ink, width=3)
    d.rectangle([31, 31, 528, 442], outline=ink, width=2)
    name = HUTS[f"{RANGE}/{hut}"]["name"]
    height = f"{HUTS[f'{RANGE}/{hut}']['alt']} m"
    size = 44
    while lettering(size).getlength(name.upper()) + lettering(size).getlength(height) > 440:
        size -= 1
    f = lettering(size)
    d.text((42, 408), name.upper(), font=f, fill=ink, anchor="lm")
    d.text((520, 408), height, font=f, fill=ink, anchor="rm")
    p = pic(arr(p) * (1 + .018 * noise(HIGH, WIDE, 1, 1, 7) + .02 * noise(HIGH, WIDE, 20, 20, 8))[..., None]).convert("RGBA")
    p.putalpha(edges())
    return p.rotate(TILT, Image.BICUBIC, expand=True)


def whole(hut, ink, table, mark):
    im, p = table.copy(), stamp(hut, ink)
    x, y = 466 - p.width // 2, 330 - p.height // 2
    shade = Image.new("L", (S, S))
    shade.paste(p.getchannel("A"), (x + 7, y + 12))
    im = Image.composite(Image.new("RGB", (S, S)), im, shade.filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * .62)))
    im.paste(p, (x, y), p)
    near = np.clip((98 - np.hypot(xx - RING[0], yy - RING[1])) / 14, 0, 1)[..., None] * .62  # paler, so that the date can be read
    a = arr(im) * (1 - near) + np.array(PAPER) * near
    return pic(a * (1 - mark[..., None]) + np.array(MARK) * mark[..., None])


def asleep():
    """For when the wrist is down: the bitten edge of the stamp and its frame."""
    im = Image.new("RGB", (WIDE, HIGH))
    m = edges()
    rim = ImageChops.subtract(m, m.filter(ImageFilter.MinFilter(5)))
    im.paste((104, 98, 84), (0, 0), rim)
    ImageDraw.Draw(im).rectangle([31, 31, 528, 442], outline=(56, 52, 44), width=2)
    im = im.rotate(TILT, Image.BICUBIC, expand=True)
    out = Image.new("RGB", (S, S))
    out.paste(im, (466 - im.width // 2, 330 - im.height // 2))
    return out


def make():
    table, mark = desk(), postmark()
    save("stamps", "desk", table)
    save("stamps", "asleep", asleep(), False)
    for i, (hut, ink) in enumerate(STAMPS):
        im = whole(hut, ink, table, mark)
        for n in bake.SIZES:
            k = n / S
            left, top, right, foot = (round(v * k) for v in BOX)
            bake.grain(im.resize((n, n), Image.LANCZOS)).crop((left, top, right, foot)).save(bake.FACES / f"stamps/sizes/{n}/drawables/hut{i}.png", optimize=True)
        if i == 1:
            icon("stamps", im, (180, 110, 660, 590))
    fonts("stamps", size=88, weight=300)
    bake.fonts(bake.FACES / "stamps/sizes", "mark", "Jost[wght]", 14, "".join(chr(c) for c in range(32, 127)), weight=700)


if __name__ == "__main__":
    make()
