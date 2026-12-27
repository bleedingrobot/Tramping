"""Finds huts on the old maps that are not in today's list, to look at one by one before adding them to src/data/lost.json.

    pip install rapidocr-onnxruntime numpy pillow
    python scripts/lost.py 1979 > found.txt      # 20 to 80 minutes a year on four cores

It reads every zoom 14 tile of that year in public/topo (from pack_old.py) and prints each hut, bivouac, shelter or lodge
label with no hut of today's, and nothing already in the list, within FAR metres. About half are worth keeping. Names are
often misread, and some labels are farm huts, or a hut that moved a little and is still there. So check each on the map, and
look its name up on hutbagger.co.nz, as a hut missing from today's map can still be standing. Take the place from the hut's
little black square where there is one ("mark"), and from the label where not ("map").
"""
import concurrent.futures as cf
import io
import json
import math
import pathlib
import re
import sys

import numpy as np
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[1]
TOPO = ROOT / 'public/topo'
Z, SIDE, STEP = 14, 4, 3  # blocks of SIDE by SIDE tiles, STEP apart, so that no label is cut by every block it is in
SCALE = {1999: 1}  # the older maps are read at 1.5 times their size, as their lettering is finer
FAR, ONE = 700, 250  # metres
HUT = re.compile(r'h[uo][tfr]s?(?![a-z])|biv|n\.?z\.?f\.?s|derel|shelter|lodge', re.I)  # with the ways "Hut" is misread
reader = held = None


def tiles(year):
    out = {}
    for f in TOPO.glob(f'old-*-{year}.json'):
        for key, (part, start, size) in json.loads(f.read_text()).items():
            z, x, y = map(int, key.split('/'))
            if z == Z and size:
                out[x, y] = (TOPO / f'{f.stem}-{part}.bin', start, size)
    return out


def latlon(x, y):
    n = 2 ** Z
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * y / n)))), x / n * 360 - 180


def apart(a, b):
    return math.hypot((a[0] - b[0]) * 111320, (a[1] - b[1]) * 111320 * math.cos(math.radians(a[0])))


def read(job):
    global reader, held
    year, x0, y0 = job
    if reader is None:
        from rapidocr_onnxruntime import RapidOCR
        reader, held = RapidOCR(intra_op_num_threads=1, inter_op_num_threads=1), tiles(year)
    sheet = Image.new('RGB', (256 * SIDE, 256 * SIDE), (239, 232, 214))
    for i in range(SIDE):
        for j in range(SIDE):
            if (x0 + i, y0 + j) in held:
                path, start, size = held[x0 + i, y0 + j]
                with open(path, 'rb') as f:
                    f.seek(start)
                    sheet.paste(Image.open(io.BytesIO(f.read(size))).convert('RGB'), (256 * i, 256 * j))
    s = SCALE.get(year, 1.5)
    words, _ = reader(np.array(sheet.resize((int(sheet.width * s), int(sheet.height * s)), Image.BICUBIC)))
    return [(*latlon(x0 + sum(p[0] for p in box) / 4 / s / 256, y0 + sum(p[1] for p in box) / 4 / s / 256), text) for box, text, _ in words or [] if HUT.search(text)]


def main():
    year = int(sys.argv[1])
    known = [(h['lat'], h['lon']) for f in ('huts', 'lost') for h in json.loads((ROOT / f'src/data/{f}.json').read_text())]
    jobs = sorted({(year, x // STEP * STEP, y // STEP * STEP) for x, y in tiles(year)})
    seen = []
    with cf.ProcessPoolExecutor() as pool:
        for some in pool.map(read, jobs, chunksize=4):
            for lat, lon, text in some:
                if all(apart((lat, lon), k) > FAR for k in known) and all(apart((lat, lon), k) > ONE for k in seen):
                    seen.append((lat, lon))
                    print(year, round(lat, 5), round(lon, 5), text, flush=True)


if __name__ == '__main__':
    main()
