"""Fetches the closer Topo50 tiles that the hut areas' own packs leave out, so that no land is only there enlarged.

  LINZ_KEY=... python scripts/pack_closer.py [<area> ...]     # all of them if none is named

An area's own pack (scripts/pack_topo.py) has zoom 13 only around its huts and road ends. This makes a pack called
"more-<area>" beside it with the rest of its land at that zoom, so that nobody has to download the area again. A tile
that two areas share goes in both, as a device may keep only one of them. Run it after pack_country.py, and again after
repacking an area. Tiles of plain sea are left out.

Maps: LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import json
import sys

from pack_country import drawn
from pack_gaps import tiles
from pack_topo import OUT, load, pack


def main():
    held = lambda name: set(json.loads((OUT / f'{name}.json').read_text()))
    areas = load('regions.json')
    every = set().union(held('nz-between'), *(held(r['id']) for r in areas + load('gaps.json')))
    for area in areas:
        if sys.argv[1:] and area['id'] not in sys.argv[1:]:
            continue
        keys = [f'13/{x}/{y}' for x, y in tiles(area, 13) if f'13/{x}/{y}' not in every and f'12/{x >> 1}/{y >> 1}' in every]
        with cf.ThreadPoolExecutor(16) as pool:
            keys = [k for k, yes in zip(keys, pool.map(drawn, keys)) if yes]
        if keys:
            pack(f"more-{area['id']}", keys)


if __name__ == '__main__':
    main()
