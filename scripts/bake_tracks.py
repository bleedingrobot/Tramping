"""Builds the walking track network for each region from LINZ Topo50 track lines,
and adds the tracks that only the Department of Conservation's own data has (scripts/doc.py), the routes that only
OpenStreetMap has, those from NZ Route Guides (scripts/guides.json, used with its owner's permission), old tracks
traced from LINZ's 1999 maps (scripts/old.json), and those only
the site's owner has walked and recorded (scripts/walked.json: lines alone, with no dates, times or trailheads, as this repository is public).

  pip install numpy pillow mapbox-vector-tile pyarrow
  LINZ_KEY=... python scripts/bake_tracks.py          # or name regions to bake just those

Fills in public/range/<region>.json with {"places": {hut or road end id: node}, "edges": [{a, b, kind,
name, km, up, down, top, line}], "roads": {node: road name}}. Places are every hut and road end on the region's map, its neighbours' too. A line is an encoded polyline (5 decimals) from node a to node b
and top is its highest point as [lat, lon, metres]. Run climbs.py afterwards: it puts truer climbs in, and the shape of the ground.
A road end in roadends.json can have "join", the place on the track it leads to when that is some way off.
"roads" lists the nodes where a track meets a road that goes somewhere, which is where a tramp can start.
Kinds: track (a formed foot track), route (Topo50 draws it as a route: rougher, and often unmarked),
vehicle, closed, osm (only in OpenStreetMap), guide (only in guides.json), old (only in old.json) and walked (only in
walked.json), which are all unofficial. The key is the free one https://basemaps.linz.govt.nz gives each visitor.
Track lines: LINZ, CC BY 4.0, the Department of Conservation, CC BY, and OpenStreetMap contributors, ODbL 1.0. The files as a whole are under the ODbL.
"""
import collections
import concurrent.futures as cf
import heapq
import json
import math
import pathlib
import sys

import mapbox_vector_tile
import numpy as np
from PIL import Image

import doc
import linz
import osm
import roads as roadnet

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / 'public/range'
EXTENT = 4096
UNOFFICIAL = ('osm', 'guide', 'old', 'walked')
TRAIL = 1000  # metres of LINZ or DOC foot track that make a group of lines worth keeping when it is far from any hut
LINK = 6000  # metres of vehicle track that can join two groups of walking tracks
PLACE = 350  # metres from a hut to the track that serves it
STEP = 10  # climbs smaller than this are noise in the height grid


def aim(region):
    """Sets the tile zoom and the size of its units for a region. Call it before anything else here."""
    global Z, UNIT, SNAP
    Z = region.get('tiles', 14)
    UNIT = 40075016.686 / 2 ** Z / EXTENT * math.cos(math.radians(region['lat'] if 'tiles' in region else 40.3))  # metres in one tile unit, near enough
    SNAP = 12 / UNIT  # loose ends this close to another line join it


def fill(region, **parts):
    """Puts these parts into the region's file, and leaves the rest of it alone."""
    OUT.mkdir(exist_ok=True)
    path = OUT / f"{region['id']}.json"
    data = json.loads(path.read_text()) if path.exists() else {}
    data.update(parts)
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n')
    return path.stat().st_size


def load(name):
    return json.loads((ROOT / 'src/data' / name).read_text())


def kind_of(p):
    sub = p.get('subclass') or ''
    if 'closed' in sub or p.get('status') in ('closed', 'disused', 'historic', 'derelict'):
        return 'closed'
    if 'unmaintained' in sub or p.get('status') == 'unmaintained':
        return 'route'
    if sub.startswith('foot'):
        return 'route' if 'route' in sub or 'route' in (p.get('track_type') or '') else 'track'
    return 'vehicle'


def clip(pts):
    """Keeps the parts of a line inside the tile, cut exactly at its edge."""
    out, cur = [], []
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        t0, t1 = 0.0, 1.0
        dx, dy = x1 - x0, y1 - y0
        for p, q in ((-dx, x0), (dx, EXTENT - x0), (-dy, y0), (dy, EXTENT - y0)):
            if p == 0:
                if q < 0:
                    t0, t1 = 1, 0
            elif p < 0:
                t0 = max(t0, q / p)
            else:
                t1 = min(t1, q / p)
        if t0 >= t1:
            if len(cur) > 1:
                out.append(cur)
            cur = []
            continue
        a, b = (x0 + dx * t0, y0 + dy * t0), (x0 + dx * t1, y0 + dy * t1)
        if t0 > 0 or not cur:
            if len(cur) > 1:
                out.append(cur)
            cur = [a]
        cur.append(b)
        if t1 < 1:
            out.append(cur)
            cur = []
    if len(cur) > 1:
        out.append(cur)
    return out


def read_lines(region):
    """Tracks as (kind, name, points), and public roads as (surface or highway number, name, points)."""
    k = 2 ** (Z - 12) / 256
    x0, x1 = int(region['x0'] * k), int((region['x0'] + region['w'] - 1) * k)
    y0, y1 = int(region['y0'] * k), int((region['y0'] + region['h'] - 1) * k)
    keys = [(x, y) for x in range(x0, x1 + 1) for y in range(y0, y1 + 1)]
    with cf.ThreadPoolExecutor(12) as pool:
        raw = list(pool.map(lambda t: linz.fetch('topographic-v2', f'{Z}/{t[0]}/{t[1]}', 'pbf'), keys))
    lines, roads = [], []
    for (x, y), data in zip(keys, raw):
        layer = mapbox_vector_tile.decode(data, default_options={'y_coord_down': True}).get('streets') if data else None
        for f in layer['features'] if layer else []:
            p, g = f['properties'], f['geometry']
            if p.get('kind') == 'track':
                into, kind = lines, kind_of(p)
            elif p.get('kind') in ('secondary', 'primary', 'motorway') and p.get('status') != 'closed':
                into, kind = roads, f"SH {p['ref']}" if p.get('ref') else p.get('surface') or ''
            else:
                continue
            name = p.get('name', '')
            for part in [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']:
                into += [(kind, name, [(px + x * EXTENT, py + y * EXTENT) for px, py in piece]) for piece in clip(part)]
    return lines, roads


def walked_on(lines, official):
    """Marks the stretches of vehicle track that DOC or an old map gives for walking as 'drive', so that they are kept and carry its name."""
    finder, out = Finder(official), []
    for kind, name, pts in lines:
        if kind != 'vehicle':
            out.append((kind, name, pts))
            continue
        fine = [pts[0]]  # short pieces, each judged by its middle
        for a, b in zip(pts, pts[1:]):
            n = max(1, math.ceil(math.dist(a, b) * UNIT / 60))
            fine += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
        run, was = [fine[0]], None
        for a, b in zip(fine, fine[1:]):
            hit = finder.near(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), 40 / UNIT)
            now = official[hit[2]][1] if hit else None
            if len(run) > 1 and now != was:
                out.append(('vehicle' if was is None else 'drive', name or was or '', run))
                run = [a]
            run.append(b)
            was = now
        out.append(('vehicle' if was is None else 'drive', name or was or '', run))
    return out


def nearest(p, a, b):
    dx, dy = b[0] - a[0], b[1] - a[1]
    size = dx * dx + dy * dy
    t = max(0, min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / size)) if size else 0
    q = (a[0] + t * dx, a[1] + t * dy)
    return math.hypot(p[0] - q[0], p[1] - q[1]), q


class Finder:
    """Line segments in grid squares, to find the closest one to a point quickly."""

    def __init__(self, lines, cell=400):
        self.lines, self.cell, self.grid = lines, cell, collections.defaultdict(list)
        for i, (_, _, pts) in enumerate(lines):
            for j, (a, b) in enumerate(zip(pts, pts[1:])):
                for cx in range(int(min(a[0], b[0]) // cell), int(max(a[0], b[0]) // cell) + 1):
                    for cy in range(int(min(a[1], b[1]) // cell), int(max(a[1], b[1]) // cell) + 1):
                        self.grid[cx, cy].append((i, j))

    def near(self, p, reach, skip=None):
        best, r = None, int(reach // self.cell) + 1
        cx, cy = int(p[0] // self.cell), int(p[1] // self.cell)
        for gx in range(cx - r, cx + r + 1):
            for gy in range(cy - r, cy + r + 1):
                for i, j in self.grid.get((gx, gy), ()):
                    if i == skip:
                        continue
                    d, q = nearest(p, self.lines[i][2][j], self.lines[i][2][j + 1])
                    if d <= reach and (best is None or d < best[0]):
                        best = (d, q, i, j)
        return best


def network(lines, roads, spots, homes, corners):
    """Joins loose ends, cuts lines where others meet them, and names the node nearest each place. homes are the ids of the huts,
    and corners the places beside a listed road end where a track is known to start."""
    finder = Finder(lines)
    cuts = collections.defaultdict(list)  # line -> [(segment, distance along it, point)]
    ends = {}

    def cut(i, j, q):
        a = lines[i][2][j]
        cuts[i].append((j, math.hypot(q[0] - a[0], q[1] - a[1]), q))

    for i, (_, _, pts) in enumerate(lines):
        for e in (0, -1):
            hit = finder.near(pts[e], SNAP, skip=i)
            if hit:
                ends[i, e] = hit[1]
                cut(hit[2], hit[3], hit[1])
    at = {}
    for name, p in spots.items():
        hit = finder.near(p, PLACE / UNIT)
        if hit:
            at[name] = hit[1]
            cut(hit[2], hit[3], hit[1])

    nodes, grid = [], collections.defaultdict(list)

    def node(p):
        cx, cy = int(p[0] // SNAP), int(p[1] // SNAP)
        for gx in (cx - 1, cx, cx + 1):
            for gy in (cy - 1, cy, cy + 1):
                for n in grid[gx, gy]:
                    if math.hypot(nodes[n][0] - p[0], nodes[n][1] - p[1]) <= SNAP * 0.6:
                        return n
        nodes.append(p)
        grid[cx, cy].append(len(nodes) - 1)
        return len(nodes) - 1

    edges = []
    for i, (kind, name, pts) in enumerate(lines):
        pts = list(pts)
        for e in (0, -1):
            if (i, e) in ends:
                pts[e] = ends[i, e]
        parts, cur, todo = [], [pts[0]], sorted(cuts[i])
        for j, b in enumerate(pts[1:]):
            while todo and todo[0][0] == j:
                q = todo.pop(0)[2]
                cur.append(q)
                parts.append(cur)
                cur = [q]
            cur.append(b)
        parts.append(cur)
        for p in parts:
            length = sum(math.dist(a, b) for a, b in zip(p, p[1:]))
            a, b = node(p[0]), node(p[-1])
            if length > 0 and (a != b or length > SNAP * 4):
                edges.append([a, b, kind, name, p])

    tarmac, starts = Finder(roads), {}
    for a, b, _, _, _ in edges:
        for n in (a, b):
            hit = n not in starts and tarmac.near(nodes[n], SNAP)
            if hit:
                starts[n] = roads[hit[2]][1]
            elif n not in starts and any(math.dist(nodes[n], c) * UNIT < 60 for c in corners):
                starts[n] = ''

    # Most vehicle tracks are farm and forestry roads. Keep the ones DOC lists for walking ('drive'), and the ones that lead from a foot track or hut out to a road.
    foot = {n for e in edges if e[2] not in ('vehicle', 'closed', 'spare') for n in e[:2]} | {node(p) for p in at.values()}
    drive = collections.defaultdict(list)
    for i, e in enumerate(edges):
        if e[2] in ('vehicle', 'drive', 'spare'):
            size = sum(math.dist(a, b) for a, b in zip(e[4], e[4][1:]))
            drive[e[0]].append((e[1], i, size))
            drive[e[1]].append((e[0], i, size))
    keep = set()
    for n in foot:
        best, queue = {n: (0, None, None)}, [(0, n)]
        while queue:
            d, k = heapq.heappop(queue)
            if d > best[k][0]:
                continue
            if k in starts:
                while best[k][1] is not None:
                    keep.add(best[k][2])
                    k = best[k][1]
                break
            for m, i, size in drive[k]:
                if edges[i][2] != 'spare' and d + size < min(best.get(m, (math.inf,))[0], 15000 / UNIT):
                    best[m] = (d + size, k, i)
                    heapq.heappush(queue, (d + size, m))
    # Keep the ones that join two groups of tracks too, as a trip can go from one to the other. The short bits of OpenStreetMap path left over ('spare') are only wanted for this.
    side = list(range(len(nodes)))

    def part(n):
        while side[n] != n:
            side[n] = n = side[side[n]]
        return n
    for i, e in enumerate(edges):
        if e[2] not in ('vehicle', 'closed', 'spare') or i in keep:
            side[part(e[0])] = part(e[1])
    walks = {n for i, e in enumerate(edges) if e[2] not in ('vehicle', 'closed', 'spare') or i in keep for n in e[:2]} | {node(p) for p in at.values()}
    for n in sorted(walks):
        best, queue = {n: (0, None, None)}, [(0, n)]
        while queue:
            d, k = heapq.heappop(queue)
            if d > best[k][0]:
                continue
            if k in walks and part(k) != part(n):
                side[part(k)] = part(n)
                while best[k][1] is not None:
                    keep.add(best[k][2])
                    k = best[k][1]
                break
            for m, i, size in drive[k]:
                if d + size < min(best.get(m, (math.inf,))[0], LINK / UNIT):
                    best[m] = (d + size, k, i)
                    heapq.heappush(queue, (d + size, m))
    edges = [[a, b, 'osm' if kind == 'spare' else kind, name, pts] for i, (a, b, kind, name, pts) in enumerate(edges) if kind not in ('vehicle', 'spare') or i in keep]
    # Scraps of path a long way from any hut are left out.
    group = {}
    for n in range(len(nodes)):
        group[n] = n

    def root(n):
        while group[n] != n:
            group[n] = n = group[group[n]]
        return n
    for a, b, _, _, _ in edges:
        group[root(a)] = root(b)
    huts = [spots[k] for k in homes]
    size = collections.Counter()
    for a, _, kind, _, pts in edges:
        if kind in ('track', 'route', 'drive'):
            size[root(a)] += sum(math.dist(p, q) for p, q in zip(pts, pts[1:])) * UNIT
    useful = {root(node(at[k])) for k in homes if k in at} | {root(e[0]) for e in edges if e[2] not in UNOFFICIAL and min((math.dist(e[4][0], h) for h in huts), default=math.inf) * UNIT < 6000} | {n for n, m in size.items() if m >= TRAIL}
    edges = [e for e in edges if root(e[0]) in useful]
    left = {n for e in edges if e[2] != 'closed' for n in e[:2]}
    starts = {n: r for n, r in starts.items() if n in left}

    # Run together the pieces either side of a node that nothing else uses.
    named = {node(p) for p in at.values()} | set(starts)
    use = collections.defaultdict(set)
    for i, e in enumerate(edges):
        use[e[0]].add(i)
        use[e[1]].add(i)
    for n in range(len(nodes)):
        if n in named or len(use[n]) != 2:
            continue
        i, j = use[n]
        a, b = edges[i], edges[j]
        if a[0] == a[1] or b[0] == b[1] or a[2] != b[2] or (a[3] and b[3] and a[3] != b[3]):
            continue
        if a[1] != n:
            a[0], a[1], a[4] = a[1], a[0], a[4][::-1]
        pts, far = (b[4], b[1]) if b[0] == n else (b[4][::-1], b[0])
        a[4], a[1], a[3] = a[4] + pts[1:], far, a[3] or b[3]
        edges[j] = None
        use[far].discard(j)
        use[far].add(i)
    return [e for e in edges if e], {k: node(p) for k, p in at.items()}, starts


def simplify(pts, tol):
    keep, stack = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop()
        far, at = 0, None
        for i in range(a + 1, b):
            d = nearest(pts[i], pts[a], pts[b])[0]
            if d > far:
                far, at = d, i
        if far > tol:
            keep.add(at)
            stack += [(a, at), (at, b)]
    return [pts[i] for i in sorted(keep)]


def heights(region):
    rgb = np.asarray(Image.open(ROOT / f"public/terrain/{region['id']}-height.png").convert('RGB')).astype(float)
    grid = rgb[..., 0] * 256 + rgb[..., 1]

    def at(p):
        u = (p[0] / EXTENT * 2 ** (12 - Z) * 256 - region['x0']) / region['w'] * (grid.shape[1] - 1)
        v = (p[1] / EXTENT * 2 ** (12 - Z) * 256 - region['y0']) / region['h'] * (grid.shape[0] - 1)
        u, v = min(max(u, 0), grid.shape[1] - 1.001), min(max(v, 0), grid.shape[0] - 1.001)
        c, r, fu, fv = int(u), int(v), u % 1, v % 1
        return (grid[r, c] * (1 - fu) + grid[r, c + 1] * fu) * (1 - fv) + (grid[r + 1, c] * (1 - fu) + grid[r + 1, c + 1] * fu) * fv
    return at


def climb(pts, height):
    up = down = 0
    last = height(pts[0])
    for a, b in zip(pts, pts[1:]):
        n = max(1, round(math.dist(a, b) * UNIT / 40))
        for k in range(1, n + 1):
            h = height((a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n))
            if h - last >= STEP:
                up, last = up + h - last, h
            elif last - h >= STEP:
                down, last = down + last - h, h
    return round(up), round(down)


def latlon(p):
    n = 2 ** Z * EXTENT
    return math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * p[1] / n)))), p[0] / n * 360 - 180


def unit(lat, lon):
    n = 2 ** Z * EXTENT
    return (lon + 180) / 360 * n, (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n


def box(region):
    """A range as (west, south, east, north)."""
    k = 2 ** (Z - 12) / 256 * EXTENT
    north, west = latlon((region['x0'] * k, region['y0'] * k))
    south, east = latlon(((region['x0'] + region['w']) * k, (region['y0'] + region['h']) * k))
    return west, south, east, north


def encode(points):
    out, was = [], (0, 0)
    for p in points:
        now = tuple(round(v * 1e5) for v in p)
        for d in (now[0] - was[0], now[1] - was[1]):
            d = ~(d << 1) if d < 0 else d << 1
            while d >= 0x20:
                out.append(chr((0x20 | (d & 0x1f)) + 63))
                d >>= 5
            out.append(chr(d + 63))
        was = now
    return ''.join(out)


def main():
    huts = load('huts.json')
    places, hut_ids = huts + load('roadends.json'), {h['id'] for h in huts}
    regions = load('regions.json')
    own = {kind: json.loads((ROOT / 'scripts' / file).read_text()) for kind, file in (('guide', 'guides.json'), ('old', 'old.json'), ('walked', 'walked.json'))}
    boxes = {}
    for r in regions:
        aim(r)
        boxes[r['id']] = box(r)
    extra, official = osm.fetch(boxes), doc.fetch(boxes)
    for region in regions:
        if sys.argv[1:] and region['id'] not in sys.argv[1:]:
            continue
        aim(region)
        west, south, east, north = boxes[region['id']]
        (lines, roads), height = read_lines(region), heights(region)
        roads = roadnet.linked(roads, region)
        here_huts = [unit(h['lat'], h['lon']) for h in huts if west - 0.1 < h['lon'] < east + 0.1 and south - 0.1 < h['lat'] < north + 0.1]
        listed = [{**p, 'points': [unit(lat, lon) for lon, lat in p['points']]} for p in official[region['id']]]
        old = [('', w['name'], [unit(*p) for p in w['points']]) for w in own['old'] if w['region'] == region['id']]
        lines = walked_on(lines, [('', p['name'], p['points']) for p in listed if p['kind'] != 'closed'] + old)
        for kind in ('track', 'route', 'closed'):
            paths = [p for p in listed if p['kind'] == kind]
            lines += osm.extra(paths, Finder(lines), Finder(roads), 1 / UNIT, kind)
        paths = [{**p, 'points': [unit(lat, lon) for lon, lat in p['points']]} for p in extra[region['id']]]
        lines += osm.extra(paths, Finder(lines), Finder(roads), 1 / UNIT, huts=here_huts, spare=True)
        for kind, drawn in own.items():
            paths = [{**w, 'points': [unit(*p) for p in w['points']]} for w in drawn if w['region'] == region['id']]
            lines += osm.extra(paths, Finder(lines), Finder([] if kind == 'old' else roads), 1 / UNIT, kind)  # an old track can be a road by now
        here = [p for p in places if p['region'] == region['id'] or (west < p['lon'] < east and south < p['lat'] < north)]
        spots = {p['id']: unit(*p.get('join', (p['lat'], p['lon']))) for p in here}
        edges, at, starts = network(lines, roads, spots, [k for k in spots if k in hut_ids], [unit(*q) for p in here for q in p.get('also', [])])
        out = []
        for a, b, kind, name, pts in edges:
            km = sum(math.dist(p, q) for p, q in zip(pts, pts[1:])) * UNIT / 1000
            up, down = climb(pts, height)
            peak = max(pts, key=height)
            out.append({'a': a, 'b': b, 'kind': 'vehicle' if kind == 'drive' else kind, 'name': name, 'km': round(km, 2), 'up': up, 'down': down, 'top': [round(v, 4) for v in latlon(peak)] + [round(height(peak))], 'line': encode([latlon(p) for p in simplify(pts, 4 / UNIT)])})
        size = fill(region, places=at, edges=out, roads=starts)
        kinds = collections.Counter()
        for e in out:
            kinds[e['kind']] += e['km']
        print(region['id'], len(lines), 'pieces,', len(out), 'edges,', {k: round(v) for k, v in kinds.items()}, 'km,', f"{len(at)}/{len(spots)} places on a track, {len(starts)} road ends, {size // 1024} KB",
              'without:', [k for k in spots if k not in at and k.startswith(region['id'])], flush=True)


if __name__ == '__main__':
    import bake_tracks  # so that roads.py shares this module's zoom and units
    bake_tracks.main()
