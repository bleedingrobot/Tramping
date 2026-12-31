"""Bakes real photos of the Tararuas for the light watch face into watch-faces/light/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_light.py <folder holding Jost[wght].ttf>

The photos are by Geoff McKay, Creative Commons Attribution 2.0 (https://creativecommons.org/licenses/by/2.0/). They are
cropped, coloured and darkened here, and Mitre Peak has more sky added above it. Keep the credit in the store listing.
"""
import io
import urllib.request

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, label, median_filter

import bake

S = 932  # drawn at twice the size
OUT = bake.FACES / "light/sizes"
PHOTOS = {  # flickr.com/photos/129472387@N07/<the number at the start of each name>
    "ridges": "65535/53184239319_9288ef89fb_b.jpg",  # "Tararuas", from above Waiopehu Hut
    "mitre": "65535/53275188181_bd42ba2498_b.jpg",  # "Mitre Peak - Tararua Range", from Peggys Peak
    "kapiti": "65535/53185672064_720f7ff1ef_b.jpg",  # "Kāpiti Island", from above Waiopehu Hut
}
MITRE_SKY = 141  # rows of sky added above Mitre Peak, so that the time fits behind it
yy, xx = np.mgrid[0:S, 0:S].astype(float)


def photo(name):
    ask = urllib.request.Request("https://live.staticflickr.com/" + PHOTOS[name], headers={"User-Agent": "photo-check/1.0"})
    return np.asarray(Image.open(io.BytesIO(urllib.request.urlopen(ask, timeout=30).read())).convert("RGB")).astype(float)


def crop(a, x, y, size):
    return Image.fromarray(a.clip(0, 255).astype(np.uint8)).crop((x, y, x + size, y + size)).resize((S, S), Image.LANCZOS)


def grade(im, tint=(1, 1, 1), colour=1., edge=.4, foot=None, behind=None):
    """Tints a photo and darkens its rim. Foot is where to start darkening for the small words, behind is the middle of the time."""
    a = np.asarray(im).astype(float) / 255
    grey = a.mean(-1, keepdims=True)
    a = (grey + (a - grey) * colour) * np.array(tint)
    a *= 1 - edge * np.clip((np.hypot(xx - 466, yy - 466) - 250) / 216, 0, 1)[..., None] ** 1.6
    if foot:
        a *= 1 - .5 * np.clip((yy - foot) / 130, 0, 1)[..., None]
    if behind:
        a *= 1 - .2 * np.exp(-((yy - behind) / 90) ** 2 - ((xx - 466) / 300) ** 4)[..., None]
    return Image.fromarray((a.clip(0, 1) * 255).astype(np.uint8))


def with_sky(a):
    """Carries the clear sky on upwards, getting deeper."""
    row = blur(a[:14], (0, 60, 0)).mean(0)
    up = np.linspace(1, 0, MITRE_SKY)[:, None, None]
    grain = np.random.default_rng(1).normal(0, 1.1, (MITRE_SKY, a.shape[1], 1))
    return np.vstack([row[None] * (1 - up * np.array([.55, .42, .24])) + grain, a])


def tops(im):
    """Where the land starts in each column of the Mitre Peak picture."""
    a = np.asarray(im).astype(float)
    part, _ = label((a[..., 2] > a[..., 0] + 14) & (a[..., 2] > 95))
    sky = part == part[5, S // 2]
    return median_filter(np.where((~sky).any(0), (~sky).argmax(0), S), 9)


def save(im, name, coloured=True):
    for n in bake.SIZES:
        small = im.resize((n, n), Image.LANCZOS)
        (bake.grain(small) if coloured else small).save(OUT / f"{n}/drawables/{name}.png", optimize=True)


def peak(day, top):
    """The part of the peak that stands in front of the time. Watches that can't blend get one with a hard edge."""
    cover = np.clip(yy - top[None] + .5, 0, 1)
    for n in bake.SIZES:
        a = np.asarray(bake.grain(day.resize((n, n), Image.LANCZOS)))
        m = np.asarray(Image.fromarray((cover * 255).astype(np.uint8)).resize((n, n), Image.LANCZOS))
        box = (0, round(PEAK[0] * n / bake.FULL), n, round(PEAK[1] * n / bake.FULL))
        for folder, alpha in [(f"{n}", m)] + ([(f"{n}-plain", (m > 127) * np.uint8(255))] if n in bake.PLAIN else []):
            Image.fromarray(np.dstack([a, alpha])).crop(box).save(OUT / f"{folder}/drawables/peak.png", optimize=True)


PEAK = (150, 200)  # the rows of the screen it covers, on a screen 466 across. Keep in step with LightView.mc


def asleep(top):
    """For when the wrist is down: black, but for the line of Mitre Peak, fading out at each end."""
    a = np.zeros((S, S, 3))
    line = blur(top.astype(float), 1.5)
    fade = np.clip((np.arange(S) - 268) / 90, 0, 1) * np.clip((632 - np.arange(S)) / 90, 0, 1)  # beyond these the far hills are too like the sky to follow
    steep = np.hypot(1, np.gradient(line))
    a += (np.clip(1.6 - np.abs(yy - line[None]) / steep, 0, 1) * fade)[..., None] * np.array((150, 114, 62))
    return Image.fromarray(a.astype(np.uint8))


def icon(im):
    im = im.crop((236, 236, 696, 696)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "light/resources/drawables/icon.png")


if __name__ == "__main__":
    for n in [f"{n}" for n in bake.SIZES] + [f"{n}-plain" for n in bake.PLAIN]:
        for d in ("drawables", "fonts"):
            if d == "drawables" or "plain" not in n:
                (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
    ridges = crop(photo("ridges"), 120, 0, 576)
    save(grade(ridges, (.98, 1, 1.04), 1.12, .45, 660, 236), "dawn")
    save(grade(ridges, (.42, .5, .66), .95, .45, 660), "night")
    save(grade(crop(photo("kapiti"), 381, 0, 511), (1, 1, 1), 1.12, .4, None, 356), "dusk")
    mitre = crop(with_sky(photo("mitre")), 256, 0, 640)
    top = tops(mitre)
    day = grade(mitre, (1, 1, 1), 1.05, .3, 600)
    save(day, "day")
    peak(day, top)
    save(asleep(top), "asleep", False)
    icon(day)
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "time", "Jost[wght]", 115, "0123456789:", weight=300)
    bake.fonts(OUT, "time_thin", "Jost[wght]", 115, "0123456789:", weight=200)
    bake.fonts(OUT, "time_bold", "Jost[wght]", 136, "0123456789", weight=600)
    bake.fonts(OUT, "date", "Jost[wght]", 17, words, weight=450, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 16, words, weight=450, apart=1)
