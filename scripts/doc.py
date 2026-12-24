"""Reads the Department of Conservation's own track lines, which include many that Topo50 lacks.

What was read is kept in .cache/doc.json; delete it to fetch the latest.
Data: Crown Copyright, Department of Conservation Te Papa Atawhai, CC BY.
"""
import json
import pathlib
import re
import urllib.request

CACHE = pathlib.Path(__file__).resolve().parent.parent / '.cache/doc.json'
URL = ('https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services/DOC_Tracks_EAM/FeatureServer/0/query'
       '?where=1%3D1&outFields=*&outSR=4326&orderByFields=OBJECTID&resultRecordCount=1000&f=geojson&resultOffset=')
SHORT = {'tk': 'Track', 'tks': 'Tracks', 'trk': 'Track', 'w/way': 'Walkway', 'ww': 'Walkway', 'wway': 'Walkway', 'rd': 'Road', 'ck': 'Creek', 'stm': 'Stream',
         'jctn': 'Junction', 'jcn': 'Junction', 'jtn': 'Junction', 'jnct': 'Junction', 'junctn': 'Junction', 'crpk': 'Car Park', 'carpk': 'Car Park',
         'pk': 'Peak', 'nth': 'North', 'sth': 'South', 'biv': 'Bivvy', 'bivy': 'Bivvy', 'mtb': 'Mountain Bike', 'br': 'Bridge', 'lwr': 'Lower', 'upr': 'Upper', 'sr': 'Scenic Reserve', 'pt': 'Point', 'to': 'to', 'and': 'and', 'via': 'via'}


CUT = 40  # DOC cuts names off at this length, often inside a word


def tidy(name, words=()):
    """DOC's asset name as people would write it. words are the ones known to be whole. For example, 'Moanui Tk - Moanui To Koranga Forks Hut' becomes 'Moanui Track - Moanui to Koranga Forks Hut'."""
    if len(name) >= CUT and name.split()[-1].lower() not in words:
        name = name[:CUT].rsplit(None, 1)[0]
        name = re.sub(r'(\s+(to|of|and|via|-))+$', '', name, flags=re.I)
    name = re.sub(r'\s*\([^)]*(\)|$)|\b(CLSD|TAT)\b|^TRACK - ', '', name, flags=re.I)
    name = re.sub(r"[\w/']+", lambda m: SHORT.get(m[0].lower(), m[0]), name)
    return re.sub(r'\s+', ' ', name).strip(' -')


def fetch(boxes):
    """{range id: [{name, kind, points: [[lon, lat], ...]}]} for the tracks in each (west, south, east, north) box."""
    if not CACHE.exists():
        rows = []
        while True:
            with urllib.request.urlopen(URL + str(len(rows)), timeout=120) as r:
                page = json.load(r)['features']
            rows += page
            if len(page) < 1000:
                break
        CACHE.parent.mkdir(exist_ok=True)
        CACHE.write_text(json.dumps(rows))
    rows, out = json.loads(CACHE.read_text()), {k: [] for k in boxes}
    words = {w.lower() for f in rows for w in f['properties']['TechObjectName'][:CUT].split()[:-1]}
    for f in rows:
        p, g = f['properties'], f['geometry']
        if not g:
            continue
        shut = any(p[f'CharName{i}'] == 'USER_STATUS' and p[f'CharValue{i}'] != 'OPEN' for i in range(1, 12))
        kind = 'closed' if shut else 'route' if p['SubObjectType'] == 'Route' else 'track'
        for points in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']:
            for k, (west, south, east, north) in boxes.items():
                run = []
                for q in points + [None]:  # only the parts on this map
                    if q and west < q[0] < east and south < q[1] < north:
                        run.append(q[:2])
                        continue
                    if len(run) > 1:
                        out[k].append({'name': tidy(p['TechObjectName'], words), 'kind': kind, 'points': run})
                    run = []
    return out
