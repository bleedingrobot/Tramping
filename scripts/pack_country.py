"""Fetches the Topo50 tiles that lie under and between the areas, so the topo map has no blank parts.

  LINZ_KEY=... python scripts/pack_country.py

Makes two packs beside the areas' own (see scripts/pack_topo.py): "nz", the whole country at zooms 5 to 10, and
"nz-between", zooms 11 and 12 wherever no area has a tile. Tiles of plain sea are left out, as the page enlarges the
wider tile there. Run it again after adding an area or changing its crop.

Maps: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import io
import json

from PIL import Image

import linz
from pack_topo import OUT, load, pack, tile

NORTH_WEST, SOUTH_EAST = (-34.2, 166.2), (-47.5, 178.8)
FIRST, WIDE, LAST = 5, 10, 12


def drawn(key):
    """Whether a tile shows anything but sea or paper."""
    data = linz.fetch('topo-raster', key, 'webp')
    if not data:
        return False
    return max(high - low for low, high in Image.open(io.BytesIO(data)).convert('RGB').getextrema()) > 40


def main():
    held = set()
    for r in load('regions.json'):
        held.update(json.loads((OUT / f"{r['id']}.json").read_text()))
    (x0, y0), (x1, y1) = (map(int, tile(*p, FIRST)) for p in (NORTH_WEST, SOUTH_EAST))
    level, wide, between = [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)], [], []
    with cf.ThreadPoolExecutor(12) as pool:
        for z in range(FIRST, LAST + 1):
            # An area's own tiles are not fetched again, but the ones under them still have to be looked at.
            keys = [f'{z}/{x}/{y}' for x, y in level]
            seen = pool.map(lambda k: z > WIDE and k in held or drawn(k), keys)
            land = [(xy, k) for xy, k, yes in zip(level, keys, seen) if yes]
            (wide if z <= WIDE else between).extend(k for _, k in land if z <= WIDE or k not in held)
            print(z, len(level), 'looked at,', len(land), 'drawn', flush=True)
            level = [(2 * x + a, 2 * y + b) for (x, y), _ in land for b in (0, 1) for a in (0, 1)]
    pack('nz', wide)
    pack('nz-between', between)


if __name__ == '__main__':
    main()
