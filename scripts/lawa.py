"""Writes src/data/lawa.json: the swimming spots that LAWA monitors, where they are, and the link to each one's page.

    python scripts/lawa.py auckland-sites.xlsx recreational-water-quality.xlsx

Run it after dips.py. Needs numpy, pillow and openpyxl. The second file is the "Can I Swim Here?" dataset at
https://www.lawa.org.nz/download-data, which has to be fetched with a browser. It leaves Auckland out, so LAWA sent that list separately.
Only the pages in scripts/lawa.json are linked, as LAWA's lists don't give them, and the rest link to LAWA's page for all swimming spots.
The file holds:
  spots   [id, name, kind (beach, river or lake), lat, lon, altitude, map, track, council, link], where id, map and track are as in dips.py
  same    the spots that dips.json already has, { its id: [kind, council, link] }
Never add water quality results: LAWA said yes to names, places, types and links, with credit to LAWA and the council.
Spots not tested in the last two summers of the file are left out. scripts/lawa.json says which of Auckland's river and lake sites are for swimming (the rest are tested for other reasons), mends names,
and names Northland's spots, which LAWA's file gives only as numbers, from LAWA's pages, or the nearest place, river or lake on LINZ's maps.
Data: Land, Air, Water Aotearoa (LAWA) and its partner agencies, with LAWA's permission. CC BY 4.0 except where it says otherwise.
"""
import json
import re
import sys

import openpyxl

import falls
from falls import ROOT, apart, load

OUT = ROOT / 'src/data/lawa.json'
SAME = 300  # metres: a spot of LAWA's this close to one in dips.json is the same place
PAGES = 'https://www.lawa.org.nz/explore-data/'
ALL = PAGES + 'swimming'
AGENCY = {'Greater Wellington': 'Greater Wellington Regional Council'}


# Councils' own names for places, in words people know. In order.
TIDY = [
    (r'\s*@\s*', ' at '), (r'\bBch\b', 'Beach'), (r'\bRv\b', 'River'), (r'\bCk\b', 'Creek'), (r'\b(?:Stm|Str)\b', 'Stream'), (r'\bHbr\b', 'Harbour'),
    (r'\bBr\b', 'Bridge'), (r'\b[Rr]d\b', 'Road'), (r'\bDr\b', 'Drive'), (r'\bAve\b', 'Avenue'), (r'\bSt\b(?= (?:Dive|Reserve|W end|Recreation|Bridge|Boat|Tennis|footbridge)|$)', 'Street'),
    (r'\b(\d+ ?m) (?:u/s|U/S) (?:of )?', r'\1 above '), (r'\b(\d+ ?m) (?:d/s|ds) (?:of )?', r'\1 below '), (r'\bat [ud]/s ', lambda m: 'above ' if 'u' in m[0] else 'below '),
    (r'\b[uU]/[sS] (?:of )?\s*', 'above '), (r'\b[dD]/[sS] (?:of )?', 'below '), (r'\bS\.?H\.? ?(\d+)', r'State Highway \1'),
    (r'\s*-\s*E[Hh][Oo] .*$', ''), (r'\s+C[A-Z]{4}\d{3}$', ''), (r' (?:RecWQ|T1|HCC)$', ''), (r' \((?:B|Bathing)\)', ''), (r'\+.*$', ''),
    (r'^(?:Pacific Ocean|Tasman Sea|Tasman Bay) at (?:Tahuna WWTP )?', ''), (r'^(.{5,}) (?:at )?\1\b', r'\1'), (r'\bat at\b|\bat (?=above|below)', lambda m: 'at' if m[0] == 'at at' else ''),
    (r' (?:at )?(?:Bathing area|main beach|Mid beach)$', ''), (r'\bopp\b', 'opposite'), (r'\.$', ''),
]


def tidy(name):
    name = ' '.join(name.split())
    for a, b in TIDY:
        name = re.sub(a, b, name).strip()
    return name[:1].upper() + name[1:]


def country(path):
    """Every region but Auckland, from the results LAWA publishes, in the same shape as auckland(). Only where and when is read, not the results."""
    sheet = next(s for s in openpyxl.load_workbook(path, read_only=True) if s.title.startswith('MonitoringData'))
    sheet.reset_dimensions()
    rows = sheet.iter_rows(values_only=True)
    at = {h: i for i, h in enumerate(next(rows))}
    sites, last = {}, {}
    for r in rows:
        ref = r[at['LAWASiteID']].strip()
        sites.setdefault(ref, r)
        last[ref] = max(last.get(ref, r[at['SampleDate']]), r[at['SampleDate']])
    since = max(last.values()).year - 2, 10  # October, before the last two summers
    for ref, r in sites.items():
        if (last[ref].year, last[ref].month) < since:
            print('not tested lately:', r[at['SiteID']], last[ref].date())
            continue
        name = next((str(n) for n in (r[at['SiteID']], r[at['CouncilSiteID']]) if not str(n).isdigit()), '')  # some councils give only numbers
        kind = {'Coastal': 'beach', 'River': 'river', 'Lake': 'lake'}.get(r[at['Site Type']]) or ('lake' if name.startswith('Lake ') else 'beach' if re.search(r'Bch|Beach|Bay', name) else 'river')
        yield ref, tidy(name), kind, r[at['Latitude']], r[at['Longitude']], AGENCY.get(r[at['Agency']], r[at['Agency']])


def auckland(path, ours):
    """The swimming sites in Auckland's list, as (LAWA's id, name, kind, lat, lon, council)."""
    rows = openpyxl.load_workbook(path, read_only=True).active.iter_rows(values_only=True)
    head = next(rows)
    for r in (dict(zip(head, r)) for r in rows):
        ref = r['LAWAID'].strip()
        if ref not in ours['leave out'] and (r['Module'] == 'Coastal' or ref in ours['swim']):
            kind = {'Coastal': 'beach', 'River Quality': 'river', 'Lakes': 'lake'}[r['Module']]
            yield ref, r['Name'].replace('(CISH)', ''), kind, r['Latitude'], r['Longitude'], 'Auckland Council'


def main():
    ours, dips = load('scripts/lawa.json'), load('src/data/dips.json')
    sites = [*auckland(sys.argv[1], ours), *(s for s in country(sys.argv[2]) if s[0] not in ours['leave out'])]
    seen = {s[0] for s in sites}
    print('in scripts/lawa.json but not in the list:', [r for r in [*ours['swim'], *ours['names'], *ours['pages']] if r not in seen])
    where, found = falls.ground(), falls.tracks()
    was = load('src/data/lawa.json')['spots'] if OUT.exists() else []
    taken, spots, same, bare = {d[0] for d in dips}, [], {}, []
    for ref, name, kind, lat, lon, council in sorted(sites, key=lambda s: (s[3], s[4], s[0])):
        at, name = (lat, lon), ' '.join(ours['names'].get(ref, name).split())
        page = ours['pages'].get(ref)
        if not name:
            bare.append((ref, *at))
            continue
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
    print(len(spots), 'spots, and', len(same), 'already known. Left out for want of a name:', bare)
    print('off the maps:', [s[1] for s in spots if not s[6]], 'gone since last time:', [w[:2] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
