"""Te Araroa, the national trail, section by section.

Download "Section routes GPX" from https://www.teararoa.org.nz/trail-maps and unzip it, then:

    python scripts/araroa.py path/to/Routes      # needs no packages and no key

Writes src/data/araroa.json: { season, sections: [{ n, name, km, by, bypass, line }] }, in order from Cape Reinga to Bluff.
n is the Trust's own number, km is measured on its full line, and line is encoded as in bake_tracks.py. by is 'boat' for a section on
water. bypass is the n of the section it is another way around, and is not in the total. The ferries are left out.
The Trust updates its files through the year, so run this again with the newest, and check BYPASS, BOAT and FERRY against its names.
Data: Te Araroa Trust, teararoa.org.nz, CC BY 4.0.
"""
import json
import math
import pathlib
import re
import sys

SEASON = '2026-27'
FERRY = {64, 65}  # Cook Strait, and the boat to Ship Cove
BOAT = {7, 21, 48}  # Waikare Inlet, Pūhoi River, Whanganui River
# Another way around part of a section: { its number: the section's }
BYPASS = {3: 2, 8: 7, 10: 11, 20: 19, 22: 21, 43: 42, 47: 48, 49: 48, 50: 48, 71: 72, 74: 73, 76: 75, 85: 84}
CLOSE = 8  # metres a simplified line may stray from the Trust's
OUT = pathlib.Path(__file__).resolve().parents[1] / 'src/data/araroa.json'


def metres(a, b):
    wide = math.cos(math.radians((a[0] + b[0]) / 2))
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * wide) * 111320


def simplify(points, tolerance):
    """Douglas-Peucker, without recursion as some lines have thousands of points."""
    keep, todo = {0, len(points) - 1}, [(0, len(points) - 1)]
    while todo:
        a, b = todo.pop()
        wide = math.cos(math.radians(points[a][0]))
        (ay, ax), (by, bx) = ((p[0] * 111320, p[1] * wide * 111320) for p in (points[a], points[b]))
        long, worst, at = math.hypot(bx - ax, by - ay), tolerance, None
        for i in range(a + 1, b):
            y, x = points[i][0] * 111320, points[i][1] * wide * 111320
            f = max(0, min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / long ** 2)) if long else 0
            off = math.hypot(x - ax - f * (bx - ax), y - ay - f * (by - ay))
            if off > worst:
                worst, at = off, i
        if at:
            keep.add(at)
            todo += [(a, at), (at, b)]
    return [points[i] for i in sorted(keep)]


def encode(points):
    out, last = [], (0, 0)
    for p in points:
        now = tuple(round(v * 1e5) for v in p)
        for v in (now[0] - last[0], now[1] - last[1]):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32:
                out.append(chr((v & 31 | 32) + 63))
                v >>= 5
            out.append(chr(v + 63))
        last = now
    return ''.join(out)


def section(path, turn=False):
    text = path.read_text(encoding='utf-8')
    points = []
    for tag in re.findall(r'<trkpt[^>]*>', text):
        p = tuple(float(re.search(rf'{k}="([^"]+)"', tag)[1]) for k in ('lat', 'lon'))
        if not points or p != points[-1]:
            points.append(p)
    if turn:
        points.reverse()
    n, name = int(path.name.split('_')[0]), ' '.join(re.search(r'<trk>\s*<name>(.*?)</name>', text)[1].split())
    out = {'n': n, 'name': name, 'km': round(sum(map(metres, points, points[1:])) / 1000, 2)}
    if n in BOAT:
        out['by'] = 'boat'
    if n in BYPASS:
        out['bypass'] = BYPASS[n]
    return {**out, 'line': encode(simplify(points, CLOSE))}, points


def main(folder):
    all_, end = [], None
    for path in sorted(pathlib.Path(folder).glob('*.gpx'), key=lambda p: int(p.name.split('_')[0])):
        got, points = section(path)
        if got['n'] in FERRY:
            continue
        if 'bypass' not in got:
            if end and metres(end, points[-1]) < min(1000, metres(end, points[0])):
                got, points = section(path, True)  # a few of the files run north
            end = points[-1]
        all_.append((got, points))
    trail = [s for s in all_ if 'bypass' not in s[0]]
    for s, p in all_:
        if ('Bypass' in s['name']) != ('bypass' in s):
            print('Check BYPASS for', s['n'], s['name'])
        if 'bypass' in s:
            on = next(q for t, q in trail if t['n'] == s['bypass'])
            print(s['name'], 'leaves the trail within', round(min(metres(p[0], x) for x in on)), 'm and is back within', round(min(metres(p[-1], x) for x in on)), 'm')
    for (a, p), (b, q) in zip(trail, trail[1:]):
        if metres(p[-1], q[0]) > 100:
            print(f"{a['name']} stops {metres(p[-1], q[0]) / 1000:.1f} km short of {b['name']}")
    rows = ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s, _ in all_)
    OUT.write_text(f'{{"season":"{SEASON}","sections":[\n{rows}\n]}}\n', encoding='utf-8')
    print(len(trail), 'sections,', round(sum(s['km'] for s, _ in trail)), 'km, and', len(all_) - len(trail), 'bypasses')


main(sys.argv[1])
