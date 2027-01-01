"""Bakes the pictures, numerals and icon for the skyline watch face into watch-faces/skyline/ and shared/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake.py <folder holding the BarlowCondensed .ttf files>

Barlow Condensed is by Jeremy Tribby, SIL Open Font License, from github.com/google/fonts (ofl/barlowcondensed).
"""
import math
import pathlib
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont

from ridge import S, SC, fore, paint, scene

FULL = 466  # the fēnix 9 Pro 51 mm screen, which everything is laid out for
SIZES = (360, 390, 416, 454, FULL)  # the screens these fit, in pixels across
PLAIN = (390, 416)  # sizes where some watches can't blend a glow, so the sun and moon have none
FACES = pathlib.Path(__file__).resolve().parents[2] / "watch-faces"
ROOT = FACES.parent
OUT = FACES / "skyline/sizes"
VIEW = {}  # how ridge.py looks at the tops
ASLEEP_TOP = 207  # how far down the picture for a lowered wrist starts. Keep in step with SkylineView.mc.
FONTS = pathlib.Path(sys.argv[1])


def mix(a, b, t):
    """A sky and light part way between two others."""
    ps = sorted({p for p, _ in a["sky"]} | {p for p, _ in b["sky"]})
    at = lambda s, p: np.array([np.interp(p, [q for q, _ in s["sky"]], [c[k] for _, c in s["sky"]]) for k in range(3)])
    out = {"sky": [(p, at(a, p) * (1 - t) + at(b, p) * t) for p in ps], "stars": 0}
    for k in ("light", "amb", "haze", "fg", "hz"):
        out[k] = a[k] * (1 - t) + b[k] * t
    out["sun"] = tuple(np.array(a["sun"]) * (1 - t) + np.array(b["sun"]) * t)
    return out


C = lambda *v: np.array(v, float)
SC["golden"] = dict(sky=[(0, C(44, 78, 140)), (.35, C(120, 146, 184)), (.6, C(232, 194, 150)), (.76, C(255, 222, 164))], sun=(318, 24),
                    light=C(255, 206, 136), amb=C(82, 78, 98), haze=C(222, 186, 150), hz=.6, stars=0, fg=C(44, 36, 20))
FRAMES = {  # name: (look, is the hut lit)
    "night": (SC["night"], True),
    "first_light": ({**mix(SC["night"], SC["dawn"], .42), "stars": 1}, True),
    "sunrise": (SC["dawn"], False),
    "morning": (mix(SC["dawn"], SC["day"], .55), False),
    "day": (SC["day"], False),
    "golden": (SC["golden"], False),
    "sunset": (SC["dusk"], True),
    "nightfall": ({**mix(SC["dusk"], SC["night"], .62), "stars": 1}, True),
}
HUT = {"night": "night", "first_light": "dusk", "sunrise": "dawn", "morning": "day", "day": "day", "golden": "dawn", "sunset": "dusk", "nightfall": "night"}


def arc(im):
    """The dotted path that the sun and moon follow. Keep in step with arcX and arcY in SkylineView.mc."""
    d = ImageDraw.Draw(im, "RGBA")
    for q in range(1, 60):
        a = math.pi * q / 60
        x, y = 2 * (233 + 200 * math.cos(a)), 2 * (218 - 188 * math.sin(a))
        d.ellipse([x - 2, y - 2, x + 2, y + 2], fill=(255, 255, 255, 70))
    return im


def grain(im):
    """Fits a picture to the screen's 65,536 colours with a fine grain, so that the sky has no bands."""
    a = np.asarray(im).astype(float)
    r = np.random.default_rng(1)
    noise = r.random(a.shape[:2]) + r.random(a.shape[:2]) - 1  # the same for all three colours, so it isn't speckled
    for k, levels in enumerate((31, 63, 31)):
        a[..., k] = np.round((np.round(a[..., k] / 255 * levels + noise * .5)).clip(0, levels) * 255 / levels)
    return Image.fromarray(a.astype(np.uint8))


def pictures():
    ground = scene(**VIEW)
    for name, (look, lit) in FRAMES.items():
        im = arc(fore(paint(ground, look), {**look, "n": HUT[name]}, lit))
        for n in SIZES:
            grain(im.resize((n, n), Image.LANCZOS)).save(OUT / f"{n}/drawables/{name}.png", optimize=True)
    asleep(ground[0])


def asleep(hit):
    """For when the wrist is down: black, but for the line of the tops and the hut's windows."""
    im = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(im)
    line = [(x, int(np.argmax(hit[:, x]))) for x in range(S)]
    d.line(line, fill=(150, 78, 40), width=4, joint="curve")
    hx, hy, w, h, dp = 655, 650, 105, 46, 37  # half the numbers in fore()
    wall = (120, 50, 20)
    for p in ([(hx, hy), (hx + w, hy), (hx + w, hy - h), (hx, hy - h), (hx, hy)], [(hx, hy), (hx - dp, hy), (hx - dp, hy - h), (hx - dp / 2, hy - h - 28), (hx, hy - h)],
              [(hx - dp / 2, hy - h - 28), (hx + w - dp / 2, hy - h - 28), (hx + w, hy - h)]):
        d.line(p, fill=wall, width=3)
    for a in (50, 77):
        d.rectangle([hx + a, hy - 33, hx + a + 21, hy - 16], fill=(255, 196, 96))
    top = ASLEEP_TOP
    assert min(y for _, y in line) // 2 > top
    for n in SIZES:
        im.resize((n, n), Image.LANCZOS).crop((0, round(top * n / FULL), n, round(332 * n / FULL))).save(OUT / f"{n}/drawables/asleep.png", optimize=True)


def lights(folder=OUT, n=72, sun=15, sun_tint=(255, 219, 150), moon=13, moon_tint=(224, 230, 246), behind=None, halo=1):
    """The sun, and seven shapes of the moon as they look from the south: it fills from the left. Pictures n across, holding discs of these radii.
    Behind is the usual sky by day and by night, which smooths the edges on watches that can't blend. Halo is how strong the glow is."""
    k = 8
    def glow(name, shape, tint, soft, strength):
        big = shape.resize((n * k, n * k))
        around = np.asarray(big.filter(ImageFilter.GaussianBlur(soft * k))).astype(float) * strength * halo
        a = np.maximum(around, np.asarray(big)).clip(0, 255)
        out = np.zeros((n * k, n * k, 4))
        out[..., :3], out[..., 3] = tint, a
        for s in SIZES:
            m = round(n * s / FULL / 2) * 2
            light = Image.fromarray(out.astype(np.uint8), "RGBA").resize((m, m), Image.LANCZOS)
            light.save(folder / f"{s}/drawables/{name}.png")
            if s in PLAIN:
                (folder / f"{s}-plain/drawables").mkdir(parents=True, exist_ok=True)
                a = np.full((m, m, 4), (*tint, 0), np.uint8)
                cover = np.asarray(shape.resize((m, m), Image.LANCZOS)) / 255
                a[..., 3] = (cover > (.12 if behind else .5)) * 255
                if behind:
                    sky = np.array(behind[name != "sun"], float)
                    a[..., :3] = sky + (np.array(tint) - sky) * cover[..., None]
                Image.fromarray(a).save(folder / f"{s}-plain/drawables/{name}.png", optimize=True)
    c, r = n * k / 2, sun * k
    disc = Image.new("L", (n * k, n * k))
    ImageDraw.Draw(disc).ellipse([c - r, c - r, c + r, c + r], fill=255)
    glow("sun", disc, sun_tint, 8, .9)
    r = moon * k
    yy, xx = np.mgrid[0:n * k, 0:n * k] + .5
    u, v = (xx - c) / r, (yy - c) / r
    inside = u * u + v * v < 1
    edge = np.sqrt(np.clip(1 - v * v, 0, 1))
    for i in range(1, 8):
        phase = i / 8
        bend = math.cos(2 * math.pi * phase) * edge
        lit = inside & ((u < -bend) if phase < .5 else (u > bend))
        if phase == .5:
            lit = inside
        glow(f"moon{i}", Image.fromarray((lit * 255).astype(np.uint8)), moon_tint, 5, .45)


def fonts(folder, name, file, size, chars, sizes=SIZES, **how):
    for n in sizes:
        font(folder / f"{n}/fonts", name, file, round(size * n / FULL), chars, **how)


def font(out, name, file, size, chars, weight=None, apart=0, shadow=False):
    """One font in the BMFont form that Garmin's compiler reads, with its letters set apart by some pixels. A shadow font
    holds only the soft shadow that each letter of cut paper throws down and to the right."""
    f = ImageFont.truetype(str(FONTS / f"{file}.ttf"), size)
    if weight:
        f.set_variation_by_axes([weight])
    up, down = f.getmetrics()
    x = y = row = 0
    wide = 1024 if shadow else 512
    room = round(size * .14) if shadow else 0  # for the shadow to spread into
    cells = []
    for ch in chars:
        l, t, r, b = (v + k * room for v, k in zip(f.getbbox(ch, anchor="ls"), (-1, -1, 1, 1)))
        w, h = max(1, r - l), max(1, b - t)
        if x + w + 2 > wide:
            x, y, row = 0, y + row + 2, 0
        cells.append((ch, x, y, w, h, l, t + up, round(f.getlength(ch)) + apart, t))
        x, row = x + w + 2, max(row, h)
    sheet = Image.new("L", (wide, y + row + 1))
    d = ImageDraw.Draw(sheet)
    lines = [f'info face="{name}" size={size} bold=0 italic=0 charset="" unicode=1 stretchH=100 smooth=1 aa=1 padding=0,0,0,0 spacing=1,1 outline=0',
             f"common lineHeight={up + down} base={up} scaleW={wide} scaleH={sheet.height} pages=1 packed=0 alphaChnl=0 redChnl=4 greenChnl=4 blueChnl=4",
             f'page id=0 file="{name}.png"', f"chars count={len(cells)}"]
    for ch, x, y, w, h, l, t, adv, raw in cells:
        if shadow:
            cell = Image.new("L", (w, h))
            ImageDraw.Draw(cell).text((-l, -raw), ch, font=f, fill=255, anchor="ls")
            soft = lambda part: np.asarray(ImageChops.offset(cell, round(size * part * .7), round(size * part)).filter(ImageFilter.GaussianBlur(size * part * .7))).astype(float)
            sheet.paste(Image.fromarray((soft(.045) * .62 + soft(.014) * .5).clip(0, 205).astype(np.uint8)), (x, y))
        else:
            d.text((x - l, y - raw), ch, font=f, fill=255, anchor="ls")
        lines.append(f"char id={ord(ch)} x={x} y={y} width={w} height={h} xoffset={l} yoffset={t} xadvance={adv} page=0 chnl=15")
    sheet.save(out / f"{name}.png", optimize=True)
    (out / f"{name}.fnt").write_text("\n".join(lines) + "\n")
    print(name, "line height", up + down, "base", up)


def icon():
    im = Image.open(OUT / f"{FULL}/drawables/sunset.png").crop((250, 215, 420, 385)).resize((240, 240), Image.LANCZOS)
    m = Image.new("L", (240, 240))
    ImageDraw.Draw(m).ellipse([0, 0, 239, 239], fill=255)
    out = Image.new("RGB", (240, 240))
    out.paste(im, (0, 0), m)
    out.resize((65, 65), Image.LANCZOS).save(OUT.parent / "resources/drawables/icon.png")


def make(shared=True):
    for n in SIZES:
        for d in ("drawables", "fonts"):
            (OUT / f"{n}/{d}").mkdir(parents=True, exist_ok=True)
    pictures()
    lights(OUT)
    icon()
    words = "".join(chr(c) for c in range(32, 127))
    fonts(OUT, "time", "BarlowCondensed-SemiBold", 124, "0123456789:")
    fonts(OUT, "value", "BarlowCondensed-SemiBold", 34, words)
    if not shared:
        return
    folder = FACES / "shared/sizes"
    fonts(folder, "time_thin", "BarlowCondensed-Light", 124, "0123456789:")
    fonts(folder, "label", "BarlowCondensed-Medium", 21, words)
    fonts(folder, "date", "BarlowCondensed-SemiBold", 25, words)


if __name__ == "__main__":
    make()
