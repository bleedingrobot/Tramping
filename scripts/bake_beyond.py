"""Bakes the land beyond and between the areas, so the 3D map has no edges, into public/terrain/nz/.

  LINZ_KEY=... python scripts/bake_beyond.py

The country is a grid of squares, each 1,024 pixels at zoom 10 (about 115 metres a pixel). This writes
  height.png              heights in metres, (R << 8 | G), one sample per four of those pixels, for the whole grid
  all-<kind>.webp         the whole grid at a quarter of the detail
  <column>-<row>-<kind>.webp  each square with land in it
and src/data/beyond.json, which says where the grid lies and which squares there are. The kinds are dawn, swiss, plain
and slope, as in scripts/bake_terrain.py, which does the painting. Every device keeps these files.
Squares already painted are kept, so a stopped run carries on: empty public/terrain/nz/ to paint them all again.

Elevation: Terrain Tiles on AWS (Mapzen; NZ data from LINZ). Ground cover: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import json
import math

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

from bake_terrain import OUT as TERRAIN, ROOT, WORLD, _paint, kept, mosaic, slope

OUT = TERRAIN / "nz"
X0, Y0, SIDE, COLS, ROWS = 252000, 157696, 1024, 9, 13  # in zoom 10 pixels
EDGE = 128  # zoom 11 pixels painted past each side and cut off, so neighbours match
KINDS = ("dawn", "swiss", "plain", "slope")
SEA = {"dawn": (94, 146, 156), "swiss": (94, 146, 156), "plain": (94, 146, 156), "slope": (128, 128, 128)}


def bake(cell):
    """The heights and pictures of one square, painted at twice the detail and then halved."""
    col, row = cell
    size = SIDE * 2 + EDGE * 2
    x0, y0 = (X0 + col * SIDE) * 2 - EDGE, (Y0 + row * SIDE) * 2 - EDGE
    lat = math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * (y0 + size / 2) / (WORLD / 2)))))
    region = {"id": f"nz-{col}-{row}", "lat": lat, "tiles": 11, "x0": x0 * 2, "y0": y0 * 2, "w": size * 2, "h": size * 2}
    z = np.maximum(mosaic(11, x0, y0, size, size), -100)
    if z.max() <= 1:
        return cell, None, None
    heights = np.clip(ndi.gaussian_filter(z, 2.5), 0, None)[EDGE:-EDGE:8, EDGE:-EDGE:8].round().astype(np.uint16)
    files = {k: OUT / f"{col}-{row}-{k}.webp" for k in KINDS}
    if not all(f.exists() for f in files.values()):
        paint(z, region, files)
    print(col, row, int(z.max()), flush=True)
    return cell, heights, {k: Image.open(f).convert("RGB").resize((SIDE // 4, SIDE // 4), Image.BOX) for k, f in files.items()}


def paint(z, region, files):
    res = 40075016.686 * math.cos(math.radians(region["lat"])) / (WORLD / 2)
    cut = lambda a: Image.fromarray(a[EDGE:-EDGE, EDGE:-EDGE]).resize((SIDE, SIDE), Image.BOX)
    pics = {
        "dawn": cut(_paint(z, res, region, False, 1, fade=False)), "swiss": cut(_paint(z, res, region, True, 1, fade=False)),
        "plain": cut(_paint(z, res, region, False, 1, light_it=False, fade=False)), "slope": cut(slope(z, res, 1)),
    }
    kept.clear()
    for kind, pic in pics.items():
        part = files[kind].with_suffix(".part")
        pic.save(part, "WEBP", quality=78, method=5)
        part.rename(files[kind])


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    n = SIDE // 4
    grid = np.zeros((ROWS * n + 1, COLS * n + 1), np.uint16)
    whole = {k: Image.new("RGB", (COLS * n, ROWS * n), SEA[k]) for k in KINDS}
    land = []
    with cf.ProcessPoolExecutor(4) as pool:
        for (col, row), heights, small in pool.map(bake, [(c, r) for r in range(ROWS) for c in range(COLS)]):
            if heights is None:
                continue
            land.append(f"{col}-{row}")
            grid[row * n:(row + 1) * n, col * n:(col + 1) * n] = heights
            for k in KINDS:
                whole[k].paste(small[k], (col * n, row * n))
    Image.fromarray(np.dstack([grid >> 8, grid & 255, np.zeros_like(grid)]).astype(np.uint8)).save(OUT / "height.png", optimize=True)
    for k in KINDS:
        whole[k].save(OUT / f"all-{k}.webp", quality=80, method=5)
    (ROOT / "src/data/beyond.json").write_text(json.dumps({"x0": X0, "y0": Y0, "side": SIDE, "cols": COLS, "rows": ROWS, "land": land}) + "\n")


if __name__ == "__main__":
    main()
