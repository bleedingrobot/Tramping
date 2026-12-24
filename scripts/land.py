"""Fetches the Outdoor Access Commission's Public Access Areas, keeping them in .cache/land so a stopped run carries on.

Data: Herenga ā Nuku Aotearoa, the Outdoor Access Commission, CC BY 4.0. It is updated monthly: delete .cache/land to
fetch it again.
"""
import concurrent.futures
import gzip
import json
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

CACHE = pathlib.Path(__file__).resolve().parent.parent / '.cache/land'
SERVICE = 'https://services2.arcgis.com/b5ADKIcWivL5vNaV/ArcGIS/rest/services/Public_Access_Areas/FeatureServer'
LAYERS = {1: 'roads', 2: 'easements', 3: 'reserves', 4: 'conservation', 5: 'parks', 6: 'other'}
FIELDS = 'OBJECTID,paa_type,common_name,managed_by,public_access,download_date'
PAGE = 2000


def ask(path, **query):
    url = f'{SERVICE}/{path}?{urllib.parse.urlencode(query)}'
    for attempt in range(6):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'Accept-Encoding': 'gzip'}), timeout=90) as r:
                data = r.read()
            data = json.loads(gzip.decompress(data) if data[:2] == b'\x1f\x8b' else data)
            if 'error' not in data:
                return data
            wrong = data['error']
        except (urllib.error.URLError, TimeoutError, ConnectionError, ValueError) as e:
            wrong = e
        time.sleep(2 ** attempt)
    raise RuntimeError(f'{url} did not arrive: {wrong}')


def page(job):
    """One run of ids of a layer. The server sends fewer than were asked for when the shapes are large, so it may take several goes."""
    layer, lo, hi = job
    path = CACHE / f'{layer}-{lo}.json.gz'
    if path.exists():
        return path
    got, last = [], lo - 1
    while True:
        d = ask(f'{layer}/query', where=f'OBJECTID>{last} AND OBJECTID<{hi}', outFields=FIELDS, orderByFields='OBJECTID',
                outSR=4326, geometryPrecision=6, resultRecordCount=PAGE, f='geojson')
        got += d['features']
        more = d.get('exceededTransferLimit') or d.get('properties', {}).get('exceededTransferLimit')
        if not d['features'] or not more:
            break
        last = d['features'][-1]['properties']['OBJECTID']
    part = path.with_suffix('.part')
    part.write_bytes(gzip.compress(json.dumps(got).encode(), 4))
    part.rename(path)
    return path


def fetch():
    """The files of every layer, as {name: [path]}. Raises if any of the service's records are missing."""
    CACHE.mkdir(parents=True, exist_ok=True)
    jobs, count = [], {}
    for layer in LAYERS:
        stats = json.dumps([{'statisticType': k, 'onStatisticField': 'OBJECTID', 'outStatisticFieldName': k} for k in ('min', 'max', 'count')])
        row = ask(f'{layer}/query', where='1=1', outStatistics=stats, f='json')['features'][0]['attributes']
        row = {k.lower(): v for k, v in row.items()}
        count[layer] = row['count']
        jobs += [(layer, lo, lo + PAGE) for lo in range(row['min'] // PAGE * PAGE, row['max'] + 1, PAGE)]
    with concurrent.futures.ThreadPoolExecutor(6) as pool:
        paths = list(pool.map(page, jobs))
    out = {name: [p for j, p in zip(jobs, paths) if j[0] == layer] for layer, name in LAYERS.items()}
    for layer, name in LAYERS.items():
        n = sum(len(read(p)) for p in out[name])
        print(name, n, 'of', count[layer], flush=True)
        if n != count[layer]:
            raise RuntimeError(f'{name}: {n} of {count[layer]} arrived. Delete .cache/land and run it again.')
    return out


def read(path):
    return json.loads(gzip.decompress(path.read_bytes()))


if __name__ == '__main__':
    fetch()
