"""Bakes the Taranaki watch faces into watch-faces/taranaki/. Each is the Tararua face of the same name, looking at
Taranaki Maunga instead.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_taranaki.py <folder holding the fonts and moon.jpg that the others need> [face ...]

The mountain is the real one: from the Stratford side, with Fanthams Peak on its left, or from the north over the Pouākai
Range. Stained glass has a made-up cone in its shape. The snow is drawn from about 1700 m up all year.
"""
import sys

import numpy as np

import bake

bake.FACES = bake.FACES / "taranaki"  # before the others are imported, as they work out their folders from it

import ridge  # noqa: E402
from dem import grid  # noqa: E402

BOX = (-39.0, -39.6, 173.7, 174.45)
EAST, NORTH, PLYMOUTH = (-39.335, 174.30), (-39.06, 174.10), (-39.10, 174.066)
SUMMIT = (-39.2968, 174.0634)


def skyline():
    ridge.stand(*EAST)
    ridge.SNOW = 1700
    bake.OUT = bake.FACES / "skyline/sizes"
    bake.VIEW = dict(c=281, half=17, ex=1.55, horizon=672, d0=1500)
    bake.make(shared=False)


def ink():
    import bake_ink as b
    ridge.stand(*NORTH)
    b.VIEW = dict(c=185, half=11.5, ex=1.9, horizon=600, d0=1500)
    b.BANDS = (9000, 15500, 19000, 24500, 42000)
    b.LOOKS["dusk"] = (*b.LOOKS["dusk"][:2], (700, 330))
    b.LOOKS["dawn"] = (*b.LOOKS["dawn"][:2], (232, 330))
    b.make()


def poster():
    import bake_print as b
    ridge.stand(*NORTH)
    b.VIEW = dict(c=185, half=11.5, ex=1.55, horizon=640, d0=1500)
    b.BANDS = (8000, 13000, 16500, 19500, 24500, 42000)
    b.LOOKS["dusk"]["at"], b.LOOKS["dawn"]["at"] = (690, 330, 64), (230, 380, 58)
    b.make()


def woodblock():
    import bake_woodblock as b
    ridge.stand(*EAST)
    b.VIEW = dict(c=281, half=15, ex=2.0, horizon=600, d0=1500)
    b.far = (5000, 8000, 11500, 14500, 42000)
    b.SNOW = (1650, {"dawn": ((255, 226, 214), (214, 170, 186)), "day": ((250, 248, 240), (176, 204, 220)), "dusk": ((255, 206, 160), (206, 120, 128)), "night": ((170, 190, 210), (92, 122, 156))})
    for look, colours in (("dawn", ((176, 128, 146), (126, 98, 136))), ("day", ((104, 138, 142), (70, 104, 120))), ("dusk", ((164, 88, 98), (118, 60, 90))), ("night", ((50, 76, 106), (36, 58, 88)))):
        b.LOOK[look]["land"][4] = colours  # darker, so that the snow shows
    b.LOOK["dusk"]["sun"], b.LOOK["night"]["sun"] = ((214, 62, 44), (700, 280), 84), ((236, 226, 190), (250, 180), 56)
    b.make()


def glass():
    import bake_glass as b
    b.PEAKS = [((752, 420), 560, 980, 600, .34, 0), ((288, 352), 20, 560, 604, .5, 2), ((482, 196), 30, 946, 612, .46, 1)]
    for look, at in (("dawn", (740, 230)), ("day", (740, 190)), ("dusk", (210, 220)), ("night", (740, 180))):
        b.LOOKS[look]["at"] = at
    b.make()


def lines():
    import bake_lines as b
    (b.LAT, b.LON), b.BOX = SUMMIT, BOX
    b.UP, b.METRES, b.MIDDLE = 0, 20, 300
    land = b.ground()
    b.make(land, np.clip((land - 330) * .62 + 140, 0, None))  # the mountain is taller than the Tararuas, and starts higher


def paper():
    import bake_paper as b
    b.STEP, b.SCALE, b.CONTOURS = 125, .9, (1300, 2000)
    b.LOOKS["day"] = [(0, (12, 40, 40)), (.2, (24, 74, 62)), (.4, (74, 122, 86)), (.55, (150, 148, 112)), (.7, (150, 140, 136)), (.8, (214, 220, 224)), (1, (255, 255, 255))]
    b.face("paper", -39.302, SUMMIT[1], (510, 666), True)


def stars():
    import bake_stars as b
    ridge.stand(*PLYMOUTH)
    b.VIEW = dict(c=180, half=15, ex=1.35, horizon=640)
    b.make()


def stamps():
    import bake_stamps as b
    b.RANGE, b.TOWN, b.DESK = "taranaki", "STRATFORD", (38, 50, 66)
    b.STAMPS = [("syme-hut", b.BLUE), ("holly-hut", b.RED), ("pouakai-hut", b.GREEN), ("maketawa-hut", b.BROWN), ("kahui-hut", b.BLUE), ("waingongoro-hut", b.RED), ("waiaua-gorge-hut", b.GREEN)]
    b.make()


def moonrise():
    import bake_moonrise as b
    ridge.stand(*EAST)
    b.VIEW = dict(c=281, half=13, ex=1.9, horizon=690, d0=1500)
    b.LAYERS = ((42000, (8, 11, 18)), (9000, (3, 4, 8)), (6000, (0, 0, 0)))
    b.make()


FACES = {"skyline": skyline, "ink": ink, "print": poster, "woodblock": woodblock, "glass": glass, "lines": lines, "paper": paper, "stars": stars, "stamps": stamps, "moonrise": moonrise}

if __name__ == "__main__":
    ridge.A, ridge.X, ridge.Y = grid(*BOX, ridge.Z)
    for name in sys.argv[2:] or FACES:
        FACES[name]()
