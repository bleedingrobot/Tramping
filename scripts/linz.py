"""Fetches LINZ Basemaps tiles, keeping them in .cache/linz so a stopped run carries on.

The key in LINZ_KEY is the free one that https://basemaps.linz.govt.nz gives each visitor. Requests
stay well under the 1,000 a minute that it allows.
"""
import gzip
import os
import pathlib
import threading
import time
import urllib.error
import urllib.request

CACHE = pathlib.Path(__file__).resolve().parent.parent / '.cache/linz'
PER_MINUTE = int(os.environ.get('LINZ_PER_MINUTE', 660))
lock, next_slot = threading.Lock(), [0.0]


def fetch(tileset, key, ext):
    """The tile as bytes, empty where the map has none."""
    path = CACHE / tileset / f'{key}.{ext}'
    if path.exists():
        return path.read_bytes()
    url = f"https://basemaps.linz.govt.nz/v1/tiles/{tileset}/WebMercatorQuad/{key}.{ext}?api={os.environ['LINZ_KEY']}"
    for attempt in range(5):
        with lock:
            slot = next_slot[0] = max(next_slot[0] + 60 / PER_MINUTE, time.time())
        time.sleep(max(0, slot - time.time()))
        try:
            with urllib.request.urlopen(url, timeout=30) as r:
                data = r.read()
            if data[:2] == b'\x1f\x8b':
                data = gzip.decompress(data)
            break
        except urllib.error.HTTPError as e:
            if e.code == 404:
                data = b''
                break
            if e.code not in (429, 500, 502, 503, 504):
                raise
            time.sleep(20 if e.code == 429 else 2 ** attempt)
        except (urllib.error.URLError, TimeoutError, ConnectionError):
            time.sleep(2 ** attempt)
    else:
        raise RuntimeError(f'{tileset} {key} did not arrive')
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(f'.{threading.get_ident()}.{os.getpid()}')
    part.write_bytes(data)
    part.rename(path)
    return data
