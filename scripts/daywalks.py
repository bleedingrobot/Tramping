"""The walks that can be done in a day, and the names of places, for when the map is away from the huts.

    curl -o gaz.csv https://gazetteer.linz.govt.nz/gaz.csv
    LINZ_KEY=... python scripts/daywalks.py gaz.csv      # about 7,000 requests the first time

Writes src/data/daywalks.json, a line for each walk on DOC's website that has a mapped line and takes no more than a day:
  name, time (in DOC's words), h (the longest time those words give, in hours), grade, km (of track, all its branches), about, link,
  lat and lon (the end of the track nearest a road, or for a loop the place on it), road (metres from there to that road, where it is over 200), lines (encoded as in bake_tracks.py)
and src/data/placenames.json, the official register's names of settlements, lakes and the coast, as { type: [[name, lat, lon], ...] }.
Data: Department of Conservation, CC BY. New Zealand Gazetteer and Topo50, LINZ, CC BY 4.0.
"""
import collections
import concurrent.futures as cf
import csv
import json
import math
import pathlib
import re
import sys
import urllib.request

import mapbox_vector_tile
from shapely.geometry import LineString, MultiLineString
from shapely.ops import linemerge

import bake_tracks as bake
import linz

ROOT = pathlib.Path(__file__).resolve().parents[1]
BASE = 'https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services'
Z, TILE = 14, 4096
DAY = 12  # hours: DOC's times are often one way, so this is generous
LONG = 25  # km of track that is more than a day where DOC gives no time


def read(service, more):
    out = []
    while True:
        url = f'{BASE}/{service}/FeatureServer/0/query?where=1%3D1&outFields=*&f=json&outSR=4326&orderByFields=OBJECTID&resultRecordCount=1000&resultOffset={len(out)}&{more}'
        with urllib.request.urlopen(url, timeout=60) as r:
            got = json.load(r)
        out += got['features']
        if not got.get('exceededTransferLimit'):
            return out


def hours(text):
    """The longest time in DOC's words, in hours, or None. 'days' where it is a trip of more than one."""
    text = re.sub(r'\s*[–—]\s*', '-', text.lower())
    if re.search(r'(?<!\d)(?!1 ?day\b)\d+\s*(-\s*\d+\s*)?days?\b', text):
        return 'days'
    text = re.sub(r'(\d)\s*(?:-|to|or)\s*(?=\d+(\.\d+)?\s*h)', r'\1 h ', text)
    text = re.sub(r'(\d)\s*(?:-|to|or|and)\s*(?=\d+\s*m)(?!\d+\s*metres)', r'\1 min ', text) if not re.search(r'h\w*\s+and\s+\d+\s*m', text) else text
    found = [float(h) + int(m or 0) / 60 for h, m in re.findall(r'(\d+(?:\.\d+)?)\s*h(?:ou)?r?s?\b\s*(?:and\s*)?(?:(\d+)\s*m)?', text)]
    found += [int(m) / 60 for m in re.findall(r'(\d+)\s*m(?:in\w*)?\b', text)]
    if not found and re.search(r'\b1 ?day\b|full day', text):
        return 8.0
    return max(found, default=None)


def tidy(text):
    """DOC cuts its introductions at 255 characters, so an unfinished one goes back to its last whole sentence."""
    text = ' '.join((text or '').split())
    if len(text) < 250 or re.search(r'[.!?]$', text):
        return text
    whole = re.match(r'.*[.!?](?=\s)', text)
    return whole[0] if whole else text.rsplit(' ', 1)[0].rstrip(',;:') + '…'


def tile_at(lat, lon):
    n, s = 2 ** Z, math.sin(math.radians(lat))
    return (lon + 180) / 360 * n, (0.5 - math.log((1 + s) / (1 - s)) / (4 * math.pi)) * n


def roads_in(key):
    data = linz.fetch('topographic-v2', f'{Z}/{key[0]}/{key[1]}', 'pbf')
    layer = mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('streets') if data else None
    out = []
    for f in layer['features'] if layer else []:
        p, g = f['properties'], f['geometry']
        if p.get('kind') in ('secondary', 'primary', 'motorway') and p.get('status') != 'closed':
            for part in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']:
                out.append([(key[0] + x / TILE, key[1] + y / TILE) for x, y in part])
    return without_bridges(out, key)


STUB = 1000  # metres: LINZ also draws bridges on foot tracks as roads, alone in the bush


def without_bridges(lines, key):
    """Leaves out short roads that join no other and do not run on into the next tile."""
    group = list(range(len(lines)))

    def top(i):
        while group[i] != i:
            i = group[i]
        return i
    at = {}
    for i, line in enumerate(lines):
        for p in line:
            group[top(i)] = top(at.setdefault((round(p[0], 4), round(p[1], 4)), i))
    size, runs_on = collections.Counter(), set()
    for i, line in enumerate(lines):
        size[top(i)] += sum(math.dist(a, b) for a, b in zip(line, line[1:])) * 40075016.686 / 2 ** Z * 0.76
        if any(not 0.001 < v - k < 0.999 for p in line for v, k in zip(p, key)):
            runs_on.add(top(i))
    return [line for i, line in enumerate(lines) if size[top(i)] > STUB or top(i) in runs_on]


CLOSE = 0.3  # of a tile, about 500 m


def around(end, reach):
    """The tiles within reach of a place, in tiles."""
    x, y = tile_at(*end)
    return {(int(x + i * reach), int(y + j * reach)) for i in (-1, 0, 1) for j in (-1, 0, 1)}


def to_road(end, roads, reach):
    """Metres to the nearest road in those tiles, or infinity where none is that close."""
    p, size = tile_at(*end), 40075016.686 / 2 ** Z * math.cos(math.radians(end[0]))
    best = min((bake.nearest(p, a, b)[0] for key in around(end, reach) for line in roads[key] for a, b in zip(line, line[1:])), default=math.inf)
    return best * size if best <= reach else math.inf


def spots(walk, whole):
    """Where a walk may start: the ends of its lines, or anywhere on them, as a loop has no real end."""
    return {e for p in walk['parts'] for e in (p[::10] + p[-1:] if whole else (p[0], p[-1]))}


def add_roads(walks, roads, reach, whole):
    """Fetches the roads around those places."""
    keys = {k for w in walks for e in spots(w, whole) for k in around(e, reach)} - set(roads)
    print(len(walks), 'walks,', len(keys), 'tiles', flush=True)
    with cf.ThreadPoolExecutor(24) as pool:
        roads.update(zip(keys, pool.map(roads_in, keys)))


def walks():
    lines, length = collections.defaultdict(list), collections.Counter()
    for f in read('DOC_WebsiteWalkingandTrampingLns_DTO', 'geometryPrecision=6'):
        if f.get('geometry'):
            link, paths = f['attributes']['EPISERVERGUID'].replace('-', '').lower(), f['geometry']['paths']
            lines[link] += paths
            length[link] += f['attributes']['Shape__Length'] / 1000  # already metres on the ground
    out, seen = [], set()
    for f in read('DOC_Walking_Experiences', 'returnGeometry=false'):
        a = f['attributes']
        link = re.search(r'link/([0-9a-f]{32})', a['walkingAndTrampingWebPage'] or '')
        link = link and link[1]
        if link not in lines or link in seen:
            continue
        seen.add(link)
        said, km = ' '.join((a['completionTime'] or '').split()), length[link]
        h, cut = hours(said), len(a['completionTime'] or '') >= 50
        if cut and h not in (None, 'days') and km / h > 5:
            h = None  # the time that counts is in the part DOC cut off
        if h == 'days' or (h or 0) > DAY or (h is None and km > LONG) or km < 0.05:
            continue
        if h and h > 0.75 and km / h > 15:
            print('check', a['name'], said, h, round(km, 1))
        merged = linemerge(MultiLineString([[p[:2] for p in path] for path in lines[link] if len(path) > 1]))
        parts = [merged] if isinstance(merged, LineString) else list(merged.geoms)
        out.append({'name': ' '.join(a['name'].split()), 'time': '' if cut else said, 'h': round(h, 2) if h else None,
                    'grade': '' if a['difficulty'] in (None, '[]') else a['difficulty'], 'km': round(km, 1) or 0.1, 'about': tidy(a['introduction']), 'link': link,
                    'parts': [[(lat, lon) for lon, lat in p.coords] for p in parts]})
    roads, best = {}, {}
    for reach, whole, near in ((CLOSE, False, math.inf), (CLOSE, True, 200), (1, False, CLOSE * 2000)):  # further only for walks with no road close by
        todo = [w for w in out if best.get(w['link'], (math.inf,))[0] >= near]
        add_roads(todo, roads, reach, whole)
        for w in todo:
            best[w['link']] = min([(to_road(e, roads, reach), e) for e in spots(w, whole)] + ([best[w['link']]] if w['link'] in best else []))
    for w in out:
        far, (lat, lon) = best[w['link']]
        w['lat'], w['lon'] = round(lat, 5), round(lon, 5)
        if far > 200:
            w['road'] = None if far == math.inf else int(round(far, -2))
        k = math.cos(math.radians(lat))
        eased = [LineString([(b * k, a) for a, b in p]).simplify(12 / 111320) for p in w.pop('parts')]
        w['lines'] = [bake.encode([(y, x / k) for x, y in p.coords]) for p in eased]
    return sorted(out, key=lambda w: (w['name'], w['link']))


KINDS = {'City': 'city', 'Town': 'town', 'Village': 'village', 'Suburb': 'suburb', 'Locality': 'locality', 'Lake': 'lake', 'Bay': 'bay', 'Beach': 'beach', 'Island': 'island', 'Waterfall': 'falls'}


def names(path):
    out, seen = collections.defaultdict(list), set()
    for r in csv.DictReader(open(path, encoding='utf-8-sig')):
        kind = KINDS.get(r['feat_type'])
        if not kind or re.search('Replaced|Discontinued|Original', r['status']):
            continue
        try:
            lat, lon = float(r['crd_latitude']), float(r['crd_longitude'])
        except ValueError:
            continue
        if not (-47.6 < lat < -34 and 166 < lon < 179):
            continue
        rank = r['label_hierarchy']
        if kind in ('city', 'town'):  # the register keeps old spellings and towns that never grew, and only those on LINZ's own maps have a rank
            if not rank:
                kind = 'locality'
            else:
                kind = 'city' if int(rank) <= 7 else 'town' if int(rank) <= 9 else 'small'
        name = re.sub(r'\s*/\s*', ' / ', ' '.join(r['name'].split()))
        key = (kind, name, round(lat, 1), round(lon, 1))
        if key not in seen:
            seen.add(key)
            out[kind].append([name, round(lat, 4), round(lon, 4)])
    return {k: sorted(v) for k, v in sorted(out.items())}


def main():
    found = names(sys.argv[1])
    (ROOT / 'src/data/placenames.json').write_text('{\n' + ',\n'.join(f'"{k}":{json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in found.items()) + '\n}\n')
    print({k: len(v) for k, v in found.items()})
    listed = [{k: v for k, v in w.items() if v not in ('', None) or k == 'road'} for w in walks()]
    (ROOT / 'src/data/daywalks.json').write_text('[\n' + ',\n'.join(json.dumps(w, ensure_ascii=False, separators=(',', ':')) for w in listed) + '\n]\n')
    print(len(listed), 'walks', sum(1 for w in listed if 'road' in w), 'not beside a road')


if __name__ == '__main__':
    main()
