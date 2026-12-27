"""Makes the photos in public/plants/ from scripts/plants/sources.json.

Usage: python scripts/plants/media.py [plant id ...]   (needs pillow)

A plant's photos become <id>-1.webp, <id>-2.webp and so on, and the first is also the small <id>.webp. crop is [middle
across, middle down, width], as parts of the picture. Originals are kept in scripts/.cache/plants. Credits are shown from
src/data/plants.json, so keep the two in step.
"""
import hashlib, io, json, pathlib, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

from PIL import Image, ImageCms, ImageOps

ROOT = pathlib.Path(__file__).parents[2]
CACHE, OUT = ROOT / 'scripts/.cache/plants', ROOT / 'public/plants'
SRGB = ImageCms.createProfile('sRGB')


def fetch(url):
    f = CACHE / (hashlib.sha1(url.encode()).hexdigest()[:16] + pathlib.Path(url).suffix)
    if not f.exists():
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'hut-tracker-build/1.0'}), timeout=120) as r:
            f.write_bytes(r.read())
    return f


def load(src):
    im = ImageOps.exif_transpose(Image.open(src))
    profile = im.info.get('icc_profile')
    im = im.convert('RGB')
    return ImageCms.profileToProfile(im, ImageCms.ImageCmsProfile(io.BytesIO(profile)), SRGB) if profile else im


def cut(im, name, crop, size, quality):
    across, down, wide = crop
    w = im.width * wide
    h = w * size[1] / size[0]
    if h > im.height:
        w, h = w * im.height / h, im.height
    x, y = min(max(0, across * im.width - w / 2), im.width - w), min(max(0, down * im.height - h / 2), im.height - h)
    im.resize(size, Image.LANCZOS, box=(x, y, x + w, y + h)).save(OUT / name, quality=quality, method=6)


def make(plant, i, p):
    im = load(fetch(p['url']))
    cut(im, f'{plant}-{i + 1}.webp', p['crop'], (640, 480), 58)
    if i == 0:
        cut(im, f'{plant}.webp', p['crop'], (168, 168), 68)


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)
    plants = json.loads((ROOT / 'scripts/plants/sources.json').read_text())
    with ThreadPoolExecutor(4) as pool:
        for job in [pool.submit(make, k, i, p) for k in sys.argv[1:] or plants for i, p in enumerate(plants[k])]:
            job.result()


main()
