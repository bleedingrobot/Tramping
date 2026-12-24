"""Builds the roads that lead to each road end in src/data/roadends.json, from LINZ Topo50 lines.

  LINZ_KEY=... python scripts/bake_roads.py     # after bake_tracks.py, which fetches the same tiles

Writes src/data/roads.json: {range: {"lines": [{surface, line}], "ends": {road end id: {km, rough, to}}}}.
The lines are the easiest ways from the road ends to a state highway, or to the edge of the map where it shows no
highway. km is that distance, rough how much of it is unsealed, and to the highway's number ("" for the edge).
surface is sealed, gravel or rough (unmetalled). Data: LINZ, CC BY 4.0.
"""
import collections
import json
import math

import bake_tracks as bake
import roads as roadnet

REACH = 700  # metres from a road end to the road that serves it
SURFACES = {'metalled': 'gravel', 'unmetalled': 'rough'}


def main():
    ends, out = bake.load('roadends.json'), {}
    for region in bake.load('regions.json'):
        nodes, edges, highway, rim = roadnet.build(roadnet.linked(bake.read_lines(region)[1], region), region)
        finder = bake.Finder([(e[2], e[3], e[4]) for e in edges])
        best = roadnet.ways_out(nodes, edges, highway, rim)
        used, facts = set(), {}
        for p in ends:
            if p['region'] != region['id']:
                continue
            hit = finder.near(bake.unit(*p.get('road', (p['lat'], p['lon']))), REACH / bake.UNIT)
            if not hit:
                print('  no road near', p['name'])
                continue
            a, b = edges[hit[2]][:2]
            ways = best
            if a not in ways and b not in ways:
                print('  no way out from', p['name'])
                continue
            n = min((n for n in (a, b) if n in ways), key=lambda n: math.dist(nodes[n], hit[1]))
            km = rough = 0
            used.add(hit[2])
            while ways[n][1] is not None:
                e = edges[ways[n][2]]
                used.add(ways[n][2])
                km += e[5] / 1000
                rough += e[5] / 1000 if e[2] in SURFACES else 0
                n = ways[n][1]
            facts[p['id']] = {'km': round(km, 1), 'rough': round(rough, 1), 'to': highway.get(n, '')}
        # Run together the pieces of one surface that follow on from each other.
        use = collections.defaultdict(set)
        parts = {i: [edges[i][0], edges[i][1], SURFACES.get(edges[i][2], 'sealed'), edges[i][4]] for i in used if not edges[i][2].startswith('SH ')}
        for i, (a, b, _, _) in parts.items():
            use[a].add(i)
            use[b].add(i)
        for n in list(use):
            if len(use[n]) != 2:
                continue
            i, j = use[n]
            a, b = parts[i], parts[j]
            if a[2] != b[2] or a[0] == a[1] or b[0] == b[1]:
                continue
            if a[1] != n:
                a[0], a[1], a[3] = a[1], a[0], a[3][::-1]
            pts, far = (b[3], b[1]) if b[0] == n else (b[3][::-1], b[0])
            a[3], a[1] = a[3] + pts[1:], far
            del parts[j]
            use[far].discard(j)
            use[far].add(i)
        lines = [{'surface': s, 'line': bake.encode([bake.latlon(q) for q in bake.simplify(pts, 6 / bake.UNIT)])} for _, _, s, pts in parts.values()]
        out[region['id']] = {'lines': lines, 'ends': facts}
        print(region['id'], len(lines), 'lines', facts, flush=True)
    text = json.dumps(out, ensure_ascii=False, separators=(',', ':'))
    (bake.ROOT / 'src/data/roads.json').write_text(text + '\n')
    print(len(text) // 1024, 'KB')


if __name__ == '__main__':
    main()
