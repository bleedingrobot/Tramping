"""Bakes the fantasy and sci-fi watch faces into watch-faces/worlds/. Everything in them is made up. Each is drawn by the
file of its name in worlds/, which has its colours for each part of the day.

    pip install numpy scipy pillow
    python3 scripts/watch_faces/bake_worlds.py <folder holding the fonts and moon.jpg> [face ...]

It needs Marcellus-Regular.ttf, Jost[wght].ttf and JosefinSans[wght].ttf from github.com/google/fonts (SIL Open Font
License), and NASA's moon, Moon_nearside_LRO.jpg on Wikimedia Commons, saved as moon.jpg.
"""
import importlib
import sys

import bake

bake.FACES = bake.FACES / "worlds"  # before the others are imported, as they work out their folders from it

from art import fonts, icon, pic, save  # noqa: E402

OLD, PLAIN, COVER = ("Marcellus-Regular", 80, None), ("Jost[wght]", 84, 300), ("JosefinSans[wght]", 82, 600)
FACES = {  # name: (numerals, the look on its icon, the square of it that the icon shows)
    "dragon": (OLD, "dusk", (150, 60, 830, 740)),
    "crest": (OLD, "dusk", (110, 60, 822, 772)),
    "above": (OLD, "dusk", (110, 0, 822, 712)),
    "mark": (OLD, "day", (60, 0, 872, 812)),
    "eye": (OLD, "day", (190, 42, 742, 594)),
    "spell": (("Marcellus-Regular", 60, None), "night", (0, 0, 932, 932)),
    "kraken": (OLD, "dusk", (110, 70, 820, 780)),
    "angel": (OLD, "night", (130, 60, 802, 732)),
    "ship": (("Jost[wght]", 84, 250), "night", (230, 60, 760, 590)),
    "visit": (PLAIN, "night", (170, 90, 760, 680)),
    "ring": (PLAIN, "dusk", (170, 10, 870, 710)),
    "hole": (("Jost[wght]", 85, 200), "day", (130, 20, 800, 690)),
    "suns": (COVER, "dusk", (110, 50, 770, 710)),
    "robot": (PLAIN, "night", (210, 20, 690, 500)),
    "city": (PLAIN, "dusk", (190, 60, 750, 620)),
    "adrift": (("Jost[wght]", 84, 250), "night", (200, 40, 660, 500)),
    "wormhole": (("Jost[wght]", 84, 250), "dusk", (226, 72, 706, 552)),
    "cockpit": (("Jost[wght]", 75, 250), "dusk", (250, 60, 800, 610)),
    "whale": (PLAIN, "night", (130, 20, 730, 620)),
}

if __name__ == "__main__":
    for name in sys.argv[2:] or FACES:
        (numerals, size, weight), shown, box = FACES[name]
        face = importlib.import_module(f"worlds.{name}")
        for look in face.LOOKS:
            a = face.draw(look)
            save(name, look, pic(a))
            if look == shown:
                icon(name, pic(a), box)
            if look == "night":
                save(name, "asleep", pic(face.asleep(a)), False)
        fonts(name, numerals, size, weight)
