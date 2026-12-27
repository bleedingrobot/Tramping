"""Writes src/data/mystery.json: places on tracks that stay off the maps until someone has walked past them.

    python scripts/mystery.py      # under a minute

Nothing is downloaded and nothing is made up: every one is worked out from what the site already holds, so run this again after
changing the tracks or the heights. Needs numpy, pillow, shapely and mapbox-vector-tile (for falls.py). A spot is only ever on a formed
track, on conservation land or a reserve, below HIGHEST, on ground that is not too steep, and away from anything that already has a sign.
Each line is [id, kind, lat, lon, altitude, area, track name, ...facts]. The facts are, for each kind:
  view    [km² of country in sight, the direction with the most of it, [peak, km, direction], ...]
  cold    [first, last]: the days of the year between which the sun does not clear the hills
  deep    [metres the hills rise above it within WALLS, direction]
  gap     [metres of climb from one side, and from the other]
  half    [km to each end]
  meet    []: two waterways join beside the track
  line    [the line's degrees, 1 for a line of latitude or 0 for longitude]
  lonely  [km from the nearest place where a track meets a road]
  middle  []: the track point nearest the middle of all the area's huts
Data: LINZ Topo50 and DOC tracks and heights, the Outdoor Access Commission's land, CC BY 4.0; streams and peaks © OpenStreetMap contributors.
"""
import collections
import concurrent.futures as cf
import json
import math

import numpy as np
import shapely
from PIL import Image

import falls
from falls import ROOT, apart, decode, load

OUT = ROOT / 'src/data/mystery.json'
WORLD = 256 * 4096  # as in src/geo.js
STEP = 50  # metres between the points looked at along a track
HIGHEST = 1900  # metres
STEEP = 40  # degrees
SIGN = 200  # metres: closer to a hut, peak or other sign than this, it would be no surprise
SPACE = 1000  # metres between two spots
KM_EACH = 6  # km of track for each spot
FEWEST, MOST = 6, 60
HOME = ['tararua', 'aorangi', 'ruahine', 'taranaki']  # twice as many
RAYS = 72
WALLS = 1500  # metres
FAR = np.concatenate([np.arange(60, 1500, 60), np.geomspace(1500, 30000, 70)])  # metres along a line of sight
EYE = 2
ORDER = ['middle', 'lonely', 'line', 'cold', 'view', 'gap', 'half', 'deep', 'meet']  # whose turn it is to put one in
WINDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
wind = lambda deg: WINDS[round(deg / 45) % 8]


class Ground:
    """An area's heights, on a grid of zoom 12 pixels."""
    def __init__(self, r):
        im = np.asarray(Image.open(ROOT / f"public/terrain/{r['id']}-height.png").convert('RGB')).astype(np.float32)
        self.h, self.r = im[..., 0] * 256 + im[..., 1], r
        self.mpp = 40075016.686 * math.cos(math.radians(r['lat'])) / WORLD

    def xy(self, at):
        """lat, lon to metres east and south of the map's corner."""
        s = np.sin(np.radians(at[..., 0]))
        return np.stack([(at[..., 1] + 180) / 360 * WORLD - self.r['x0'], (0.5 - np.log((1 + s) / (1 - s)) / (4 * math.pi)) * WORLD - self.r['y0']], -1) * self.mpp

    def at(self, x, y):
        """Heights at places in metres, NaN off the map."""
        rows, cols = self.h.shape
        u, v = x / self.mpp / self.r['w'] * (cols - 1), y / self.mpp / self.r['h'] * (rows - 1)
        off = (u < 0) | (v < 0) | (u > cols - 1.001) | (v > rows - 1.001)
        u, v = np.where(off, 0, u), np.where(off, 0, v)
        c, r = u.astype(int), v.astype(int)
        a, b = u - c, v - r
        h = (self.h[r, c] * (1 - a) + self.h[r, c + 1] * a) * (1 - b) + (self.h[r + 1, c] * (1 - a) + self.h[r + 1, c + 1] * a) * b
        return np.where(off, np.nan, h)

    def look(self, xy):
        """For each place: the angle of the skyline all round, the km² in sight each way, and how far the hills rise within WALLS each way."""
        turn = np.radians(np.arange(RAYS) * 360 / RAYS)
        eye = self.at(xy[:, 0], xy[:, 1]) + EYE
        best, seen, wall = (np.full((len(xy), RAYS), v, np.float32) for v in (-np.inf, 0, 0))
        wide = np.diff(FAR, append=FAR[-1])
        for d, w in zip(FAR, wide):
            h = self.at(xy[:, :1] + np.sin(turn) * d, xy[:, 1:] - np.cos(turn) * d)
            up = h - eye[:, None] - d * d / 14.7e6  # the ground falls away as the Earth curves, a little less for the bending of light
            slope = up / d
            seen += np.where(slope > best, d * w * 2 * math.pi / RAYS / 1e6, 0)
            best = np.fmax(best, slope)
            if d <= WALLS:
                wall = np.fmax(wall, h - eye[:, None])
        return np.degrees(np.arctan(best)), seen, wall

    def sees(self, a, b, high):
        """Whether b, at a height in metres, can be seen from a."""
        d = np.hypot(*(b - a))
        f = np.linspace(0, 1, max(12, int(d / 60)))[1:-1]
        x, y = a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
        eye = float(self.at(a[0], a[1])) + EYE
        line = eye + (high - d * d / 14.7e6 - eye) * f
        return bool(np.nanmax(self.at(x, y) - (f * d) ** 2 / 14.7e6 - line, initial=-1) < 0 or np.nanmax((self.at(x, y) - (f * d) ** 2 / 14.7e6 - line)[f < 0.97], initial=-1) < 0)


def sunless(sky, lat, day):
    """Whether the sun stays behind the hills all of a day, counted from 21 June."""
    tilt, turn, lat = math.radians(23.44 * math.cos(2 * math.pi * day / 365.25)), np.radians(np.arange(-90, 90.1, 1.5)), math.radians(lat)
    up = np.arcsin(np.sin(lat) * math.sin(tilt) + np.cos(lat) * math.cos(tilt) * np.cos(turn))
    way = np.degrees(np.arctan2(-np.sin(turn) * math.cos(tilt), math.sin(tilt) * math.cos(lat) - math.cos(tilt) * math.sin(lat) * np.cos(turn))) % 360
    hill = np.interp(way, np.arange(RAYS + 1) * 360 / RAYS, np.append(sky, sky[0]))
    return bool((np.degrees(up) < hill).all())


def roads():
    """Everywhere in the country that a track meets a road."""
    out = set()
    for f in (ROOT / 'public/range').glob('*.json'):
        d = json.loads(f.read_text())
        for e in d['edges']:
            for node, end in ((e['a'], 0), (e['b'], -1)):
                if str(node) in d['roads']:
                    out.add(decode(e['line'])[end])
    return np.array(sorted(out))


def signs():
    """Every place that already has a sign on the maps."""
    out = [(h['lat'], h['lon']) for h in load('src/data/huts.json')]
    out += [(f[2], f[3]) for f in load('src/data/falls.json')] + [(d[3], d[4]) for d in load('src/data/dips.json')] + [(h['lat'], h['lon']) for h in load('src/data/lost.json')]
    out += [(c['lat'], c['lon']) for c in load('src/data/camps.json')] + [(c['lat'], c['lon']) for c in load('src/data/roadends.json')]
    return np.array(out)


def closest(points, others, wide):
    """Metres from each point to the nearest of the others."""
    k = np.array([111320, 111320 * wide])
    return np.concatenate([np.sqrt((((p[:, None] - others[None]) * k) ** 2).sum(-1).min(1)) for p in np.array_split(points, max(1, len(points) * len(others) // 4_000_000))]) if len(others) else np.full(len(points), np.inf)


def halves(edges, wide):
    """The middle of each named track that is one unbroken line: [(lat, lon), name, km to each end, its ends]."""
    named = collections.defaultdict(list)
    for e in edges:
        if e['name'] and e['kind'] != 'closed':
            named[e['name']].append(e)
    for name, some in named.items():
        joins = collections.defaultdict(list)
        for e in some:
            joins[e['a']].append(e)
            joins[e['b']].append(e)
        ends = [n for n, es in joins.items() if len(es) == 1]
        if len(ends) != 2 or max(map(len, joins.values())) > 2 or any(e['kind'] != 'track' for e in some):
            continue
        at, used, line = min(ends), set(), []
        while e := next((e for e in joins[at] if id(e) not in used), None):
            used.add(id(e))
            p = decode(e['line'])
            line += p if e['a'] == at else p[::-1]
            at = e['b'] if e['a'] == at else e['a']
        if len(used) < len(some):
            continue
        p = np.array(line)
        run = np.insert(np.cumsum(np.hypot(*((p[1:] - p[:-1]) * (111320, 111320 * wide)).T)), 0, 0)
        if run[-1] >= 4000:
            yield tuple(np.interp(run[-1] / 2, run, p[:, i]) for i in (0, 1)), name, run[-1] / 2000, (line[0], line[-1])


def meetings(streams, wide):
    """Where the end of one waterway lies on the middle of another."""
    lines = []
    for s in streams:
        p = np.cumsum(np.array(s[1:], float).reshape(-1, 2), 0) / 1e5
        if len(p) > 1:
            lines.append(shapely.LineString(p[:, ::-1] * (wide * 111320, 111320)))
    tree, out = shapely.STRtree(lines), []
    for i, line in enumerate(lines):
        for end in (shapely.Point(line.coords[0]), shapely.Point(line.coords[-1])):
            for j in tree.query(end, predicate='dwithin', distance=25):
                if j != i and 150 < lines[j].project(end) < lines[j].length - 150 and line.length > 500:
                    out.append((end.y / 111320, end.x / 111320 / wide))
                    break
    return np.array(out).reshape(-1, 2)


def area(r):
    """The spots of one area."""
    d, g, wide = json.loads((ROOT / f"public/range/{r['id']}.json").read_text()), Ground(r), math.cos(math.radians(r['lat']))
    huts = load('src/data/huts.json')
    hut_at, hut_in = np.array([(h['lat'], h['lon']) for h in huts]), np.array([h['region'] for h in huts])
    k = np.array([111320, 111320 * wide])

    # Points every STEP along the formed tracks, with the way the track runs there.
    at, way, of, along = [], [], [], []
    tracks = [e for e in d['edges'] if e['kind'] == 'track']
    for i, e in enumerate(tracks):
        p = np.array(decode(e['line']))
        run = np.insert(np.cumsum(np.hypot(*((p[1:] - p[:-1]) * k).T)), 0, 0)
        if run[-1] < STEP:
            continue
        m = np.arange(STEP / 2, run[-1], STEP)
        at.append(np.stack([np.interp(m, run, p[:, c]) for c in (0, 1)], 1))
        way.append(np.stack([np.interp(m + 25, run, p[:, c]) - np.interp(m - 25, run, p[:, c]) for c in (0, 1)], 1) * k)
        of.append(np.full(len(m), i))
        along.append(np.arange(len(m)))
    at, way, of, along = map(np.concatenate, (at, way, of, along))
    xy = g.xy(at)
    high = g.at(xy[:, 0], xy[:, 1])

    # Which of them can hold a spot.
    ground = json.loads((ROOT / f"public/land/{r['id']}.json").read_text())['land']
    open_to_all = [shapely.make_valid(shapely.Polygon([q[::-1] for q in decode(p[0])], [[q[::-1] for q in decode(h)] for h in p[1:] if len(decode(h)) > 3])) for kind, _, _, _, polys in ground if kind in 'cr' for p in polys if len(decode(p[0])) > 3]
    public = np.zeros(len(at), bool)
    public[shapely.STRtree(shapely.points(at[:, ::-1])).query(open_to_all, predicate='contains')[1]] = True
    slope = np.degrees(np.arctan(np.hypot(*(((g.at(xy[:, 0] + dx, xy[:, 1] + dy) - g.at(xy[:, 0] - dx, xy[:, 1] - dy)) / 120) for dx, dy in ((60, 0), (0, 60))))))
    inside = (xy > 1500).all(1) & (xy < np.array([r['w'], r['h']]) * g.mpp - 1500).all(1)
    ok = public & inside & (high < HIGHEST) & (slope < STEEP)
    i = np.flatnonzero(ok)
    mine = np.array([hut_in[np.argmin((((hut_at - p) * k) ** 2).sum(1))] == r['id'] for p in at[i]], bool) if len(i) else np.zeros(0, bool)
    ok[i[~mine]] = False  # where two maps overlap, the one with the nearest hut has it
    peaks = [p for p in d['peaks'] if p[3]]
    signed = np.vstack([signs(), np.array([(p[1], p[2]) for p in d['peaks']]).reshape(-1, 2)])
    signed = signed[(np.abs(signed - at.mean(0)) < 2).all(1)]
    ok[np.flatnonzero(ok)[closest(at[ok], signed, wide) < SIGN]] = False
    if not ok.any():
        return r['id'], 0, []

    found = collections.defaultdict(list)  # kind -> (how good, point, facts), the best first
    good = np.flatnonzero(ok)
    where = {j: n for n, j in enumerate(good)}
    def near(place, reach):
        """The point that can hold a spot nearest a place, or None."""
        m = np.hypot(*((at[good] - place) * k).T)
        return good[m.argmin()] if m.min() <= reach else None

    some = good[along[good] % 3 == 0]
    for part in np.array_split(some, max(1, len(some) // 1500)):
        sky, seen, wall = g.look(xy[part])
        for n, j in enumerate(part):
            total = seen[n].sum()
            found['view'].append((total, j, [int(round(total, -1)), wind(np.argmax(np.convolve(np.tile(seen[n], 3), np.ones(9), 'same')[RAYS:2 * RAYS]) * 360 / RAYS)]))
            if wall[n].max() >= 300:
                found['deep'].append((wall[n].max(), j, [int(round(float(wall[n].max()), -1)), wind(wall[n].argmax() * 360 / RAYS)]))
            if sunless(sky[n], at[j][0], 0):
                days = next(x for x in range(1, 184) if x == 183 or not sunless(sky[n], at[j][0], x)) - 1
                if days >= 15:
                    found['cold'].append((days, j, [172 - days, 172 + days]))

    for t in np.unique(of[good]):
        s = np.flatnonzero(of == t)
        h = np.convolve(np.pad(high[s], 2, 'edge'), np.ones(5) / 5, 'valid')
        for n in range(8, len(s) - 8):
            if not ok[s[n]] or h[n] < h[max(0, n - 8):n + 9].max():
                continue
            left, right = h[n] - h[max(0, n - 50):n].min(), h[n] - h[n:n + 51].min()
            across = way[s[n]][::1] / (np.hypot(*way[s[n]]) or 1)  # north, east
            x, y = xy[s[n]]
            sides = [np.nanmax([g.at(x + q * m * across[0], y + q * m * across[1]) for m in (150, 250, 350)]) - high[s[n]] for q in (1, -1)]
            if min(left, right) >= 60 and min(sides) >= 30:
                found['gap'].append((min(left, right), s[n], [int(round(v, -1)) for v in (left, right)]))

    size = np.array([r['w'], r['h']]) * g.mpp
    for place, name, km, ends in halves(d['edges'], wide):
        e = g.xy(np.array(ends))
        if (e > 700).all() and (e < size - 700).all() and (j := near(place, 40)) is not None:
            found['half'].append((km, j, [round(km, 1), name]))
    for place in meetings(d['streams'], wide):
        if (j := near(place, 45)) is not None:
            found['meet'].append((-np.hypot(*((at[j] - place) * k)), j, []))
    for axis in (0, 1):
        for j in good:
            a, b = at[j][axis] - way[j][axis] / k[axis] / 2, at[j][axis] + way[j][axis] / k[axis] / 2
            line = round((a + b)) / 1 if abs(a + b - 2 * round((a + b) / 2)) < 0.01 else round(a + b) / 2
            if (a - line) * (b - line) <= 0 and a != b:
                found['line'].append((line == int(line), j, [abs(line), 1 - axis]))
    far = closest(at[good], ROADS[(np.abs(ROADS - at.mean(0)) < 3).all(1)], wide)
    found['lonely'] = [(far.max(), good[far.argmax()], [round(float(far.max()) / 1000, 1)])] if far.max() > 3000 else []
    if (hut_in == r['id']).sum() >= 5 and (j := near(hut_at[hut_in == r['id']].mean(0), 6000)) is not None:
        found['middle'] = [(1, j, [])]

    # Each kind has its turn, best first, until there are enough.
    km = ok.sum() * STEP / 1000
    want, picked, count = int(min(MOST, max(FEWEST, km / KM_EACH * (2 if r['id'] in HOME else 1)))), [], collections.Counter()
    queues = {kind: sorted(found[kind], key=lambda x: (-x[0], x[1])) for kind in ORDER}
    while len(picked) < want and any(queues.values()):
        for kind in ORDER:
            while queues[kind] and len(picked) < want:
                _, j, facts = queues[kind].pop(0)
                if all(apart(at[j], at[o]) > SPACE for _, o, _ in picked) and not (kind == 'line' and any(q == 'line' and f == facts for q, _, f in picked)):
                    picked.append((kind, j, facts))
                    break
    out = []
    for kind, j, facts in picked:
        name = tracks[of[j]]['name']
        if kind == 'half':
            facts, name = facts[:1], facts[1]
        if kind == 'view':
            seen = []
            for p in sorted(peaks, key=lambda p: -p[3]):
                q = g.xy(np.array(p[1:3]))
                m = np.hypot(*(q - xy[j]))
                if 3000 < m < 40000 and len(seen) < 3 and all(math.dist(q, o[3]) > 2500 for o in seen) and g.sees(xy[j], q, p[3]):
                    seen.append([p[0], round(m / 1000), wind(math.degrees(math.atan2(q[0] - xy[j][0], xy[j][1] - q[1])) % 360), q])
            facts = facts + [s[:3] for s in seen]
        out.append([kind, *(round(float(v), 5) for v in at[j]), int(round(float(high[j]))), r['id'], name, *facts])
    return r['id'], km, out


ROADS = roads()


def main():
    areas = load('src/data/regions.json')
    was, taken, out = load('src/data/mystery.json') if OUT.exists() else [], set(), []
    old = [[w[0], '', w[2], w[3]] for w in was]
    with cf.ProcessPoolExecutor(4) as pool:
        for name, km, spots in pool.map(area, sorted(areas, key=lambda r: r['id'])):
            print(f'{name:16}{km:7.0f} km {len(spots):4}', dict(collections.Counter(s[0] for s in spots)), flush=True)
            for s in sorted(spots, key=lambda s: s[1:3]):
                out.append([falls.id_for((s[1], s[2]), '', old, taken), *s])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(s, ensure_ascii=False, separators=(',', ':')) for s in out) + '\n]\n')
    print(len(out), 'spots,', OUT.stat().st_size // 1024, 'kB', dict(collections.Counter(s[1] for s in out)))
    print('gone since last time:', [w[:4] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
