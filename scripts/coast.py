"""Writes src/data/coast.json: lighthouses and shipwrecks, with their stories and the nearest track.

    LINZ_KEY=... python scripts/coast.py     # about 6,600 requests the first time, the same ones as falls.py

Run it after bake_tracks.py and bake_gaps.py. Needs numpy, pillow and mapbox-vector-tile. The places are the lights and wrecks
on LINZ's Topo50 maps. The words are in scripts/coast.json, written by hand from the pages each one names, read in December 2026:
  leave   points LINZ marks as wrecks that are far up hills. Both are aircraft, and are on the site as plane wrecks
  places  one for each story. "at" is matched to the LINZ point of the same kind within 300 m, or within "wide" metres where one
          story covers several wrecks. A place that LINZ does not have needs "rough" (placed from a description, and the page says
          so) or "mine" (its source gives the position)
"water" leaves out the nearest track, as it is across water, closed, or already in "reach".
A source is [name, address], or "mnz:" and the end of a Maritime NZ address, or "doc:" and the end of a DOC one.
Points with no story are kept too, with only a name if LINZ gives one. People's visits are stored by id, so never change one.
Data: Topo50, LINZ, CC BY 4.0.
"""
import concurrent.futures as cf
import json
import os

import mapbox_vector_tile

import falls
import linz
from falls import ROOT, apart, load

OUT = ROOT / 'src/data/coast.json'
NEAR = 300  # metres: how far a story may be from its point, how close points with no name are to be one, and how far one may move
MNZ = 'https://maritimenz.govt.nz/about-us/who-we-are/our-history-and-heritage/lighthouses-of-new-zealand/'
DOC = 'https://www.doc.govt.nz/parks-and-recreation/places-to-go/'


def in_tile(key):
    """LINZ's lighthouses and wrecks in one tile, as (lat, lon, name, kind)."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    _, x, y = map(int, key.split('/'))
    out = []
    for f in mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('pois', {}).get('features', []) if data else []:
        p = f['properties']
        kind = 'light' if p.get('type') == 'lighthouse' else 'wreck' if p.get('historic') == 'wreck' else None
        px, py = f['geometry']['coordinates'] if kind else (-1, -1)
        if 0 <= px < falls.TILE and 0 <= py < falls.TILE:
            out.append((*falls.latlon(x + px / falls.TILE, y + py / falls.TILE), ' '.join((p.get('name') or '').split()), kind))
    return out


def link(source):
    if not isinstance(source, str):
        return [source[0], DOC + source[1][4:] + '/' if source[1].startswith('doc:') else source[1]]
    kind, rest = source.split(':')
    return ['Maritime NZ', f'{MNZ}{rest}/'] if kind == 'mnz' else ['the Department of Conservation', f'{DOC}{rest}/']


def main():
    os.environ.setdefault('LINZ_PER_MINUTE', '660')
    ours = load('scripts/coast.json')
    with cf.ThreadPoolExecutor(24) as pool:
        points = sorted({p for some in pool.map(in_tile, falls.land()) for p in some})
    print(len(points), 'points on LINZ\'s maps')
    points = [p for p in points if all(apart(p[:2], x['at']) > NEAR for x in ours['leave'])]
    out = []
    for x in ours['places']:
        kin = [y['at'] for y in ours['places'] if y['kind'] == x['kind']]
        mine = sorted((apart(p[:2], x['at']), p) for p in points if p[3] == x['kind'] and min(kin, key=lambda at: apart(p[:2], at)) == x['at'])
        mine = [p for m, p in mine if m < x.get('wide', NEAR)]
        if not mine and not (x.get('rough') or x.get('mine')):
            raise SystemExit(f"{x['id']} is not on LINZ's maps")
        points = [p for p in points if p not in mine]
        lat, lon = mine[0][:2] if mine else x['at']
        words = {k: v for k, v in x.items() if k not in ('at', 'wide', 'mine', 'water') and v != []}
        if 'sources' in words:
            words['sources'] = [link(s) for s in x['sources']]
        out.append({**words, 'lat': lat, 'lon': lon, 'apart': x.get('water', False)})
    was = load('src/data/coast.json') if OUT.exists() else []
    taken = {x['id'] for x in out}
    for lat, lon, name, kind in points:
        if any(x['kind'] == kind and not x.get('story') and apart((x['lat'], x['lon']), (lat, lon)) < NEAR for x in out):
            continue
        old = [w['id'] for w in was if w['kind'] == kind and w['id'] not in taken and apart((w['lat'], w['lon']), (lat, lon)) < NEAR]
        pid = old[0] if old else f'{kind}-{round(-lat * 1000)}-{round(lon * 1000)}'
        taken.add(pid)
        out.append({'id': pid, 'name': name, 'kind': kind, 'lat': lat, 'lon': lon})
    where, found = falls.ground(), falls.tracks()
    for x in out:
        at = x['lat'], x['lon']
        region, alt = where(at)
        x.update(lat=round(at[0], 5), lon=round(at[1], 5), region=region, alt=alt, track=0 if x.pop('apart', False) else falls.nearest(at, *found))
    out.sort(key=lambda x: (-x['lat'], x['lon']))
    OUT.write_text('[\n' + ',\n'.join(json.dumps(x, ensure_ascii=False, separators=(',', ':')) for x in out) + '\n]\n')
    print({k: sum(x['kind'] == k for x in out) for k in ('light', 'wreck')}, 'with a story:', sum('story' in x for x in out))
    print('on no map:', [x['id'] for x in out if not x['region']])
    print('gone since last time:', [w['id'] for w in was if w['id'] not in taken])


if __name__ == '__main__':
    main()
