"""Fetches the closer Topo50 tiles for the sheets between the hut areas (src/data/gaps.json).

  LINZ_KEY=... python scripts/pack_gaps.py [<sheet> ...]     # all of them if none is named

Makes a pack for each sheet beside the areas' own (see scripts/pack_topo.py): all of its land at zoom 13, and zoom 14
beside its tracks. "nz-between", which every device keeps, already has zooms 11 and 12 there, so a sheet only adds the
ones that lie in a hut area. Run it after bake_gaps.py and pack_country.py. Tiles of plain sea are left out.

Maps: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import json
import sys

from pack_country import drawn
from pack_topo import OUT, beside, load, pack


def tiles(sheet, z):
    k = 2 ** (z - 12) / 256
    x0, x1 = int(sheet['x0'] * k), int((sheet['x0'] + sheet['w'] - 1) * k)
    y0, y1 = int(sheet['y0'] * k), int((sheet['y0'] + sheet['h'] - 1) * k)
    return [(x, y) for y in range(y0, y1 + 1) for x in range(x0, x1 + 1)]


def wanted(sheet, areas, between):
    """The keys to look at: those over land, as far as the wider tiles tell."""
    keys = [k for z in (11, 12) for k in (f'{z}/{x}/{y}' for x, y in tiles(sheet, z)) if k in areas and k not in between]
    tracks = beside(sheet, 14)
    for z in (13, 14):
        for x, y in tiles(sheet, z):
            over = f'12/{x >> (z - 12)}/{y >> (z - 12)}'
            if (over in areas or over in between) and (z == 13 or (x, y) in tracks):
                keys.append(f'{z}/{x}/{y}')
    return keys


def main():
    held = lambda name: set(json.loads((OUT / f'{name}.json').read_text()))
    areas, between = set().union(*(held(r['id']) for r in load('regions.json'))), held('nz-between')
    for sheet in load('gaps.json'):
        if sys.argv[1:] and sheet['id'] not in sys.argv[1:]:
            continue
        keys = wanted(sheet, areas, between)
        with cf.ThreadPoolExecutor(16) as pool:
            pack(sheet['id'], [k for k, yes in zip(keys, pool.map(drawn, keys)) if yes])


if __name__ == '__main__':
    main()
