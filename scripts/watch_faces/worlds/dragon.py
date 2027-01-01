"""A dragon crossing a huge moon, above spires and a castle. The moon is a photo, so it is never the sun."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(
        sky=((70, 58, 110), (206, 120, 140), (255, 206, 170)),
        moon=(255, 232, 206),
        glow=(255, 190, 170),
        hills=((158, 92, 118), (100, 56, 92), (40, 20, 46)),
        ink=(24, 12, 28),
        rib=(84, 44, 70),
        far=(64, 34, 58),
        stars=40,
    ),
    "day": dict(
        sky=((40, 104, 124), (120, 176, 172), (246, 226, 176)),
        moon=(255, 250, 226),
        glow=(255, 240, 200),
        hills=((88, 140, 134), (44, 92, 96), (12, 36, 42)),
        ink=(8, 22, 28),
        rib=(36, 78, 80),
        far=(26, 62, 68),
        stars=0,
    ),
    "dusk": dict(
        sky=((36, 14, 40), (150, 40, 48), (250, 140, 66)),
        moon=(255, 206, 128),
        glow=(255, 150, 70),
        hills=((136, 48, 52), (84, 28, 42), (34, 12, 24)),
        ink=(16, 7, 12),
        rib=(64, 24, 26),
        far=(44, 16, 22),
        stars=90,
    ),
    "night": dict(
        sky=((3, 7, 20), (12, 30, 62), (44, 86, 116)),
        moon=(226, 236, 246),
        glow=(120, 170, 220),
        hills=((26, 56, 84), (14, 32, 54), (4, 9, 18)),
        ink=(3, 5, 11),
        rib=(24, 40, 62),
        far=(12, 22, 38),
        stars=200,
    ),
}


def beast(d, ox, oy, k, ink, rib, far, flip=1):
    T = lambda p: (ox + p[0] * k * flip, oy + p[1] * k)
    TT = lambda L: [T(p) for p in L]
    wing(d, T((-30, -20)), T((-66, -84)), T((-52, -168)), TT([(-140, -250), (-168, -172), (-150, -110), (-96, -62)]), T((20, -8)), far, rib, sag=0.34)
    # tail, body, neck
    tube(d, TT([(60, 6), (130, 26), (196, 16), (250, 34), (300, 20), (338, -10)]), [40 * k, 30 * k, 20 * k, 12 * k, 7 * k, 3 * k], ink)
    e = T((338, -10))
    d.polygon([(T(p)[0] * K, T(p)[1] * K) for p in ((326, 0), (330, -26), (366, -40), (352, -8), (344, 8))], fill=ink)
    tube(d, TT([(-64, -8), (-20, 2), (30, 8), (80, 10)]), [34 * k, 58 * k, 56 * k, 34 * k], ink)
    L, N, w = tube(d, TT([(-40, -2), (-92, -22), (-122, -58), (-156, -74), (-184, -66)]), [46 * k, 32 * k, 23 * k, 19 * k, 18 * k], ink)
    # spines down the back
    for P, sz in ((L, 12), (spline(TT([(-30, -26), (20, -20), (70, -8), (130, 10), (196, 6), (250, 26), (300, 14)])), 10)):
        g = np.gradient(P, axis=0)
        for i in range(10, len(P) - 6, 11):
            p = P[i]
            u = g[i] / np.linalg.norm(g[i])
            n = np.array((u[1], -u[0]))
            n = n if n[1] < 0 else -n
            s = sz * k * (1 if P is L else 1 - 0.55 * i / len(P))
            o = 8 * k if P is L else 0
            d.polygon([tuple((p + n * o - u * s * 0.55) * K), tuple((p + n * (o + s * 1.25) + np.array((flip * s * 0.5, 0))) * K), tuple((p + n * o + u * s * 0.55) * K)], fill=ink)
    # head: jaws open, horns swept back
    hd = lambda P: [(-172 + (x + 172) * 1.22, -68 + (y + 68) * 1.28) for x, y in P]
    for P in map(
        hd,
        (
            [(-168, -84), (-190, -88), (-206, -78), (-232, -74), (-250, -68), (-256, -58), (-246, -60), (-240, -55), (-232, -60), (-222, -55), (-212, -60), (-200, -56), (-176, -54)],
            [(-176, -62), (-204, -50), (-224, -41), (-234, -30), (-214, -34), (-188, -42), (-170, -50)],
            [(-178, -80), (-158, -100), (-126, -112), (-150, -88), (-164, -68)],
            [(-188, -84), (-176, -106), (-150, -124), (-166, -96), (-172, -76)],
            [(-178, -50), (-166, -34), (-158, -52)],
        ),
    ):
        d.polygon([(x * K, y * K) for x, y in TT(P)], fill=ink)
    ex, ey = T(hd([(-204, -70)])[0])
    d.ellipse([(ex - 3.4) * K, (ey - 2.2) * K, (ex + 3.4) * K, (ey + 2.2) * K], fill=(255, 190, 70))
    # legs tucked up, with claws
    for p in ([(-34, 20), (-58, 46), (-38, 62)], [(66, 20), (92, 48), (70, 68), (92, 76)]):
        tube(d, TT(p), [24 * k, 13 * k, 7 * k], ink)
        q = p[-1]
        for a in (-9, 0, 9):
            d.polygon([(x * K, y * K) for x, y in TT([(q[0] - 3, q[1] - 2), (q[0] + a - 6, q[1] + 15), (q[0] + 4, q[1])])], fill=ink)
    wing(d, T((-16, -20)), T((-44, -96)), T((-6, -182)), TT([(74, -268), (146, -226), (168, -148), (134, -70)]), T((52, -10)), ink, rib, sag=0.34)


def draw(k):
    P = LOOKS[k]
    a = grad([0, 0.5, 1], P["sky"], yy / 640)
    a = stars(a, 420, 2, 0.5, P["stars"])
    cx, cy, R = 470, 300, 232
    D = np.hypot(xx - cx, yy - cy)
    a += (np.exp(-np.clip(D - R, 0, None) / 70) * 0.55)[..., None] * np.array(P["glow"])
    a = moon(a, cx, cy, R, P["moon"])
    for y, h, s, al in ((420, 20, 11, 0.55), (200, 10, 12, 0.35), (486, 26, 13, 0.7)):
        c = np.clip(fbm(s, 170, 10) * 0.9 - 0.1 - np.abs(yy - y) / h / 2.2, 0, 1)
        a = over(a, np.array(P["sky"][1]) * 0.55 + np.array(P["glow"]) * 0.25, np.clip(c * 1.5, 0, 1) * al)
    x = np.arange(S)
    for i, (y0, am, sd) in enumerate(((520, 58, 31), (575, 56, 32), (640, 34, 33))):
        r = np.random.default_rng(sd)
        h = sum(blur(r.standard_normal(S), s, mode="wrap") * s**0.5 * w for s, w in ((60, 1.0), (22, 0.7), (8, 0.5), (3, 0.35)))
        h /= h.std()
        t = y0 - am * h * 0.55 - (40 * np.exp(-(((x - 760) / 90) ** 2)) if i == 1 else 0)
        a = over(a, P["hills"][i], np.clip(yy - t[None] + 0.5, 0, 1))
        f = np.clip((yy - t[None]) / 110, 0, 1) * (0.5 if i < 2 else 0) * (yy > t[None])
        a = over(a, np.array(P["glow"]) * 0.45, f)
        if i == 1:
            base = int(t[760])
    I, d = canvas(a)
    ink = tuple(P["hills"][1])
    q = lambda x0, w, h, y=0: (
        d.rectangle([(x0 - w / 2) * K, (base - h - y) * K, (x0 + w / 2) * K, (base + 50) * K], fill=ink),
        d.polygon([((x0 - w * 0.72) * K, (base - h - y) * K), (x0 * K, (base - h - y - w * 1.9) * K), ((x0 + w * 0.72) * K, (base - h - y) * K)], fill=ink),
    )
    for x0, w, h in ((736, 20, 44), (764, 28, 84), (792, 18, 52), (716, 13, 22), (812, 13, 26)):
        q(x0, w, h)
    for x0, h in ((764, 70), (764, 50), (736, 32), (792, 38)):
        d.rectangle([(x0 - 2.5) * K, (base - h) * K, (x0 + 2.5) * K, (base - h + 9) * K], fill=(255, 206, 110))
    beast(d, 428, 362, 1.0, tuple(P["ink"]), tuple(P["rib"]), tuple(P["far"]))
    a = back(I)
    g = np.clip((yy - 600) / 90, 0, 1)
    a = over(a, np.array(P["hills"][2]) * 0.8, g * 0.8)
    return paper(a)


def asleep(a):
    """The rim of light around the moon is left, with the dragon dark against a dim moon."""
    near = np.hypot(xx - 470, yy - 300)
    return quiet(a, 110, 0.36) * np.clip((233 - near) / 4, 0.0, 1)[..., None]
