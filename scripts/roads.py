"""The road network of a range, from the Topo50 roads that bake_tracks.read_lines finds."""
import collections
import heapq
import math

import bake_tracks as bake

LONGEST_STUB = 1000  # metres: LINZ also draws bridges on foot tracks as roads, alone in the bush
JOIN = 4
EDGE = 20000  # metres: how much closer the edge of the map must be than a highway


def _cells(p, size):
    return {(int((p[0] + dx) // size), int((p[1] + dy) // size)) for dx in (-JOIN, JOIN) for dy in (-JOIN, JOIN)}


def build(roads, region):
    """Cuts roads where others meet them. Returns nodes, edges as (a, b, surface, name, points, metres), highway nodes, and the nodes at the edge of the map."""
    finder, cuts = bake.Finder(roads), collections.defaultdict(list)
    for i, (_, _, pts) in enumerate(roads):
        for p in (pts[0], pts[-1]):
            # Every road that passes this end, as several can meet at one place.
            for j, k in {x for c in _cells(p, finder.cell) for x in finder.grid.get(c, ())}:
                if j == i:
                    continue
                a, b = roads[j][2][k], roads[j][2][k + 1]
                d, q = bake.nearest(p, a, b)
                if d <= JOIN:
                    cuts[j].append((k, math.dist(a, q), q))
    nodes, grid = [], collections.defaultdict(list)

    def node(p):
        cx, cy = int(p[0] // JOIN), int(p[1] // JOIN)
        for gx in (cx - 1, cx, cx + 1):
            for gy in (cy - 1, cy, cy + 1):
                for n in grid[gx, gy]:
                    if math.dist(nodes[n], p) <= JOIN:
                        return n
        nodes.append(p)
        grid[cx, cy].append(len(nodes) - 1)
        return len(nodes) - 1

    edges, highway = [], {}
    for i, (surface, name, pts) in enumerate(roads):
        cur, todo = [pts[0]], sorted(cuts[i])
        parts = []
        for j, b in enumerate(pts[1:]):
            while todo and todo[0][0] == j:
                q = todo.pop(0)[2]
                parts.append(cur + [q])
                cur = [q]
            cur.append(b)
        parts.append(cur)
        for p in parts:
            a, b, size = node(p[0]), node(p[-1]), sum(math.dist(u, v) for u, v in zip(p, p[1:])) * bake.UNIT
            if a == b and size < JOIN * 2:
                continue
            edges.append((a, b, surface, name, p, size))
            if surface.startswith('SH '):
                highway[a] = highway[b] = surface
    k = 2 ** (bake.Z - 12) / 256 * bake.EXTENT
    x0, y0 = int(region['x0'] * k / bake.EXTENT) * bake.EXTENT, int(region['y0'] * k / bake.EXTENT) * bake.EXTENT
    x1 = (int((region['x0'] + region['w'] - 1) * k / bake.EXTENT) + 1) * bake.EXTENT
    y1 = (int((region['y0'] + region['h'] - 1) * k / bake.EXTENT) + 1) * bake.EXTENT
    rim = {n for n, (x, y) in enumerate(nodes) if min(x - x0, x1 - x, y - y0, y1 - y) <= JOIN}
    return nodes, edges, highway, rim


def linked(roads, region):
    """The roads that go somewhere: joined to a highway or the edge of the map, or at least long."""
    nodes, edges, highway, rim = build(roads, region)
    group = list(range(len(nodes)))

    def root(n):
        while group[n] != n:
            group[n] = n = group[group[n]]
        return n
    size = collections.Counter()
    for a, b, *_ in edges:
        group[root(a)] = root(b)
    for e in edges:
        size[root(e[0])] += e[5]
    out = {root(n) for n in [*highway, *rim]} | {n for n, s in size.items() if s >= LONGEST_STUB}
    # Each piece ends exactly on its node, so that pieces joined here are joined again when these are built.
    return [(s, name, [nodes[a], *p[1:-1], nodes[b]]) for a, b, s, name, p, _ in edges if root(a) in out]


def bother(surface, name):
    """How many times over to count a road: unsealed double, and unmetalled with no name eight times, as it is often a private farm track."""
    if surface == 'unmetalled' and not name:
        return 8
    return 2 if surface in ('metalled', 'unmetalled') else 1


def ways_out(nodes, edges, highway, rim):
    """The easiest way from every node to a highway, or to the edge of the map if that is far closer, with each road's length times its bother, as {node: (cost, next node, edge)}."""
    steps = collections.defaultdict(list)
    for i, (a, b, surface, name, _, size) in enumerate(edges):
        size *= bother(surface, name)
        steps[a].append((b, i, size))
        steps[b].append((a, i, size))
    best = {n: (EDGE, None, None) for n in rim} | {n: (0, None, None) for n in highway}
    queue = [(d, n) for n, (d, _, _) in best.items()]
    heapq.heapify(queue)
    while queue:
        d, n = heapq.heappop(queue)
        if d > best[n][0]:
            continue
        for m, i, size in steps[n]:
            if d + size < best.get(m, (math.inf,))[0]:
                best[m] = (d + size, n, i)
                heapq.heappush(queue, (d + size, m))
    return best
