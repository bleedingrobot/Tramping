"""Writes src/data/lawa.json: the swimming spots that LAWA monitors, where they are, and the link to each one's page.

    python scripts/lawa.py auckland-sites.xlsx [sitemap.xml]

Run it after dips.py. Needs numpy, pillow and openpyxl. The Auckland list came from LAWA, whose own download leaves that region out.
sitemap.xml is https://www.lawa.org.nz/xmlsitemap, saved from a browser. Without it only the pages in scripts/lawa.json are linked,
and the rest link to LAWA's page for all swimming spots. The file holds:
  spots   [id, name, kind (beach, river or lake), lat, lon, altitude, map, track, council, link], where id, map and track are as in dips.py
  same    the spots that dips.json already has, { its id: [kind, council, link] }
Never add water quality results: LAWA said yes to names, places, types and links, with credit to LAWA and the council.
scripts/lawa.json says which of Auckland's river and lake sites are for swimming (the rest are tested for other reasons), and mends names.
Data: Land, Air, Water Aotearoa (LAWA) and the regional councils, with LAWA's permission.
"""
import json
import pathlib
import re
import sys

import openpyxl

import falls
from falls import ROOT, apart, load

OUT = ROOT / 'src/data/lawa.json'
SAME = 300  # metres: a spot of LAWA's this close to one in dips.json is the same place
PAGES = 'https://www.lawa.org.nz/explore-data/'
ALL = PAGES + 'swimming'


def slug(name):
    return re.sub(r'[^a-z0-9]+', '-', name.lower().translate(str.maketrans('āēīōū', 'aeiou')).replace("'", '')).strip('-')


def auckland(path, ours):
    """The swimming sites in Auckland's list, as (LAWA's id, name, kind, lat, lon, region's part of the address, council)."""
    rows = openpyxl.load_workbook(path, read_only=True).active.iter_rows(values_only=True)
    head = next(rows)
    for r in (dict(zip(head, r)) for r in rows):
        ref = r['LAWAID'].strip()
        if ref not in ours['leave out'] and (r['Module'] == 'Coastal' or ref in ours['swim']):
            kind = {'Coastal': 'beach', 'River Quality': 'river', 'Lakes': 'lake'}[r['Module']]
            yield ref, r['Name'].replace('(CISH)', ''), kind, r['Latitude'], r['Longitude'], 'auckland-region', 'Auckland Council'


def main():
    ours, dips = load('scripts/lawa.json'), load('src/data/dips.json')
    pages = set(re.findall(r'explore-data/([a-z0-9-]+/swimming/[a-z0-9-]+)', pathlib.Path(sys.argv[2]).read_text())) if len(sys.argv) > 2 else set()
    sites = list(auckland(sys.argv[1], ours))
    seen = {s[0] for s in sites}
    print('in scripts/lawa.json but not in the list:', [r for r in [*ours['swim'], *ours['names'], *ours['pages']] if r not in seen])
    where, found = falls.ground(), falls.tracks()
    was = load('src/data/lawa.json')['spots'] if OUT.exists() else []
    taken, spots, same, bare = {d[0] for d in dips}, [], {}, []
    for ref, name, kind, lat, lon, region, council in sorted(sites, key=lambda s: (s[3], s[4], s[0])):
        at, name = (lat, lon), ' '.join(ours['names'].get(ref, name).split())
        page = ours['pages'].get(ref) or next((p + '/swimsite' for p in [f'{region}/swimming/{slug(name)}'] if p in pages), None)
        if not page:
            bare.append(name)
        link = PAGES + page if page else ALL
        near = min((d for d in dips if d[2] == 'swim'), key=lambda d: apart(at, d[3:5]))
        if apart(at, near[3:5]) < SAME and near[0] not in same:
            print('the same place:', name, '=', near[1], round(apart(at, near[3:5])), 'm')
            same[near[0]] = [kind, council, link]
            continue
        area, alt = where(at)
        fid = falls.id_for(at, name, [[w[0], w[1], *w[3:5]] for w in was], taken)
        spots.append([fid, name, kind, round(lat, 5), round(lon, 5), alt, area, falls.nearest(at, *found), council, link])
    line = lambda x: json.dumps(x, ensure_ascii=False, separators=(',', ':'))
    OUT.write_text('{"spots":[\n' + ',\n'.join(map(line, spots)) + '\n],\n"same":' + line(same) + '}\n')
    print(len(spots), 'spots, and', len(same), 'already known.', len(bare), 'with no page of their own:', bare)
    print('off the maps:', [s[1] for s in spots if not s[6]], 'gone since last time:', [w[:2] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
