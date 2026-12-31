"""Fetches DOC's recreational hunting areas and the web page about each, keeping them in .cache/hunt. Delete that folder to
fetch them again.

  python scripts/hunt.py          # fetches them, and prints the fields and the values the short ones take

Data: Department of Conservation, from its open data site.
"""
import collections
import concurrent.futures
import gzip
import hashlib
import json
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

CACHE = pathlib.Path(__file__).resolve().parent.parent / '.cache/hunt'
SERVICE = 'https://services1.arcgis.com/3JjYDyG3oajxU6HO/arcgis/rest/services/DOC_Recreational_Hunting_Areas/FeatureServer/0'
PAGE = 100  # the shapes are large


def ask(url, **query):
    url = f'{url}?{urllib.parse.urlencode(query)}'
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding': 'gzip'}), timeout=120) as r:
                data = r.read()
            data = json.loads(gzip.decompress(data) if data[:2] == b'\x1f\x8b' else data)
            if 'error' not in data:
                return data
            wrong = data['error']
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
            wrong = e
        time.sleep(2 ** attempt)
    raise RuntimeError(f'{url} did not arrive: {wrong}')


def fetch():
    """The service's own description, and every area as GeoJSON features. Raises if any are missing."""
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / 'areas.json.gz'
    if not path.exists():
        about = ask(SERVICE, f='json')
        key = about.get('objectIdField') or next(f['name'] for f in about['fields'] if f['type'] == 'esriFieldTypeOID')
        ids = sorted(ask(f'{SERVICE}/query', where='1=1', returnIdsOnly='true', f='json')['objectIds'])
        got = []
        for i in range(0, len(ids), PAGE):
            some = ids[i:i + PAGE]
            got += ask(f'{SERVICE}/query', where=f'{key}>={some[0]} AND {key}<={some[-1]}', outFields='*', outSR=4326, geometryPrecision=6, resultRecordCount=PAGE, f='geojson')['features']
            print(len(got), 'of', len(ids), flush=True)
        if len(got) != len(ids):
            raise RuntimeError(f'{len(got)} of {len(ids)} areas arrived')
        path.write_bytes(gzip.compress(json.dumps({'about': about, 'areas': got}).encode(), 5))
    d = json.loads(gzip.decompress(path.read_bytes()))
    return d['about'], d['areas']


def page(link):
    """A web page as (its address in the end, its HTML), or (link, '') if DOC no longer has it."""
    path = CACHE / f'page-{hashlib.sha1(link.encode()).hexdigest()[:16]}.gz'
    if not path.exists():
        address = link.replace('http://', 'https://').replace('//doc.govt.nz', '//www.doc.govt.nz')
        for attempt in range(4):
            try:
                with urllib.request.urlopen(urllib.request.Request(address, headers={'User-Agent': 'Mozilla/5.0'}), timeout=40) as r:
                    text = r.url + '\n' + r.read().decode('utf-8', 'replace')
                break
            except urllib.error.HTTPError as e:
                if e.code in (404, 410):
                    text = link + '\n'
                    break
                time.sleep(2 ** attempt)
            except (urllib.error.URLError, TimeoutError, ConnectionError):
                time.sleep(2 ** attempt)
        else:
            raise RuntimeError(f'{link} did not arrive')
        path.write_bytes(gzip.compress(text.encode(), 6))
    return tuple(gzip.decompress(path.read_bytes()).decode().split('\n', 1))


def pages(areas):
    """Every page the areas point to, as {link: (address, HTML)}. A few at a time, to go easy on DOC's site."""
    links = sorted({a['properties']['HuntingWebPage'] for a in areas if a['properties']['HuntingWebPage']})
    with concurrent.futures.ThreadPoolExecutor(5) as pool:
        return dict(zip(links, pool.map(page, links)))


if __name__ == '__main__':
    about, areas = fetch()
    print(len(pages(areas)), 'pages')
    print(about.get('name'), about.get('copyrightText'), about.get('editingInfo'))
    print(about.get('description'))
    for f in about['fields']:
        seen = collections.Counter(str(a['properties'].get(f['name'])) for a in areas)
        print(f"\n{f['name']} ({f['type']}): {len(seen)} values")
        for v, n in seen.most_common(12):
            print('  ', n, v[:200])
