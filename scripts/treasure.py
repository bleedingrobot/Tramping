"""Where the drawings go on the treasure map: mountains on the peaks, hills, trees in the bush, and ships, whales and monsters at sea.

Reads public/terrain/nz/height.png and all-plain.webp. Writes public/terrain/nz/treasure.bin, 8 bytes a drawing, the ones seen from
furthest off first: x and y in zoom 10 pixels from the corner of the country, times 4.9 (uint16 each), metres above the sea (uint16),
the kind (uint8, KINDS in src/look/glyphs.js) and how far off it can be seen (uint8): it is the first of its neighbours for
1.5 * 2^(n/16) km around.

    pip install numpy scipy pillow
    python scripts/treasure.py
"""
import json, math
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree

ROOT = Path(__file__).resolve().parent.parent
Image.MAX_IMAGE_PIXELS = None
MOUNTAIN, SNOWY, VOLCANO, HILL, TREES, TUSSOCK, SHEEP, MONSTER, WHALE, SHIP, WAVES = range(11)
ROOM = {MOUNTAIN: 1, SNOWY: 1, VOLCANO: 1.25, HILL: .95, TREES: .62, TUSSOCK: 1.5, SHEEP: 3.2, MONSTER: 2.7, WHALE: 2.4, SHIP: 2.5, WAVES: 2.1}
CELL, KM = 4, 0.468  # zoom 10 pixels between heights, and about how many km that is
rng = np.random.default_rng(1642)

grid = json.loads((ROOT / 'src/data/beyond.json').read_text())
raw = np.asarray(Image.open(ROOT / 'public/terrain/nz/height.png'))
h = raw.astype(np.float32) if raw.ndim == 2 else (raw[..., 0].astype(np.float32) * 256 + raw[..., 1])
H, W = h.shape
plain = np.asarray(Image.open(ROOT / 'public/terrain/nz/all-plain.webp').convert('RGB').resize((W, H), Image.BILINEAR)).astype(np.float32) / 255
r, g, b = plain[..., 0], plain[..., 1], plain[..., 2]
land = h > 0
wet = (b - r > .13) & (b > g - .05)
bush = nd.uniform_filter(((g - r > .07) & ~wet & land).astype(np.float32), 5)
gold = nd.uniform_filter(((r - g > .03) & (g - b > .15) & land).astype(np.float32), 5)
farm = nd.uniform_filter(((g - r > 0) & (g - r < .07) & (g - b > .1) & land).astype(np.float32), 5)
out = nd.distance_transform_edt(~land) * KM  # km offshore
inland = nd.distance_transform_edt(land) * KM

smooth = nd.gaussian_filter(h, 0.8)
low = nd.minimum_filter(smooth, 13)
relief = smooth - low
tops = (smooth == nd.maximum_filter(smooth, 5)) & land & ~wet & (relief > 90)
ys, xs = np.nonzero(tops)
found = []  # x, y, height, kind, priority
for x, y in zip(xs, ys):
    up, rel = float(h[y, x]), float(relief[y, x])
    kind = SNOWY if up > 1900 else MOUNTAIN if rel > 330 or up > 1000 else HILL
    found.append((x, y, up, kind, (3e4 if kind != HILL else 2e4) + up + rel))


def at(lat, lon):
    world = 256 * 1024
    return ((lon + 180) / 360 * world - grid['x0']) / CELL, ((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * world - grid['y0']) / CELL


for lat, lon, up in [(-39.2968, 174.0634, 2518), (-39.2817, 175.5685, 2797), (-39.1567, 175.6321, 2287)]:  # Taranaki, Ruapehu, Ngauruhoe
    x, y = at(lat, lon)
    found.append((x, y, up, VOLCANO, 9e4 + up))


def scatter(n, ok, kind, first, wobble=100):
    x, y = rng.uniform(1, W - 2, n), rng.uniform(1, H - 2, n)
    for a, c in zip(x, y):
        i, j = int(c), int(a)
        if ok[i, j]: found.append((a, c, float(h[i, j]), kind, first + rng.uniform(0, wobble)))


dry = land & ~wet & (inland > .9)
scatter(900000, dry & (bush > .6) & (relief < 900), TREES, 1e4)
scatter(250000, dry & (gold > .7) & (relief < 300), TUSSOCK, 8e3)
scatter(200000, dry & (farm > .8) & (relief < 90), SHEEP, 7e3)
sea = out > 5
scatter(4000, sea & (out > 14), MONSTER, 5e3, 1000)
scatter(3000, sea & (out > 9), WHALE, 5e3, 1000)
scatter(4000, sea & (out > 8), SHIP, 5e3, 1000)
scatter(120000, sea, WAVES, 1e3)

p = np.array(found)
p = p[np.argsort(-p[:, 4], kind='stable')]
room = np.array([ROOM[int(k)] for k in p[:, 3]])
offshore = out[np.clip(p[:, 1].astype(int), 0, H - 1), np.clip(p[:, 0].astype(int), 0, W - 1)]
at_sea = p[:, 3] >= MONSTER
best = np.full(len(p), -1)
alive = np.arange(len(p))
for n in range(0, 116, 4):  # a quarter of a doubling at a time
    radius = 1.5 * 2 ** (n / 16) / KM
    # At sea a drawing as large as this has to clear the coast.
    alive = alive[~at_sea[alive] | (offshore[alive] > radius * KM * room[alive] * .42)]
    keep = []
    # Within each round the first in line keeps its place and those too near it go.
    tree = cKDTree(p[alive, :2])
    gone = np.zeros(len(alive), bool)
    for i, k in enumerate(alive):
        if gone[i]: continue
        keep.append(k)
        near = tree.query_ball_point(p[k, :2], radius * (room[k] + 3.2) / 2 if room[k] > 2 else radius * (room[k] + 3.2) / 2)
        for j in near:
            if j > i and not gone[j]:
                q = alive[j]
                apart = math.hypot(*(p[k, :2] - p[q, :2]))
                if at_sea[k] == at_sea[q] and apart < radius * (room[k] + room[q]) / 2: gone[j] = True
    alive = np.array(keep)
    best[alive] = n
    print(n, len(alive), np.bincount(p[alive, 3].astype(int), minlength=11).tolist(), flush=True)

keep = np.nonzero(best >= 0)[0]
keep = keep[np.argsort(-best[keep], kind='stable')]
rec = np.zeros(len(keep), dtype=[('x', '<u2'), ('y', '<u2'), ('h', '<u2'), ('k', 'u1'), ('n', 'u1')])
rec['x'], rec['y'], rec['h'], rec['k'], rec['n'] = np.round(p[keep, 0] * CELL * 4.9), np.round(p[keep, 1] * CELL * 4.9), p[keep, 2], p[keep, 3], best[keep]
(ROOT / 'public/terrain/nz/treasure.bin').write_bytes(rec.tobytes())
print(len(rec), 'drawings,', rec.nbytes, 'bytes')
