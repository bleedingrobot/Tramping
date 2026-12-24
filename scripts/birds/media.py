"""Makes public/birds/ from the photos and recordings in scripts/birds/sources.json.

Usage: python scripts/birds/media.py [bird id ...]   (needs ffmpeg, numpy and pillow)

A bird's photos become <id>-1.webp, <id>-2.webp and the small <id>.webp; crop is [middle across, middle down, width], as
parts of the picture. A call becomes a short <file>.mp3, and <file>.webp is a picture of its sound, used as a mask.
Originals are kept in scripts/.cache/birds. Credits are shown from src/data/birds.json, so keep the two in step.
"""
import hashlib, json, pathlib, subprocess, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).parents[2]
CACHE, OUT = ROOT / 'scripts/.cache/birds', ROOT / 'public/birds'
RATE, STEP, LONG = 24000, 256, 14  # samples a second, samples a column, seconds kept


def fetch(url):
    f = CACHE / (hashlib.sha1(url.encode()).hexdigest()[:16] + pathlib.Path(url).suffix)
    if not f.exists():
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'hut-tracker-build/1.0'}), timeout=120) as r:
            f.write_bytes(r.read())
    return f


def photo(src, name, crop, size, quality):
    im = ImageOps.exif_transpose(Image.open(src)).convert('RGB')
    across, down, wide = crop
    w = im.width * wide
    h = w * size[1] / size[0]
    if h > im.height:
        w, h = w * im.height / h, im.height
    x, y = min(max(0, across * im.width - w / 2), im.width - w), min(max(0, down * im.height - h / 2), im.height - h)
    im.resize(size, Image.LANCZOS, box=(x, y, x + w, y + h)).save(OUT / name, quality=quality, method=6)


def loudness(path):
    """Decibels above the usual level at each pitch, as [pitch, time]."""
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32)
    parts = np.lib.stride_tricks.sliding_window_view(x, 512)[::STEP] * np.hanning(512).astype(np.float32)
    z = 20 * np.log10(np.abs(np.fft.rfft(parts, axis=1)).T / 512 + 1e-7)[8:]
    return z - np.median(z, axis=1, keepdims=True), len(x) / RATE


def call(c):
    src = fetch(c['url'])
    start = c.get('start')
    if start is None:  # the stretch where the bird stands out most
        z, secs = loudness(src)
        n = int(LONG * RATE / STEP)
        loud = np.convolve(np.percentile(z, 97, axis=0), np.ones(n) / n, 'valid') if z.shape[1] > n else np.zeros(1)
        start = loud.argmax() * STEP / RATE
    out = OUT / f"{c['file']}.mp3"
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-ss', f'{start:.2f}', '-t', str(LONG), '-i', src, '-ac', '1', '-ar', '32000',
                    '-map_metadata', '-1', '-vn', '-af', 'afade=t=in:d=0.15,loudnorm=I=-18:TP=-2,areverse,afade=t=in:d=0.4,areverse', '-b:a', '56k', out], check=True)
    z, _ = loudness(out)
    z = np.clip(z - 6, 0, 30) / 30
    rows = np.cumsum((z ** 2).sum(axis=1))
    low, high = np.searchsorted(rows, rows[-1] * 0.03), np.searchsorted(rows, rows[-1] * 0.97)
    low, high = max(0, low - 8), min(z.shape[0], max(high + 8, low + 50))
    a = Image.fromarray(np.uint8(z[low:high][::-1] * 255)).resize((480, 80), Image.BOX if z.shape[1] > 480 else Image.BICUBIC)
    a = a.point(lambda v: min(255, int(v * 1.7)))
    im = Image.new('RGBA', a.size, (0, 0, 0, 0))
    im.putalpha(a)
    im.save(OUT / f"{c['file']}.webp", quality=1, alpha_quality=60, method=6)


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(exist_ok=True)
    birds = json.loads((ROOT / 'scripts/birds/sources.json').read_text())
    only = sys.argv[1:] or list(birds)
    with ThreadPoolExecutor(4) as pool:
        jobs = []
        for k in only:
            for i, p in enumerate(birds[k]['photos']):
                jobs.append(pool.submit(lambda k=k, i=i, p=p: photo(fetch(p['url']), f'{k}-{i + 1}.webp', p['crop'], (720, 540), 74)))
            p = birds[k]['photos'][0]
            jobs.append(pool.submit(lambda k=k, p=p: photo(fetch(p['url']), f'{k}.webp', p['crop'], (168, 168), 72)))
            jobs += [pool.submit(call, c) for c in birds[k]['calls']]
        for j in jobs:
            j.result()


main()
