"""Bakes the Tararua skyline as an old travel poster, for the print watch face, into watch-faces/print/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_print.py <folder holding Jost[wght].ttf>

The ridges are the real ones seen from the Masterton side, as in ridge.py, but each band of distance is one flat colour
with mist in the valley behind it.
"""
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur

import bake
from ridge import noise, scene

S = 932  # drawn at twice the size
OUT = bake.FACES / "print/sizes"
C = lambda *v: np.array(v, float)
BANDS = (5000, 7500, 10500, 14500, 20000, 30000)  # metres away
VIEW = dict(half=14, ex=2.6, horizon=640)
LOOKS = {
    "dawn": dict(sky=[(0, (38, 62, 104)), (.3, (150, 150, 168)), (.5, (244, 190, 160)), (.68, (252, 222, 184))], far=(186, 148, 160), near=(22, 40, 66), mist=(252, 226, 200), sun=(226, 72, 48), at=(240, 398, 62)),
    "day": dict(sky=[(0, (34, 104, 140)), (.35, (126, 186, 190)), (.68, (240, 234, 206))], far=(136, 176, 176), near=(16, 58, 60), mist=(242, 238, 214)),
    "dusk": dict(sky=[(0, (44, 28, 70)), (.3, (142, 56, 92)), (.5, (232, 106, 72)), (.68, (252, 186, 100))], far=(190, 86, 88), near=(30, 18, 46), mist=(250, 166, 104), sun=(255, 226, 150), at=(650, 392, 70), lit=True),
    "night": dict(sky=[(0, (8, 14, 34)), (.4, (20, 36, 70)), (.68, (58, 84, 120))], far=(48, 72, 108), near=(6, 12, 26), mist=(96, 122, 154), lit=True),
}


def between(a, b, t):
    out = {k: C(*a[k]) * (1 - t) + C(*b[k]) * t for k in ("far", "near", "mist")}
    at = lambda s, p: C(*[np.interp(p, [q for q, _ in s["sky"]], [c[k] for _, c in s["sky"]]) for k in range(3)])
    return {**out, "sky": [(p, at(a, p) * (1 - t) + at(b, p) * t) for p in (0, .3, .5, .68)], "lit": True}


LOOKS["nightfall"] = between(LOOKS["dusk"], LOOKS["night"], .6)


def ridges():
    hit, dist, *_ = scene(**VIEW)
    out = []
    for far in BANDS:
        m = hit & (dist < far)
        out.append(blur(np.where(m.any(0), m.argmax(0), S).astype(float), 1.6))
    return out


def spur():
    """The dark ground in front, with tussock and a hut, and where the hut's windows are."""
    x = np.arange(S)
    top = 626 + 26 * np.sin((x - 120) / 210) + 10 * np.sin(x / 61 + 1) - 34 * np.exp(-((x - 690) / 120) ** 2)
    im = Image.new("L", (S * 2, S * 2))
    d = ImageDraw.Draw(im)
    d.polygon([(0, S * 2)] + [(int(a) * 2, b * 2) for a, b in zip(x, top)] + [(S * 2, S * 2)], fill=255)
    r = np.random.default_rng(5)
    for _ in range(1500):
        a = r.random() * S
        b = top[int(a)] * 2 + 4
        tall = 10 + r.random() * 24
        d.line([(a * 2, b + 6), (a * 2 + (r.random() - .35) * tall * .9, b - tall)], fill=255, width=2)
    hx, hy = 1280, int(top[680]) * 2 + 6
    d.polygon([(hx + a, hy - b) for a, b in ((0, 0), (0, 46), (-12, 46), (26, 86), (128, 86), (152, 46), (140, 46), (140, 0))], fill=255)
    d.rectangle([hx + 100, hy - 112, hx + 110, hy - 80], fill=255)
    windows = np.zeros((S, S))
    for a in (34, 51):
        windows[hy // 2 - 19:hy // 2 - 10, hx // 2 + a:hx // 2 + a + 11] = 1
    return np.asarray(im.resize((S, S), Image.LANCZOS)).astype(float)[..., None] / 255, windows


def draw(p, tops, ground):
    yy, xx = np.mgrid[0:S, 0:S].astype(float)
    im = np.stack([np.interp(yy / S, [q for q, _ in p["sky"]], [c[k] for _, c in p["sky"]]) for k in range(3)], -1)
    if "sun" in p:
        x, y, r = p["at"]
        away = np.hypot(xx - x, yy - y)
        im += (np.exp(-np.maximum(away - r, 0) / 90) * .30)[..., None] * (C(*p["sun"]) - im)
        disc = np.clip(r - away + .5, 0, 1)[..., None]
        im = im * (1 - disc) + C(*p["sun"]) * disc
    mist, near, far = C(*p["mist"]), C(*p["near"]), C(*p["far"])
    for q, (cy, cx, w, h, a) in enumerate([(300, 250, 300, 7, .5), (322, 330, 220, 5, .4), (262, 690, 260, 7, .45), (400, 620, 330, 6, .5), (424, 200, 260, 6, .45)]):
        cloud = 1 - ((xx - cx) / w) ** 2 - ((yy - cy - 3 * np.sin(xx / 60 + q)) / h) ** 2
        im += (np.clip(cloud * 2.2, 0, 1) * a)[..., None] * (mist - im)
    for i in range(len(tops) - 1, -1, -1):
        f = i / (len(tops) - 1)
        top = tops[i][None, :]
        flat = near * (1 - f ** .75) + far * f ** .75
        level = blur(tops[i], 45)[None, :]  # mist lies level, so it doesn't follow every notch in the tops
        k = np.clip((yy - level) / (120 + 30 * f), 0, 1) ** 1.35 * (.86 * (.35 + .65 * min(1, f * 2)) if i else 0)
        k = k * (1 + 1.4 * blur(np.random.default_rng(i).standard_normal((S, S)), (7, 90), mode="wrap")).clip(.6, 1.2)
        face = flat * (1 - k[..., None]) + mist * k[..., None]
        edge = np.clip(1 - np.abs(yy - top - 1.5) / 1.6, 0, 1)[..., None] * .35
        face = face * (1 - edge) + near * .7 * edge
        m = np.clip(yy - top + .5, 0, 1)[..., None]
        im = im * (1 - m) + face * m
    shape, windows = ground
    im = im * (1 - shape) + near * .62 * shape
    if p.get("lit"):
        w = windows[..., None]
        im = im * (1 - w) + C(255, 190, 92) * w + (blur(windows, 16) * 2.6 + blur(windows, 5) * .5)[..., None] * C(255, 150, 60)
    im += (noise(S, S, .8, .8, 3) * 2.2 + noise(S, S, 1, 26, 4) * 1.8)[..., None]  # the paper it is printed on
    return Image.fromarray(im.clip(0, 255).astype(np.uint8))


def asleep(tops, windows):
    """For when the wrist is down: black, but for the lines of three ridges and the hut's windows."""
    im = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(im)
    for i, colour in ((5, (120, 60, 66)), (3, (84, 44, 60)), (1, (54, 32, 50))):
        d.line([(x, float(y)) for x, y in enumerate(tops[i])], fill=colour, width=3, joint="curve")
    a = np.array(im)
    a[windows > 0] = (200, 140, 60)
    return Image.fromarray(a)


def icon(im):
    im = im.crop((400, 260, 860, 720)).resize((260, 260), Image.LANCZOS)
    m = Image.new("L", im.size)
    ImageDraw.Draw(m).ellipse([0, 0, 259, 259], fill=255)
    out = Image.new("RGB", im.size)
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(bake.FACES / "print/resources/drawables/icon.png")


def make():
    tops, ground = ridges(), spur()
    for n in bake.SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
        asleep(tops, ground[1]).resize((n, n), Image.LANCZOS).save(OUT / f"{n}/drawables/asleep.png", optimize=True)
    for name, look in LOOKS.items():
        im = draw(look, tops, ground)
        for n in bake.SIZES:
            bake.grain(im.resize((n, n), Image.LANCZOS)).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
        if name == "dusk":
            icon(im)
    bake.lights(OUT, 120, 29, (250, 246, 228), 24, (240, 238, 220), behind=((130, 182, 184), (20, 36, 70)))
    words = "".join(chr(c) for c in range(32, 127))
    bake.fonts(OUT, "time", "Jost[wght]", 88, "0123456789:", weight=300)
    bake.fonts(OUT, "time_thin", "Jost[wght]", 88, "0123456789:", weight=200)
    bake.fonts(OUT, "date", "Jost[wght]", 17, words, weight=450, apart=3)
    bake.fonts(OUT, "words", "Jost[wght]", 16, words, weight=450, apart=1)


if __name__ == "__main__":
    make()
