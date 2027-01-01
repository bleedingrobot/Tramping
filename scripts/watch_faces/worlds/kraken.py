"""A sea monster rising around a sailing ship."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(
        sky=((84, 84, 140), (224, 146, 160), (255, 220, 184)),
        moon=(255, 240, 214),
        glow=(255, 206, 180),
        sea=((206, 150, 156), (44, 28, 58)),
        far=(150, 100, 130),
        ink=(40, 24, 54),
        suck=(146, 96, 128),
        eye=(255, 238, 160),
        stars=20,
    ),
    "day": dict(
        sky=((34, 92, 112), (112, 164, 164), (230, 226, 190)),
        moon=(255, 252, 230),
        glow=(240, 244, 210),
        sea=((90, 156, 154), (8, 40, 50)),
        far=(70, 130, 132),
        ink=(8, 34, 42),
        suck=(70, 136, 134),
        eye=(255, 226, 110),
        stars=0,
    ),
    "dusk": dict(
        sky=((40, 18, 54), (176, 58, 72), (255, 170, 96)),
        moon=(255, 226, 150),
        glow=(255, 160, 90),
        sea=((206, 104, 80), (24, 10, 30)),
        far=(120, 44, 66),
        ink=(26, 10, 28),
        suck=(128, 50, 64),
        eye=(255, 232, 130),
        stars=60,
    ),
    "night": dict(
        sky=((4, 12, 24), (14, 50, 64), (70, 142, 138)),
        moon=(226, 246, 226),
        glow=(120, 210, 190),
        sea=((40, 104, 106), (3, 12, 20)),
        far=(20, 62, 70),
        ink=(3, 12, 18),
        suck=(40, 98, 98),
        eye=(255, 214, 90),
        stars=170,
    ),
}


def draw(k):
    P = LOOKS[k]
    hz = 470
    a = grad([0, 0.55, 1], P["sky"], yy / hz)
    a = stars(a, 380, 6, 0.45, P["stars"])
    cx, cy, R = 466, 262, 150
    D = np.hypot(xx - cx, yy - cy)
    a += (np.exp(-np.clip(D - R, 0, None) / 90) * 0.5)[..., None] * np.array(P["glow"])
    a = moon(a, cx, cy, R, P["moon"])
    for y, h, s in ((150, 26, 3), (338, 22, 4), (410, 34, 5)):
        c = np.clip(fbm(s, 190, 9) * 0.9 - np.abs(yy - y) / h / 1.6, 0, 1)
        a = over(a, np.array(P["sky"][1]) * 0.8 + np.array(P["glow"]) * 0.15, np.clip(c * 1.4, 0, 0.75))
    sea = grad([0, 1], P["sea"], np.clip((yy - hz) / 190, 0, 1))
    dep = np.clip((yy - hz) / 200, 0.004, 1)
    wv = noise(S, S, 1.6, 26, 2) * 0.6 + noise(S, S, 4, 60, 3) * 0.6
    gl = np.clip(wv * 1.3 - 0.1 + 0.9 * np.exp(-(((xx - cx) / (60 + 190 * dep)) ** 2)), 0, 2) * np.exp(-(((xx - cx) / (80 + 210 * dep)) ** 2)) * (1 - dep * 0.7)
    sea = sea + gl[..., None] * np.array(P["moon"]) * 0.55 + (wv * 9 * (1 - dep * 0.5))[..., None]
    a = np.where((yy > hz)[..., None], sea, a)
    I, d = canvas(a)

    def arm(P_, W, c, sk, side):
        L, N, w = tube(d, P_, W, c)
        if sk:
            for i in range(6, len(L) - 4, 5):
                r = w[i] * 0.17 * K
                if r < 2:
                    continue
                p = (L[i] + N[i] * w[i] * 0.30 * side) * K
                d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=sk)
                r *= 0.5
                d.ellipse([p[0] - r, p[1] - r, p[0] + r, p[1] + r], fill=c)

    fr, ik, sk = map(tuple, (P["far"], P["ink"], P["suck"]))
    arm([(330, 520), (318, 420), (352, 340), (330, 262), (286, 236), (262, 262), (280, 284)], [34, 28, 22, 16, 11, 7, 3], fr, None, 1)
    arm([(640, 520), (650, 430), (606, 360), (626, 280), (672, 250), (694, 276), (674, 296)], [34, 28, 22, 16, 11, 7, 3], fr, None, 1)
    # the ship between them
    x0, y0 = 466, 486
    q = lambda *p: [((x0 + u) * K, (y0 + v) * K) for u, v in p]
    d.polygon(q((-62, -22), (-70, -34), (-44, -26), (40, -24), (58, -36), (74, -38), (56, 0), (40, 12), (-40, 12), (-56, -4)), fill=ik)
    for mx, h in ((-30, 118), (8, 142), (40, 104)):
        d.rectangle(q((mx - 1.6, -h), (mx + 1.6, -20)), fill=ik)
    for mx, y1, y2, w in ((-30, -110, -76, 20), (-30, -72, -36, 25), (8, -132, -96, 23), (8, -92, -40, 30), (40, -98, -66, 17), (40, -62, -34, 21)):
        d.polygon(
            [
                tuple(p)
                for p in np.vstack(
                    [
                        np.array(q((mx - w * 0.8, y1), (mx + w * 0.8, y1))),
                        quad(*q((mx + w * 0.8, y1), (mx + w * 1.35, (y1 + y2) / 2), (mx + w, y2))),
                        quad(*q((mx + w, y2), (mx, y2 - 9), (mx - w, y2))),
                        quad(*q((mx - w, y2), (mx - w * 0.45, (y1 + y2) / 2), (mx - w * 0.8, y1))),
                    ]
                )
            ],
            fill=ik,
        )
    d.line(q((-62, -30), (-96, -52)), fill=ik, width=2 * K)
    d.line(q((-96, -52), (-30, -112)), fill=ik, width=K)
    d.polygon(q((8, -142), (8, -156), (26, -149)), fill=ik)
    d.ellipse(q((60, -46), (67, -39)), fill=P["eye"])
    d.rectangle(q((-34, -12), (-28, -7)), fill=P["eye"])
    d.rectangle(q((-14, -12), (-8, -7)), fill=P["eye"])
    d.rectangle(q((6, -12), (12, -7)), fill=P["eye"])
    arm([(160, 640), (120, 520), (150, 400), (106, 290), (120, 186), (190, 140), (246, 172), (232, 222), (196, 212)], [84, 72, 58, 46, 35, 25, 17, 10, 4], ik, sk, -1)
    arm([(780, 640), (824, 530), (776, 420), (832, 318), (810, 206), (738, 150), (678, 170), (672, 220), (706, 226)], [86, 74, 60, 47, 36, 26, 17, 10, 4], ik, sk, 1)
    arm([(300, 660), (262, 590), (282, 530), (246, 470), (214, 452), (196, 478), (214, 494)], [52, 44, 34, 25, 17, 10, 4], ik, sk, -1)
    arm([(640, 660), (688, 590), (658, 530), (700, 470), (742, 458), (756, 486), (736, 500)], [52, 44, 34, 25, 17, 10, 4], ik, sk, 1)
    a = back(I)
    # its head, low in the water, with two lit eyes
    hd = np.clip((1 - np.hypot((xx - 466) / 190, (yy - 664) / 104)) * 40, 0, 1)
    a = over(a, P["ink"], hd)
    for s in (-1, 1):
        ex, ey = 466 + s * 62, 596
        u, v = (xx - ex) * math.cos(0.28 * s) + (yy - ey) * math.sin(0.28 * s), -(xx - ex) * math.sin(0.28 * s) + (yy - ey) * math.cos(0.28 * s)
        e = np.clip((1 - np.hypot(u / 25, v / 10)) * 8, 0, 1) * np.clip((np.abs(u) - 2.4) / 1.5, 0, 1)
        a += blur(e, 14)[..., None] * np.array(P["eye"]) * 1.6
        a = over(a, P["eye"], e)
    g = np.clip((yy - 628) / 50, 0, 1)
    a = over(a, np.array(P["sea"][1]) * 0.9, g * 0.97)
    return paper(a)


def asleep(a):
    """The two eyes and a dim moon behind the ship."""
    moonlit = np.clip((152 - np.hypot(xx - 466, yy - 262)) / 8, 0, 1)
    eyes = np.exp(-(((yy - 596) / 34) ** 4)) * np.exp(-(((np.abs(xx - 466) - 62) / 46) ** 4))
    return quiet(a, 100, 0.34, 0, 640, 20) * np.maximum(moonlit, eyes * 1.6)[..., None]
