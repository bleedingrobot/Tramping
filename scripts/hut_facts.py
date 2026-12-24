"""Adds what the Department of Conservation says about each hut to src/data/huts.json: bunks, type, whether it is
closed, what is there ("has") and its web page ("link"). Huts are matched by their DOC asset number, "doc".

  python scripts/hut_facts.py

Bunks and types already in the file stay as they are. Data: Department of Conservation, CC BY 4.0.
"""
import json
import pathlib
import re
import urllib.request

FILE = pathlib.Path(__file__).resolve().parent.parent / 'src/data/huts.json'
BASE = 'https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services/'
TYPES = {'Standard Hut': 'standard', 'Basic/Bivvy Hut': 'basic', 'Serviced Hut': 'serviced', 'Great Walk Hut': 'great walk', 'Serviced-Alpine Hut': 'serviced alpine'}


def rows(service):
    out = []
    while True:
        url = f'{BASE}{service}/FeatureServer/0/query?where=1%3D1&outFields=*&returnGeometry=false&f=json&orderByFields=OBJECTID&resultRecordCount=1000&resultOffset={len(out)}'
        with urllib.request.urlopen(url, timeout=60) as r:
            data = json.load(r)
        out += [f['attributes'] for f in data['features']]
        if not data.get('exceededTransferLimit'):
            return out


def main():
    pages = {int(x['assetId']): x['staticLink'] for x in rows('DOC_Huts') if x['assetId']}
    facts = {int(x['SortField']): x for x in rows('DOC_Huts_Open_Data') if x['SortField']}
    huts = json.loads(FILE.read_text())
    for h in huts:
        page, f = re.search(r'/link/([0-9a-f]{32})\.aspx', pages.get(h.get('doc')) or ''), facts.get(h.get('doc'))
        if page:
            h['link'] = page[1]
        if not f:
            continue
        bunks = re.match(r'\d+', f.get('CharValue4') or '')
        if bunks and int(bunks[0]) and not h.get('bunks'):
            h['bunks'] = int(bunks[0])
        if f['SubObjectType'] in TYPES and not h.get('type'):
            h['type'] = TYPES[f['SubObjectType']]
        h.pop('closed', None)
        if f.get('CharValue2') == 'CLSD':
            h['closed'] = True
        if (f.get('CharValue3') or 'None') != 'None':
            h['has'] = f['CharValue3']
    FILE.write_text('[\n' + ',\n'.join(json.dumps(h, ensure_ascii=False) for h in huts) + '\n]\n')
    print({k: sum(1 for h in huts if h.get(k)) for k in ('link', 'bunks', 'type', 'closed', 'has')}, len(huts))


if __name__ == '__main__':
    main()
