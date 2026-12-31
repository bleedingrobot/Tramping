"""Builds public/hunt/<area>.json, where DOC lets people hunt, from its recreational hunting areas and the web page about
each (scripts/hunt.py fetches both).

  pip install numpy shapely
  python scripts/bake_hunt.py          # or name areas to bake just those

Each file is {"read": the day it was fetched, "words": [text], "areas": [[kind, name, type, animals, dogs, season, about, page, [polygon]]]}.
Everything from name to page is a place in "words", and a polygon is a list of encoded rings, as in the land files: the
outside first, then any holes. Parts of one block are joined, and the outlines are eased by a few metres.
Kinds: p open with a permit, r restricted, x no hunting.
Data: Department of Conservation, CC BY 4.0.
"""
import collections
import concurrent.futures
import datetime
import html
import json
import math
import pathlib
import re
import sys
import zoneinfo

import numpy as np
import shapely

import hunt
from bake_land import M, box, ring

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/hunt'
KIND = {'Permitted': 'p', 'Restricted': 'r', 'Prohibited': 'x'}
TYPE = {'Ordinary': '', 'Roar': 'roar', 'Balloted Roar block': 'ballot', 'RHA': 'rha', 'Gamebird': 'bird'}
DOGS = {'Dogs0': 'none', 'Hunting1': 'few', 'Hunting2': 'permit', 'Hunting3': 'yes', 'Hunting4': 'permit kiwi', 'Hunting5': 'kiwi', 'Hunting6': 'few permit'}
PERMIT = {'OpenArea': 'p', 'RestrictedArea': 'r'}
EASE = 8  # metres an outline may move

plain = lambda s: ' '.join(html.unescape(re.sub(r'<[^>]+>', ' ', s or '')).split()).replace(' .', '.').replace(' ,', ',')


def animal(name):
    """DOC's "Deer - Red" as "red deer"."""
    kind, _, sort = name.partition(' - ')
    sort = {'Sika': 'sika', 'Sambar': 'sambar', 'Rusa': 'rusa', 'Wapiti': 'wapiti', 'Red': 'red deer', 'Fallow': 'fallow deer', 'White-tail': 'white-tailed deer'}.get(sort, sort)
    return sort or kind.lower()


def about(page):
    """What a page says, as {animals, dogs, season, about, permit}, or None if DOC no longer has the page."""
    main = re.search(r'<main.*?</main>', page, re.S)
    if not main:
        return None
    main, out = main.group(0), dict(animals='', dogs='', season='', permit='')
    out['about'] = plain((re.search(r'<doc-introduction-text>(.*?)</doc-introduction-text>', main, re.S) or [0, ''])[1])
    for part in re.findall(r'<doc-(?:single|multi)-category (.*?)</doc-(?:single|multi)-category>', main, re.S):
        get = lambda like: (re.search(like, part, re.S) or [0, ''])[1]
        kind, icon, says = get(r'category-name="([^"]*)"'), get(r'icon="([^"]*)"'), plain(get(r'#description>(.*?)</template>'))
        if kind == 'Species':
            out['animals'] = ', '.join(animal(x['name']) for x in json.loads(html.unescape(get(r":categories='(.*?)'"))) if x['name'] != 'Unknown')
        elif kind == 'PermitType':
            out['permit'] = icon
        elif kind == 'HuntingDogsAllowed':
            out['dogs'] = DOGS[icon]
        elif 'Seasonal restrictions' in part:
            out['season'] = '' if says.startswith('Before lighting a fire') else says  # the same words on every page of a district
    return out


def load():
    _, areas = hunt.fetch()
    pages = {link: (address, about(text)) for link, (address, text) in hunt.pages(areas).items()}
    shapes, facts, odd = [], [], collections.Counter()
    for a in areas:
        p = a['properties']
        address, says = pages.get(p['HuntingWebPage'], ('', None))
        if not says:
            address, says = '', dict(animals='', dogs='', season='', about='', permit='')
        kind = KIND[p['HuntStatus']]
        said = PERMIT.get(says['permit'])
        if kind != 'x' and said and said != kind:
            odd[p['HuntStatus'], says['permit']] += 1
            kind = 'r'  # the map and the page disagree, so go by the stricter
        name = ' '.join((p['HuntBlockName'] or p['PermitArea'] or '').split())
        if kind == 'x':
            says = dict(says, animals='', dogs='', season='', about='')
        shapes.append(shapely.from_geojson(json.dumps(a['geometry'])))
        facts.append((kind, name, TYPE[p['BlockType']], says['animals'], says['dogs'], says['season'], says['about'], address.replace('https://www.doc.govt.nz', '')))
    print('map and page disagree:', dict(odd), '| pages gone:', sum(not s for _, s in pages.values()))
    return np.array(shapes, dtype=object), facts


def bake(region):
    west, south, east, north = edge = box(region)
    wide = M * math.cos(math.radians((south + north) / 2))
    groups = collections.defaultdict(list)
    for i in TREE.query(shapely.box(*edge)):
        groups[FACTS[i]].append(SHAPES[i])
    words, areas = {'': 0}, []
    for (kind, *facts), parts in sorted(groups.items()):
        parts = shapely.make_valid(np.array(parts, dtype=object))
        parts = shapely.make_valid(shapely.transform(shapely.clip_by_rect(parts, *edge), lambda p: p * (wide, M)))
        whole = shapely.make_valid(shapely.union_all(shapely.set_precision(parts, 0.5)).simplify(EASE))
        polygons = []
        for g in shapely.get_parts(shapely.get_parts(whole)):
            if g.geom_type != 'Polygon' or g.area < 400:
                continue
            rings = [ring(g.exterior, wide)] + [ring(h, wide) for h in g.interiors if shapely.Polygon(h).area > 400]
            if rings[0]:
                polygons.append([r for r in rings if r])
        if polygons:
            areas.append([kind, *(words.setdefault(w, len(words)) for w in facts), polygons])
    path = OUT / f"{region['id']}.json"
    path.write_text(json.dumps({'read': READ, 'words': list(words), 'areas': areas}, ensure_ascii=False, separators=(',', ':')) + '\n')
    return region['id'], path.stat().st_size, len(areas)


def main():
    global SHAPES, FACTS, TREE, READ
    regions = [r for f in ('regions', 'gaps') for r in json.loads((ROOT / f'src/data/{f}.json').read_text())]
    SHAPES, FACTS = load()
    READ = datetime.datetime.fromtimestamp((hunt.CACHE / 'areas.json.gz').stat().st_mtime, zoneinfo.ZoneInfo('Pacific/Auckland')).strftime('%Y-%m-%d')
    TREE = shapely.STRtree(SHAPES)
    OUT.mkdir(exist_ok=True)
    todo = [r for r in regions if not sys.argv[1:] or r['id'] in sys.argv[1:]]
    with concurrent.futures.ProcessPoolExecutor(3, mp_context=__import__('multiprocessing').get_context('fork')) as pool:
        for done in pool.map(bake, todo):
            print(*done, flush=True)


if __name__ == '__main__':
    main()
