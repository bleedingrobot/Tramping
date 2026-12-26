"""Draws the maps in the research notes: Topo50 from public/topo with the ways in drawn over it.

  python scripts/research_map.py [<id> ...]     # all of the maps in research_maps.json if none is named

Each map there has a region, a box (north, west, south, east), a zoom, lines ({color, dash, points}) and places
({name, at, side}). Points are [lat, lon]. Lines are traced by eye, so say so in the note's caption.
Maps: LINZ, CC BY 4.0.
"""
import io
import json
import math
import pathlib
import sys

from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).resolve().parent.parent
TOPO = ROOT / 'public/topo'
FONT = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
WIDE = 1400  # pixels across the finished map


def at(lat, lon, z):
    n = 2 ** z * 256
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def tile(packs, z, x, y):
    """The tile, enlarged from the nearest zoom out that the packs hold."""
    for up in range(4):
        for name, index in packs:
            t = index.get(f'{z - up}/{x >> up}/{y >> up}')
            if not t:
                continue
            with open(TOPO / f'{name}-{t[0]}.bin', 'rb') as f:
                f.seek(t[1])
                im = Image.open(io.BytesIO(f.read(t[2]))).convert('RGB')
            if up:
                side = im.width >> up
                ox, oy = (x % (1 << up)) * side, (y % (1 << up)) * side
                im = im.crop((ox, oy, ox + side, oy + side))
            return im.resize((256, 256), Image.LANCZOS)
    raise SystemExit(f'No topo tile at {z}/{x}/{y}')


def dashes(points, on, off):
    """The line cut into dashes."""
    out, run, left, pen = [], [points[0]], on, True
    for a, b in zip(points, points[1:]):
        while (d := math.dist(a, b)) > left:
            a = (a[0] + (b[0] - a[0]) * left / d, a[1] + (b[1] - a[1]) * left / d)
            if pen:
                out.append(run + [a])
            pen, run, left = not pen, [a], off if pen else on
        left -= d
        run.append(b)
    return out + ([run] if pen else [])


def draw(id, m):
    n, w, s, e = m['box']
    z = m['zoom']
    (x0, y0), (x1, y1) = at(n, w, z), at(s, e, z)
    packs = [(p, json.loads((TOPO / f'{p}.json').read_text())) for p in (m['region'], 'nz-between', 'nz')]
    im = Image.new('RGB', (round(x1 - x0), round(y1 - y0)))
    for x in range(int(x0 // 256), int(x1 // 256) + 1):
        for y in range(int(y0 // 256), int(y1 // 256) + 1):
            im.paste(tile(packs, z, x, y), (round(x * 256 - x0), round(y * 256 - y0)))
    k = WIDE / im.width
    im = im.resize((WIDE, round(im.height * k)), Image.LANCZOS)
    pen = ImageDraw.Draw(im)
    spot = lambda p: ((at(*p, z)[0] - x0) * k, (at(*p, z)[1] - y0) * k)
    for line in m['lines']:
        points = [spot(p) for p in line['points']]
        for part in dashes(points, 20, 13) if line.get('dash') else [points]:
            pen.line(part, 'white', 15, 'curve')
            pen.line(part, line['color'], 9, 'curve')
    font = ImageFont.truetype(FONT, 34)
    for p in m['places']:
        x, y = spot(p['at'])
        pen.ellipse((x - 11, y - 11, x + 11, y + 11), '#14251e', 'white', 4)
        dx, anchor = (20, 'lm') if p.get('side') != 'left' else (-20, 'rm')
        pen.text((x + dx, y + p.get('down', 0)), p['name'], '#14251e', font, anchor, stroke_width=6, stroke_fill='white')
    out = ROOT / f"public/art/research/{m['region']}/{id}.webp"
    out.parent.mkdir(parents=True, exist_ok=True)
    im.save(out, quality=72, method=6)
    print(out.relative_to(ROOT), im.size, f'{out.stat().st_size // 1000} kB')


maps = json.loads((ROOT / 'scripts/research_maps.json').read_text())
for id in sys.argv[1:] or maps:
    draw(id, maps[id])
