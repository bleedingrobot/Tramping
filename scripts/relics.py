"""Writes src/data/relics.json: old bush tramways, gold diggings and mines, with a few words on each and the nearest track.

    LINZ_KEY=... python scripts/relics.py      # about 6,600 requests the first time, the same ones as falls.py

Run it after bake_tracks.py, bake_gaps.py and daywalks.py. Needs numpy, pillow and mapbox-vector-tile. Each line is
[id, name, kind, lat, lon, altitude, map, track, about, sources, near]:
  id       made from where it is. A place keeps the one it had in the last file, as people's visits are stored by it
  kind     tram: a tramway, sawmill, log hauler or dam. gold: gold diggings, mines and batteries. mine: coal, copper and the rest
  map      the hut area or map sheet it is on. It and the altitude are null for the few that are on neither
  track    [metres in a straight line, name, kind] of the nearest track, or 0
  about    what is known of it, in our own words. '' for a mine that is only a name on LINZ's map
  sources  [[whose page, link], ...]
  near     1 where the place is on the right track or stretch of river, but not known to the nearest 100 m or so
The words and places are in scripts/relics.json, written from the pages it links to, read on 27 December 2026. Leave out places
that DOC says are closed because the ground is poisoned, and never add a tunnel as one to go into without a source for it.
LINZ's own named, disused underground mines are added to them.
Data: Department of Conservation, CC BY 4.0. Topo50, LINZ, CC BY 4.0. Tararua Footprints, with the Tararua Tramping Club's permission.
"""
import concurrent.futures as cf
import json
import os

import mapbox_vector_tile

import falls
import linz
from falls import ROOT, apart, load

OUT = ROOT / 'src/data/relics.json'
SAME = 400  # metres: how close one of LINZ's mines is to a place in relics.json to be part of it
SKIP = {'Pike River Mine', 'Escarpment Mine'}  # where 29 men died in 2010, and a mine of today


def in_tile(key):
    """LINZ's named, disused underground mines in one tile, as (lat, lon, name, substance)."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    _, x, y = map(int, key.split('/'))
    out = []
    for layer in mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).values() if data else []:
        for f in layer['features']:
            p = f['properties']
            if 'mine' in (p.get('landuse'), p.get('kind')) and p.get('status') == 'disused' and p.get('visibility') == 'underground' and p.get('name'):
                points = falls.flat(f['geometry']['coordinates'])
                px, py = (sum(q[i] for q in points) / len(points) for i in (0, 1))
                if 0 <= px < falls.TILE and 0 <= py < falls.TILE:
                    out.append((*falls.latlon(x + px / falls.TILE, y + py / falls.TILE), ' '.join(p['name'].split()), p.get('substance')))
    return out


def main():
    os.environ.setdefault('LINZ_PER_MINUTE', '660')
    rows = [(tuple(x['at']), x['name'], x['kind'], x['about'], x['sources'], x['near']) for x in load('scripts/relics.json')]
    with cf.ThreadPoolExecutor(24) as pool:
        mapped = sorted({m for some in pool.map(in_tile, falls.land()) for m in some})
    told = [r[0] for r in rows]
    for lat, lon, name, substance in mapped:
        if name not in SKIP and all(apart((lat, lon), at) > SAME for at in told):
            rows.append(((lat, lon), name, 'gold' if substance == 'gold' else 'mine', '', [], 0))
    where, found = falls.ground(), falls.tracks()
    was, taken, out = load('src/data/relics.json') if OUT.exists() else [], set(), []
    for at, name, kind, about, sources, near in sorted(rows, key=lambda r: r[:2]):
        region, alt = where(at)
        # id_for reads the place from the third and fourth values, as in falls.json
        rid = falls.id_for(at, name, [[w[0], w[1], *w[3:5]] for w in was], taken)
        out.append([rid, name, kind, round(at[0], 5), round(at[1], 5), alt, region, falls.nearest(at, *found), about, sources, near])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(d, ensure_ascii=False, separators=(',', ':')) for d in out) + '\n]\n')
    print(len(out), {k: sum(d[2] == k for d in out) for k in ('tram', 'gold', 'mine')}, 'off the maps:', [d[1] for d in out if not d[6]])
    print('gone since last time:', [w[:2] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
