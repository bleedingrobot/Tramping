"""Bakes the hills, the sky and the list of stars for the star trails watch face into watch-faces/stars/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_stars.py <folder holding Jost[wght].ttf>

The hills are the real ones, looking due south from Dundas towards Mitre. The watch draws the stars itself, turning
around the south celestial pole. They are Hipparcos stars, by way of d3-celestial, from src/data/sky/stars.bin.
"""
import json
import struct

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur

import bake
import ridge

S = 932  # drawn at twice the size
OUT = bake.FACES / "stars/sizes"
POLE = (233, 190)  # the point the sky turns around, and pixels to a degree. Keep in step with StarsView.mc.
SPREAD = 4.15
SKIES = {
    "night": [(0, (4, 8, 22)), (.3, (6, 14, 34)), (.62, (16, 38, 70))],
    "twilight": [(0, (10, 16, 46)), (.25, (30, 38, 84)), (.42, (104, 66, 104)), (.56, (214, 112, 84)), (.64, (248, 176, 104))],
    "day": [(0, (3, 14, 40)), (.28, (8, 40, 84)), (.48, (34, 92, 134)), (.62, (146, 186, 196))],
}


def stars():
    """The brighter stars that come over these hills, each packed in one number: how far round, how far from the pole,
    how bright (0 to 3, 3 the brightest) and whether it is a warm colour."""
    out = []
    for ra, dec, mag, bv in struct.iter_unpack("<HhBB", (bake.ROOT / "src/data/sky/stars.bin").read_bytes()):
        mag, away = mag / 25 - 2, 90 + dec / 32767 * 90
        if mag < 4.3 and .8 < away < 66:
            bright = 3 if mag < 1.7 else 2 if mag < 2.7 else 1 if mag < 3.6 else 0
            out.append(round(ra / 65536 * 3600) % 3600 << 16 | round(away * 100) << 3 | bright << 1 | (bv / 100 - .4 > .8))
    return out[::-1]  # the brightest last, on top


VIEW = dict(c=181, half=15, ex=2.0, horizon=640)
HILLS = {"hills": ((3, 4, 8), (22, 34, 54)), "hills_day": ((5, 22, 34), (92, 136, 156))}  # near and far, by night and by day


def hills():
    hit, dist, *_ = ridge.scene(**VIEW, d0=1200)
    far = (1 - np.exp(-(dist - 1500) / 9000)).clip(0, 1)[..., None]
    solid = blur(hit.astype(float), .8)
    return hit, {name: np.dstack([np.array(near, float) * (1 - far) + np.array(off, float) * far, solid * 255]) for name, (near, off) in HILLS.items()}


def fitted(a, n):
    return Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA").resize((n, n), Image.LANCZOS)


def cut(im):
    """Hills that are there or not, as some watches can't blend an edge."""
    a = np.array(im)
    a[..., 3] = (a[..., 3] > 127) * 255
    return Image.fromarray(a)


def icon(sky, land, points):
    im = Image.fromarray(sky.astype(np.uint8)).convert("RGBA")
    d = ImageDraw.Draw(im)
    cx, cy, k = POLE[0] * 2, POLE[1] * 2, SPREAD * 2
    for p in points[::3] + points[-14:]:
        r = (p >> 3 & 8191) / 100 * k
        a = (p >> 16) / 10 - 153
        d.arc([cx - r, cy - r, cx + r, cy + r], a, a + 34, fill=(255, 224, 190) if p & 1 else (206, 226, 255), width=4 + (p >> 1 & 3) * 3)
    im.alpha_composite(fitted(land, S))
    im = im.convert("RGB").crop((136, 60, 796, 720)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "stars/resources/drawables/icon.png")


def make():
    points = stars()
    print(len(points), "stars")
    (bake.FACES / "stars/resources/stars.json").write_text(json.dumps(points))
    hit, land = hills()
    top = np.where(hit.any(0), hit.argmax(0), S)
    line = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(line)
    d.polygon([(0, S)] + [(x, int(y)) for x, y in enumerate(top)] + [(S, S)], fill=(0, 0, 0, 255))
    d.line([(x, float(y)) for x, y in enumerate(blur(top.astype(float), 1))], fill=(56, 78, 104, 255), width=3, joint="curve")
    at = np.arange(S) / S
    skies = {name: np.repeat(np.stack([np.interp(at, [p for p, _ in look], [c[k] for _, c in look]) for k in range(3)], -1)[:, None], S, 1) for name, look in SKIES.items()}
    icon(skies["night"], land["hills"], points)
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        for name, a in land.items():
            cut(fitted(a, n)).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
        cut(fitted(np.asarray(line).astype(float), n)).save(OUT / f"{n}/drawables/asleep.png", optimize=True)
        for name, sky in skies.items():
            bake.grain(Image.fromarray(sky.astype(np.uint8)).resize((n, n), Image.LANCZOS)).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "time", "Jost[wght]", 74, "0123456789:", weight=300)
    bake.fonts(OUT, "time_thin", "Jost[wght]", 74, "0123456789:", weight=200)
    bake.fonts(OUT, "date", "Jost[wght]", 17, words, weight=450, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 16, words, weight=450, apart=1)


if __name__ == "__main__":
    ridge.stand(-40.7165, 175.4660)
    make()
