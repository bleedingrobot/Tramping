"""Writes src/data/trees.json: giant and famous trees, with the map each is on, its altitude and the nearest track.

    python scripts/trees.py

Everything about a tree is kept by hand in scripts/trees.json. See "Giant and famous trees" in the README before adding one.
Run this after changing that file, or after changing tracks. Needs numpy, pillow and mapbox-vector-tile, and no key.
"""
import json

import falls
from falls import ROOT, load

OUT = ROOT / 'src/data/trees.json'


def main():
    where, found, out = falls.ground(), falls.tracks(), []
    for tree in sorted(load('scripts/trees.json'), key=lambda t: t['id']):
        lat, lon = at = tuple(tree.pop('at'))
        region, alt = where(at)
        out.append({'id': tree.pop('id'), 'name': tree.pop('name'), 'lat': round(lat, 5), 'lon': round(lon, 5), 'region': region, 'alt': alt, 'track': falls.nearest(at, *found), **tree})
    OUT.write_text('[\n' + ',\n'.join(json.dumps(t, ensure_ascii=False, separators=(',', ':')) for t in out) + '\n]\n')
    print(len(out), 'trees. Off the maps:', [t['name'] for t in out if not t['region']])
    print('no track within 2 km:', [t['name'] for t in out if not t['track']])


if __name__ == '__main__':
    main()
