"""Joins tracks in public/range that only meet by way of a road, such as the one through Tōtaranui campground.

  python scripts/join_tracks.py      # run it after scripts/bake_tracks.py, which leaves roads out of the network

Each line in joins.json runs along flat ground from the loose end of one track to that of another. Running this twice adds nothing.
"""
import json
import math
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
NEAR = 30  # metres from the line's end to the track's


def far(a, b):
    return math.hypot(a[0] - b[0], (a[1] - b[1]) * math.cos(math.radians(a[0]))) * 111320


def encode(points):
    out, last = '', (0, 0)
    for p in points:
        p = [round(v * 1e5) for v in p]
        for v, was in zip(p, last):
            n = (v - was) << 1
            n = ~n if n < 0 else n
            while n >= 32:
                out += chr((n & 31 | 32) + 63)
                n >>= 5
            out += chr(n + 63)
        last = p
    return out


def ends(line):
    at, i, points = [0, 0], 0, []
    while i < len(line):
        for k in (0, 1):
            n = shift = 0
            while True:
                c = ord(line[i]) - 63
                i += 1
                n |= (c & 31) << shift
                shift += 5
                if c < 32:
                    break
            at[k] += ~(n >> 1) if n & 1 else n >> 1
        points.append([v / 1e5 for v in at])
    return points[0], points[-1]


for j in json.loads((ROOT / 'scripts/joins.json').read_text()):
    f = ROOT / f"public/range/{j['region']}.json"
    text = f.read_text()
    net = json.loads(text)
    if any(e['name'] == j['name'] for e in net['edges']):
        print(j['name'], 'is there already')
        continue
    nodes = {}
    for e in net['edges']:
        nodes[e['a']], nodes[e['b']] = ends(e['line'])
    a, b = (min(nodes, key=lambda n: far(nodes[n], p)) for p in (j['points'][0], j['points'][-1]))
    assert far(nodes[a], j['points'][0]) < NEAR and far(nodes[b], j['points'][-1]) < NEAR, j['name']
    points = [nodes[a], *j['points'][1:-1], nodes[b]]
    net['edges'].append({'a': a, 'b': b, 'kind': j['kind'], 'name': j['name'], 'km': round(sum(map(far, points, points[1:])) / 1000, 2), 'up': 0, 'down': 0, 'top': [*points[1], j['alt']], 'line': encode(points)})
    f.write_text(json.dumps(net, ensure_ascii=False, separators=(',', ':')) + ('\n' if text.endswith('\n') else ''))
    print('joined', j['name'], net['edges'][-1]['km'], 'km')
