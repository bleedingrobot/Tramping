"""Finds walking routes that OpenStreetMap has and LINZ does not.

The paths come from Overture Maps' monthly copy of OpenStreetMap on Amazon S3, which needs no key.
What was read is kept in .cache/osm.json; delete it to fetch a newer release.
Data: OpenStreetMap contributors, ODbL 1.0.
"""
import collections
import concurrent.futures as cf
import json
import math
import pathlib
import re
import struct
import urllib.request

CACHE = pathlib.Path(__file__).resolve().parent.parent / '.cache/osm.json'
BUCKET = 'overturemaps-us-west-2'
SAME = 60  # metres: closer than this, it is the LINZ track drawn slightly differently
ASIDE = 120  # a stretch must get at least this far from any LINZ track
SHORTEST = 300
FAR = 6000  # beyond this from any hut, only the ones that look like real tracks are wanted, not a town's footpaths
LONG = {True: 1500, False: 3000}  # metres a stretch far from any hut must have, with a name and without


def fetch(boxes):
    """{range id: [{name, points: [[lon, lat], ...]}]} for the foot paths in each (west, south, east, north) box."""
    if CACHE.exists():
        return json.loads(CACHE.read_text())
    import pyarrow.fs as fs
    import pyarrow.parquet as pq
    listing = urllib.request.urlopen(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
    release = max(re.findall(r'release/(\d{4}-[\d.-]+)/', listing))
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')
    folder = fs.FileSelector(f'{BUCKET}/release/{release}/theme=transportation/type=segment')

    def meets(b, x0, y0, x1, y1):
        return x0 <= b[2] and x1 >= b[0] and y0 <= b[3] and y1 >= b[1]

    def private(rules):
        for r in rules or []:
            w = r['when'] or {}
            if r['access_type'] == 'denied' and not w.get('during') and (not w.get('mode') or 'foot' in w['mode']):
                return True
            if 'as_private' in (w.get('recognized') or []):
                return True
        return False

    def scan(path):
        f = pq.ParquetFile(s3.open_input_file(path))
        at = {f.metadata.schema.column(i).path: i for i in range(f.metadata.num_columns)}

        def bounds(g):
            s = {k: f.metadata.row_group(g).column(at[f'bbox.{k}']).statistics for k in ('xmin', 'ymin', 'xmax', 'ymax')}
            return s['xmin'].min, s['ymin'].min, s['xmax'].max, s['ymax'].max
        groups = [g for g in range(f.metadata.num_row_groups) if any(meets(b, *bounds(g)) for b in boxes.values())]
        out = []
        for r in f.read_row_groups(groups, columns=['geometry', 'bbox', 'class', 'names', 'access_restrictions']).to_pylist() if groups else []:
            b = r['bbox']
            homes = [k for k, box in boxes.items() if meets(box, b['xmin'], b['ymin'], b['xmax'], b['ymax'])]
            if not homes or r['class'] not in ('path', 'footway', 'steps') or private(r['access_restrictions']):
                continue
            g = r['geometry']
            order = '<' if g[0] else '>'
            n = struct.unpack_from(order + 'I', g, 5)[0]
            flat = struct.unpack_from(f'{order}{2 * n}d', g, 9)
            line = {'name': (r['names'] or {}).get('primary') or '', 'class': r['class'], 'points': list(zip(flat[::2], flat[1::2]))}
            out += [(k, line) for k in homes]
        return out
    found = {k: [] for k in boxes}
    with cf.ThreadPoolExecutor(16) as pool:
        for part in pool.map(scan, [x.path for x in s3.get_file_info(folder)]):
            for k, line in part:
                found[k].append(line)
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(found))
    print('OpenStreetMap paths from Overture', release)
    return json.loads(CACHE.read_text())


def extra(paths, tracks, roads, metre, kind='osm', huts=None, spare=False):
    """The stretches that no line in tracks follows, as (kind, name, points). tracks and roads are Finders; metre is one metre in their units.
    With huts, their points, stretches a long way from all of them are left out unless they are long.
    With spare, stretches that are not worth showing for themselves but run from one track to another come back too, as kind 'spare'."""
    runs = []
    for path in paths:
        pts = [path['points'][0]]
        for a, b in zip(path['points'], path['points'][1:]):
            n = max(1, math.ceil(math.dist(a, b) / (20 * metre)))
            pts += [(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n) for k in range(1, n + 1)]
        beside = [tracks.near(p, SAME * metre) for p in pts]
        new = [not t and not roads.near(p, 12 * metre) for p, t in zip(pts, beside)]
        i = 0
        while i < len(pts):
            if not new[i]:
                i += 1
                continue
            j = i
            while j + 1 < len(pts) and new[j + 1]:
                j += 1
            run = pts[i:j + 1]
            # Carry on to whatever it met, so that the two join up.
            if i:
                run.insert(0, beside[i - 1][1] if beside[i - 1] else pts[i - 1])
            if j + 1 < len(pts):
                run.append(beside[j + 1][1] if beside[j + 1] else pts[j + 1])
            if len(run) > 1:
                runs.append((path['name'], run, path.get('class', 'path')))
            i = j + 1
    # Judge stretches that follow on from each other together, as one path is often in several pieces.
    group = {}

    def root(k):
        group.setdefault(k, k)
        while group[k] != k:
            k = group[k]
        return k

    def key(p):
        return round(p[0]), round(p[1])
    for _, run, _ in runs:
        group[root(key(run[0]))] = root(key(run[-1]))
    size, aside = collections.Counter(), collections.Counter()
    for _, run, _ in runs:
        k = root(key(run[0]))
        size[k] += sum(math.dist(a, b) for a, b in zip(run, run[1:]))
        aside[k] += sum(not tracks.near(p, ASIDE * metre) for p in run)

    def wanted(name, run, sort):
        k = root(key(run[0]))
        if size[k] < SHORTEST * metre or not aside[k]:
            return False
        if huts is None or any(math.dist(p, h) < FAR * metre for p in (run[0], run[len(run) // 2], run[-1]) for h in huts):
            return True
        return sort == 'path' and size[k] >= LONG[bool(name)] * metre
    kept = [(kind, name, run) for name, run, sort in runs if wanted(name, run, sort)]
    if spare:
        kept += [('spare', name, run) for name, run, sort in runs if not wanted(name, run, sort) and tracks.near(run[0], metre) and tracks.near(run[-1], metre)]
    return kept
