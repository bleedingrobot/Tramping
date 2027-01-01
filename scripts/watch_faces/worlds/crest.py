"""A black dragon with raised wings and a tail that curls into a spiral, on paper lit by fire, or by the moon at night."""

from worlds.lib import *

LOOKS = {  # the lit paper from the middle out, the ink, and the thin ring
    "dawn": dict(paper=((255, 232, 214), (236, 168, 160), (110, 64, 104)), ink=(34, 18, 40), ring=(255, 236, 220)),
    "day": dict(paper=((252, 238, 204), (226, 192, 138), (116, 78, 46)), ink=(30, 20, 16), ring=(120, 78, 44)),
    "dusk": dict(paper=((255, 206, 110), (226, 92, 36), (74, 14, 20)), ink=(18, 7, 8), ring=(255, 200, 120)),
    "night": dict(paper=((206, 226, 236), (72, 118, 160), (10, 22, 50)), ink=(4, 7, 16), ring=(190, 216, 236)),
}


def dragon(d, x, y, k, ink=255):
    at = lambda P: put(P, x, y, k)
    # wings: up to a claw at the wrist, out to the tip, then back along the hanging edge
    wing = [
        [(18, 20), (88, -14), (136, -88), (150, -188)],
        [(150, -188), (158, -206), (152, -228)],
        [(152, -228), (172, -206), (196, -192)],
        [(196, -192), (272, -170), (342, -104), (402, 2)],
        [(402, 2), (362, 0), (334, 26), (326, 92)],
        [(326, 92), (296, 58), (262, 64), (232, 138)],
        [(232, 138), (210, 82), (172, 74), (134, 128)],
        [(134, 128), (116, 84), (88, 74), (40, 92)],
    ]
    for side in (lambda P: P, flip):
        fill(d, at(outline(*[side(p) for p in wing])), ink)
    # body, and the neck bent like a swan's with the head to the left
    tube(d, at([(2, 110), (4, 60), (6, 10), (14, -40)]), [44 * k, 74 * k, 80 * k, 48 * k], ink)
    L, N, w = tube(d, at([(8, 0), (30, -60), (22, -118), (-14, -142), (-48, -128)]), [66 * k, 44 * k, 32 * k, 28 * k, 26 * k], ink)
    head = [
        [(-30, -152), (-56, -152), (-82, -130), (-112, -108)],
        [(-112, -108), (-119, -100), (-112, -94)],
        [(-112, -94), (-92, -98), (-76, -96)],
        [(-76, -96), (-90, -84), (-100, -76)],
        [(-100, -76), (-76, -78), (-50, -94), (-30, -116)],
    ]
    fill(d, at(outline(*head)), ink)
    for horn in ([(-50, -150), (-40, -178), (-8, -200)], [(-34, -152), (-14, -172), (18, -178)]):
        tube(d, at(horn), [15 * k, 9 * k, 1], ink)
    for i in range(34, len(L) - 34, 15):  # a few spines down the back of the neck
        g = L[i + 1] - L[i - 1]
        g /= np.linalg.norm(g)
        n = np.array((-g[1], g[0]))
        b = L[i] + n * w[i] * 0.4
        fill(d, [tuple(b - g * 9 * k), tuple(b + n * 17 * k - g * 7 * k), tuple(b + g * 9 * k)], ink)
    # legs tucked beside the tail
    for side in (lambda P: P, flip):
        tube(d, at(side([(24, 84), (62, 112), (48, 150)])), [34 * k, 22 * k, 10 * k], ink)
        for q in (-16, 0, 15):
            tube(d, at(side([(48, 146), (48 + q * 0.7, 160), (44 + q * 1.5, 176)])), [9 * k, 6 * k, 1], ink)
    # the tail, a spiral closing on itself
    T = [(0, 90), (-8, 150), (-26, 210)]
    cx, cy = 42, 244
    for i in range(13):
        a = math.pi * (1.06 - i * 0.235)
        r = 80 * math.exp(-i * 0.085)
        T.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    L, N, w = tube(d, at(T), list(np.array([58, 46, 36, 31, 28, 26, 24, 22, 20, 18, 16, 14, 12, 10, 8, 5]) * k), ink)


def draw(k):
    P = LOOKS[k]
    D = np.hypot(xx - 466, yy - 360)
    v = D / 560 + 0.07 * fbm(21, 120, 120) + 0.02 * fbm(22, 14, 14)
    a = grad([0.02, 0.5, 0.98], P["paper"], v)
    fibre = noise(S, S, 0.8, 7, 5) * 0.5 + noise(S, S, 7, 0.8, 6) * 0.5
    a = a * (1 + 0.022 * fibre + 0.03 * fbm(23, 30, 30))[..., None]
    for r, s in ((430, 2.2), (418, 1.0)):
        a = over(a, P["ring"], np.exp(-(((np.hypot(xx - 466, yy - 466) - r) / s) ** 2)) * 0.6 * np.clip((640 - yy) / 60, 0, 1))
    m = mask(lambda d: dragon(d, 466, 304, 0.98))
    a = a * (1 - 0.35 * blur(m, 16))[..., None]
    edge = np.clip(blur(m, 5) - 0.5, 0, 0.5) * 2
    ink = np.array(P["ink"], float) + (1 - edge)[..., None] * np.array(P["paper"][1]) * 0.10
    a = a * (1 - m[..., None]) + ink * m[..., None]
    g = np.clip((yy - 606) / 66, 0, 1)
    low = over(a, np.array(P["ink"]) * 1.0, g * 0.94)
    return paper(low)


def asleep(a):
    """The dragon as a dark shape against a faint glow."""
    m = mask(lambda d: dragon(d, 466, 304, 0.98))
    line = np.clip(blur(m, 1.6) * (1 - blur(m, 1.6)) * 4, 0, 1)
    return quiet(line[..., None] * np.array((150, 190, 220.0)), 0, 0.62)
