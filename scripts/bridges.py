"""Writes src/data/bridges.json: the footbridges, swingbridges, walkwires and cableways on tramping tracks.

    LINZ_KEY=... python scripts/bridges.py      # about 6,600 requests the first time, the same tiles as falls.py

Run it after bake_tracks.py, bake_gaps.py and daywalks.py. Needs numpy, pillow, mapbox-vector-tile and pyarrow. Each line is
[id, name, kind, lat, lon, length, bearing, altitude, map, track, river], and for the few in scripts/bridges.json also note, link, shut:
  id        made from where it is. A bridge keeps the one it had in the last file, as people's crossings are stored by it
  kind      swing, foot, wire or cable. "foot" is a footbridge that nobody has recorded as a swingbridge, though it may be one
  length    metres from end to end
  bearing   degrees, 0 to 179, that it runs along
  map       the hut area or map sheet it is on. It and the altitude are null for the few that are on neither
  track     [metres in a straight line, name, kind] of the nearest track within REACH, or 0
  river     the named water that it crosses, or ''
  shut      1 where DOC says that it is closed or locked
Data: Topo50, LINZ, CC BY 4.0. Which ones swing, some names and a few newer bridges: OpenStreetMap contributors, ODbL 1.0,
from Overture Maps' monthly copy, kept in .cache/bridges-osm.json; delete it to fetch a newer release.
"""
import collections
import concurrent.futures as cf
import json
import math
import os
import re
import struct
import urllib.request

import mapbox_vector_tile

import linz
from falls import ROOT, TILE, Z, apart, flat, ground, id_for, land, latlon, load, nearest, tracks

OUT = ROOT / 'src/data/bridges.json'
CACHE = ROOT / '.cache/bridges-osm.json'
BUCKET = 'overturemaps-us-west-2'
ON = 50  # metres: how close to a track a bridge has to be to be on it
CABLE = 100  # metres: the same for a cableway, which can stand a little way up or down the river
LONGEST_CABLE = 200  # metres: longer ones are ski lifts, gondolas and mine ropeways
SHORTEST = 20  # metres: shorter footbridges are planks and culverts more often than swingbridges
SAME = 60  # metres: how far apart LINZ and OpenStreetMap can put one bridge
WATER = 40  # metres: how far the middle of a bridge can be from the river it crosses
SWINGS = re.compile(r'swing|suspension', re.I)


def length(line):
    return sum(apart(a, b) for a, b in zip(line, line[1:]))


def kind_of(layer, p):
    if layer == 'land' and p.get('kind') == 'walkwire':
        return 'wire'
    if layer == 'aerialways' and p.get('feature') == 'people':
        return 'cable'
    if layer == 'streets' and p.get('bridge') and p.get('use_1') == 'foot traffic' and p.get('status') not in ('derelict', 'disused'):
        return 'foot'
    return None


def off(at, line):
    """Metres from a place to the nearest part of a line."""
    k = math.cos(math.radians(at[0]))
    best = math.inf
    for a, b in zip(line, line[1:]):
        ay, ax, by, bx = (a[0] - at[0]) * 111320, (a[1] - at[1]) * 111320 * k, (b[0] - at[0]) * 111320, (b[1] - at[1]) * 111320 * k
        dy, dx = by - ay, bx - ax
        t = min(1, max(0, -(ax * dx + ay * dy) / ((dx * dx + dy * dy) or 1)))
        best = min(best, math.hypot(ax + dx * t, ay + dy * t))
    return best


def inside(at, ring):
    hit = False
    for (ay, ax), (by, bx) in zip(ring, ring[1:]):
        if (ay > at[0]) != (by > at[0]) and at[1] < (bx - ax) * (at[0] - ay) / (by - ay) + ax:
            hit = not hit
    return hit


def middle(line):
    """The place half way along."""
    left = length(line) / 2
    for a, b in zip(line, line[1:]):
        d = apart(a, b)
        if d >= left and d:
            return tuple(a[i] + (b[i] - a[i]) * left / d for i in (0, 1))
        left -= d
    return line[-1]


def in_tile(key):
    """The crossings of one tile, as (kind, name, line, river). A bridge that runs over the edge is in both tiles."""
    data = linz.fetch('topographic-v2', key, 'pbf')
    if not data:
        return []
    _, x, y = map(int, key.split('/'))
    layers = mapbox_vector_tile.decode(data, default_options={'y_coord_down': True})
    place = lambda c: [latlon(x + a / TILE, y + b / TILE) for a, b in flat(c)]
    found = [(k, ' '.join((f['properties'].get('name') or '').split()), place(f['geometry']['coordinates'])) for layer, box in layers.items() for f in box['features'] if (k := kind_of(layer, f['properties']))]
    if not found:
        return []
    lines, shapes = [], []  # streams are lines, and rivers wide enough to draw both banks of are shapes
    for f in layers.get('water_lines', {'features': []})['features']:
        c, kind = f['geometry']['coordinates'], f['geometry']['type']
        if kind in ('LineString', 'MultiLineString'):
            lines += [(f['properties'].get('name') or '', place(part)) for part in (c if kind == 'MultiLineString' else [c])]
    for f in layers.get('water_polygons', {'features': []})['features']:
        c, kind = f['geometry']['coordinates'], f['geometry']['type']
        if kind in ('Polygon', 'MultiPolygon'):
            shapes += [(f['properties'].get('name') or '', place(part[0])) for part in (c if kind == 'MultiPolygon' else [c])]
    out = []
    for kind, name, line in found:
        at, reach = middle(line), max(WATER, length(line) / 2)
        near = min([(0 if inside(at, r) else off(at, r), n) for n, r in shapes] + [(off(at, r), n) for n, r in lines], default=(math.inf, ''))
        out.append((kind, name, line, near[1] if near[0] < reach else ''))  # '' too where the closest water has no name
    return out


def points(wkb):
    if wkb[0] != 1 or struct.unpack('<I', wkb[1:5])[0] != 2:
        return []
    n = struct.unpack('<I', wkb[5:9])[0]
    return [struct.unpack('<2d', wkb[9 + 16 * i:25 + 16 * i])[::-1] for i in range(n)]


def osm():
    """[[name, swings, [[lat, lon], ...]]] for each bridge on a path in OpenStreetMap."""
    if CACHE.exists():
        return json.loads(CACHE.read_text())
    import pyarrow.fs as fs
    import pyarrow.parquet as pq
    listing = urllib.request.urlopen(f'https://{BUCKET}.s3.amazonaws.com/?list-type=2&prefix=release/&delimiter=/').read().decode()
    release = max(re.findall(r'release/(\d{4}-[\d.-]+)/', listing))
    s3 = fs.S3FileSystem(anonymous=True, region='us-west-2')

    def scan(path):
        f, out = pq.ParquetFile(s3.open_input_file(path)), []
        at = {f.metadata.schema.column(i).path: i for i in range(f.metadata.num_columns)}
        for g in range(f.metadata.num_row_groups):
            s = {k: f.metadata.row_group(g).column(at[f'bbox.{k}']).statistics for k in ('xmin', 'ymin', 'xmax', 'ymax')}
            if s['xmin'].min > 179 or s['xmax'].max < 166 or s['ymin'].min > -34 or s['ymax'].max < -47.6:
                continue
            for r in f.read_row_group(g, columns=['geometry', 'bbox', 'subtype', 'names', 'source_tags']).to_pylist():
                b, t = r['bbox'], dict(r['source_tags'] or [])
                if r['subtype'] != 'bridge' or t.get('highway') not in ('path', 'footway') or t.get('access') in ('private', 'no') or t.get('foot') in ('private', 'no') or not (166 < b['xmin'] < 179 and -47.6 < b['ymin'] < -34):
                    continue
                own = t.get('bridge:name') or ((r['names'] or {}).get('primary') or '')
                line = points(r['geometry'])
                if len(line) > 1:
                    out.append([own if re.search('bridge', own, re.I) else '', bool(re.search('suspension', t.get('bridge:structure', '')) or SWINGS.search(own)), line])
        return out
    folder = fs.FileSelector(f'{BUCKET}/release/{release}/theme=base/type=infrastructure')
    with cf.ThreadPoolExecutor(12) as pool:
        got = [b for some in pool.map(scan, [f.path for f in s3.get_file_info(folder)]) for b in some]
    CACHE.parent.mkdir(exist_ok=True)
    CACHE.write_text(json.dumps(got))
    print('OpenStreetMap by way of Overture', release)
    return got


def own_name(name):
    """A name of the bridge's own. "Swingbridge" and the like say only what it is, and some carry the name of the track."""
    name = name.strip()
    return name if re.search(r'(bridge|viaduct)$', name, re.I) and not re.fullmatch(r'(the )?(foot|swing|suspension|walk|cable)?[ -]?bridge', name, re.I) else ''


def main():
    os.environ.setdefault('LINZ_PER_MINUTE', '660')
    keys = land()
    with cf.ThreadPoolExecutor(24) as pool:
        raw = [b for some in pool.map(in_tile, keys) for b in some]
    found = []
    for kind, name, line, river in sorted(raw, key=lambda b: (-length(b[2]), b[2])):  # the longest piece first, so the scraps at a tile's edge join it
        at = middle(line)
        whole = next((b for b in found if b['kind'] == kind and apart(at, b['at']) < max(12, length(b['line']) / 2)), None)
        if whole:
            whole['river'] = whole['river'] or river
        else:
            found.append({'kind': kind, 'name': own_name(name), 'line': line, 'at': at, 'river': river})
    print(len(raw), 'pieces,', len(found), 'crossings', collections.Counter(b['kind'] for b in found))

    more = 0
    for name, swings, line in osm():
        at = middle(line)
        near = min((b for b in found if b['kind'] in ('foot', 'swing', 'wire')), key=lambda b: apart(at, b['at']))
        if apart(at, near['at']) < SAME:
            near['name'] = near['name'] or own_name(name)
            if swings and near['kind'] == 'foot':
                near['kind'] = 'swing'
        elif swings and length(line) >= SHORTEST:
            more += 1
            found.append({'kind': 'swing', 'name': own_name(name), 'line': line, 'at': at, 'river': '', 'osm': True})
    for b in found:
        if b['kind'] == 'foot' and SWINGS.search(b['name']):
            b['kind'] = 'swing'

    where, net = ground(), tracks()
    notes = load('scripts/bridges.json')
    was, taken, out = load('src/data/bridges.json') if OUT.exists() else [], set(), []
    for b in sorted(found, key=lambda b: b['at']):
        at, long = b['at'], length(b['line'])
        track = nearest(at, *net)
        far = track[0] if track else math.inf
        if b['kind'] == 'cable' and (far > CABLE or long > LONGEST_CABLE) or b['kind'] in ('foot', 'swing') and (far > ON and not (b['name'] and b['river']) or long < SHORTEST and b['kind'] == 'foot' and not b['name']):
            continue
        region, alt = where(at)
        (a_lat, a_lon), (b_lat, b_lon) = b['line'][0], b['line'][-1]
        bearing = round(math.degrees(math.atan2((b_lon - a_lon) * math.cos(math.radians(at[0])), b_lat - a_lat))) % 180
        key = id_for(at, b['name'], [[w[0], w[1], w[3], w[4]] for w in was], taken)
        says = notes.get(key)
        out.append([key, b['name'], b['kind'], round(at[0], 5), round(at[1], 5), round(long), bearing, alt, region, track, b['river'], *([says['note'], says['link'], int(says.get('shut', False))] if says else [])])
    OUT.write_text('[\n' + ',\n'.join(json.dumps(b, ensure_ascii=False, separators=(',', ':')) for b in out) + '\n]\n')
    print(len(out), 'kept,', collections.Counter(b[2] for b in out), sum(1 for b in out if b[1]), 'named,', sum(1 for b in out if b[10]), 'over a named river,', more, 'swingbridges only OpenStreetMap has')
    print(collections.Counter(b[8] or 'none' for b in out).most_common())
    print('notes for bridges that are not in the list:', [k for k in notes if k != 'about' and k not in taken])
    print('gone since last time:', [w[:5] for w in was if w[0] not in taken])


if __name__ == '__main__':
    main()
