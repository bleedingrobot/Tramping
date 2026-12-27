"""Fetches the geological units of GNS Science's Geological Map of New Zealand 1:250 000 (QMAP), keeping them in
.cache/rock so a stopped run carries on.

Data: Heron, D.W. (custodian) 2023, Geological Map of New Zealand 1:250 000 (4th ed.), GNS Science, CC BY 4.0,
https://doi.org/10.21420/5XTJ-5718. Delete .cache/rock to fetch it again.
"""
import concurrent.futures
import gzip
import json
import pathlib
import time
import urllib.error
import urllib.parse
import urllib.request

CACHE = pathlib.Path(__file__).resolve().parent.parent / '.cache/rock'
SERVICE = 'https://gis.gns.cri.nz/server/rest/services/NZL_GNS_250K_Geology_2023/NZL_GNS_250K_geology_WMS/MapServer'
UNITS = 55  # the layer of the geological units of the mainland
PAGE = 200


def ask(path, **query):
    url = f'{SERVICE}/{path}?{urllib.parse.urlencode(query)}'
    for attempt in range(5):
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


def page(ids):
    path = CACHE / f'{ids[0]}.json.gz'
    if not path.exists():
        got = ask(f'{UNITS}/query', objectIds=','.join(map(str, ids)), outFields='*', outSR=4326, geometryPrecision=6, f='geojson')['features']
        if len(got) != len(ids):
            raise RuntimeError(f'{len(got)} of {len(ids)} arrived, from {ids[0]}')
        part = path.with_suffix('.part')
        part.write_bytes(gzip.compress(json.dumps(got).encode(), 4))
        part.rename(path)
    return path


def fetch():
    """Every unit, as GeoJSON features."""
    CACHE.mkdir(parents=True, exist_ok=True)
    ids = sorted(ask(f'{UNITS}/query', where='1=1', returnIdsOnly='true', f='json')['objectIds'])
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        paths = list(pool.map(page, [ids[i:i + PAGE] for i in range(0, len(ids), PAGE)]))
    out = [f for p in paths for f in json.loads(gzip.decompress(p.read_bytes()))]
    print(len(out), 'units', flush=True)
    return out


if __name__ == '__main__':
    fetch()
