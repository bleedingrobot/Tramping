"""Bakes the moon in each of its shapes, and the hills that it rises behind, for the moonrise watch face into
watch-faces/moonrise/.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_moonrise.py <folder holding Jost[wght].ttf and moon.jpg>

moon.jpg is the near side from NASA's Lunar Reconnaissance Orbiter, commons.wikimedia.org/wiki/File:Moon_nearside_LRO.jpg.
It is turned over, as the moon looks from the south.
"""
import math

import numpy as np
from PIL import Image, ImageDraw

import bake
from art import S, arr, blur, fonts, icon, pic, save, topline, xx, yy
from ridge import scene

R = 280  # half the moon's width, on paper 932 across
SHAPES = 12  # from one new moon to the next. Keep in step with MoonriseView.mc.
VIEW = dict(half=12, ex=2.2, horizon=690)
LAYERS = ((42000, (9, 12, 20)), (17000, (5, 7, 12)), (9500, (0, 0, 0)))  # nearer than this many metres, and its colour


def face_of_the_moon():
    im = Image.open(bake.FONTS / "moon.jpg").convert("L")
    seen = np.asarray(im) > 14
    rows, columns = np.where(seen.sum(1) > 30)[0], np.where(seen.sum(0) > 30)[0]
    return arr(im.crop((columns[0], rows[0], columns[-1], rows[-1])).rotate(180).resize((2 * R, 2 * R), Image.LANCZOS))[..., 0]


def moon(face, shape, warm):
    """One shape, on black: it fills from the left. Warm for when it is low."""
    v, u = (np.mgrid[0:2 * R, 0:2 * R] - R + .5) / R
    z = np.sqrt(np.clip(1 - u * u - v * v, 0, 1))
    turn = (shape / SHAPES - .5) * 2 * math.pi
    lit = np.clip((u * math.sin(turn) - v * .12 + z * math.cos(turn)) * 3.2 + .04, 0, 1) ** .8
    light = np.clip((face - 18) / 150, 0, 1.15) ** .85 * 250 * (lit + .05 * (1 - lit))  # the dark side by earthshine
    low = np.clip((v[..., None] + 1) / 2, 0, 1) * warm
    colour = np.array((244, 240, 226)) * (1 - low) + np.array((255, 170, 92)) * low
    a = np.clip(light[..., None] / 255 * colour, 0, 255)
    return np.dstack([a, (np.hypot(u, v) < 1) * 255.])


def hills():
    hit, dist, *_ = scene(**VIEW)
    a = np.zeros((S, S, 4))
    for far, colour in LAYERS:
        top = topline(hit, dist, far, .8)
        a[yy >= top[None]] = (*colour, 255)
    return a, topline(hit, dist, 42000, 1)


def sky():
    a = np.zeros((S, S, 3))
    r = np.random.default_rng(8)
    for _ in range(230):
        x, y = r.integers(3, S - 3), r.integers(3, 660)
        a[y:y + 2, x:x + 2] += r.power(.4) * 150 * (.3 + .7 * r.random())
    return pic(a)


def make():
    ground, top = hills()
    save("moonrise", "sky", sky(), False)
    face = face_of_the_moon()
    glow = np.clip(np.hypot(*(np.mgrid[0:920, 0:920] - 459.5)) - R, 0, None)
    glow = np.dstack([np.full((920, 920, 3), (230, 240, 255.)), (np.exp(-glow / 70) * 20 + np.exp(-glow / 220) * 8 - 3.8).clip(0)])
    moons = {f"{name}{i}": moon(face, i, warm) for name, warm in (("high", .2), ("low", .95)) for i in range(SHAPES)}
    for n in bake.SIZES:
        folder = bake.FACES / f"moonrise/sizes/{n}/drawables"
        small = lambda a: np.array(Image.fromarray(a.clip(0, 255).astype(np.uint8), "RGBA").resize((round(a.shape[1] * n / S / 2) * 2, round(a.shape[0] * n / S / 2) * 2), Image.LANCZOS))
        for name, a in moons.items():
            a = small(a)
            a[..., 3] = (a[..., 3] > 127) * 255  # there or not, as some watches can't blend an edge
            out = np.array(bake.grain(Image.fromarray(a[..., :3])))
            Image.fromarray(np.dstack([out * (a[..., 3:] > 0), a[..., 3]])).save(folder / f"{name}.png", optimize=True)
        land = Image.fromarray(ground.astype(np.uint8), "RGBA").resize((n, n), Image.LANCZOS)
        land = np.array(land)
        land[..., 3] = (land[..., 3] > 127) * 255
        Image.fromarray(land).save(folder / "hills.png", optimize=True)
        Image.fromarray(small(glow)).save(folder / "glow.png", optimize=True)
        if n in bake.PLAIN:
            plain = bake.FACES / f"moonrise/sizes/{n}-plain/drawables"
            plain.mkdir(parents=True, exist_ok=True)
            Image.new("RGBA", (2, 2)).save(plain / "glow.png")
    # wrist down: the line of the tops, and the rim of the moon behind them
    im = Image.new("RGB", (S, S))
    d = ImageDraw.Draw(im)
    d.ellipse([466 - R, 330 - R, 466 + R, 330 + R], outline=(92, 84, 70), width=3)
    d.polygon([(0, S)] + [(x, float(y)) for x, y in enumerate(top)] + [(S, S)], fill=(0, 0, 0))
    d.line([(x, float(y)) for x, y in enumerate(top)], fill=(74, 84, 104), width=3, joint="curve")
    save("moonrise", "asleep", im, False)
    # the icon: a nearly full moon rising
    whole = Image.new("RGB", (S, S))
    disc = Image.fromarray(moon(face, 6, .95).clip(0, 255).astype(np.uint8), "RGBA")
    whole.paste(disc, (466 - R, 400 - R), disc)
    land = Image.fromarray(ground.astype(np.uint8), "RGBA")
    whole.paste(land, (0, 0), land)
    icon("moonrise", whole, (146, 90, 786, 730))
    fonts("moonrise", size=85, weight=200, thin=200)


if __name__ == "__main__":
    make()
