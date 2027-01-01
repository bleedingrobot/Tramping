"""A dragon in a few strokes of a brush, in metal leaf on dark lacquer. The metal changes with the light."""

from worlds.lib import *

LOOKS = {  # the metal from shade to shine, and the lacquer under it
    "dawn": dict(metal=((120, 58, 62), (232, 160, 146), (255, 236, 222)), lacquer=((74, 36, 62), (16, 8, 18))),
    "day": dict(metal=((120, 74, 18), (230, 178, 74), (255, 246, 196)), lacquer=((16, 66, 62), (3, 14, 16))),
    "dusk": dict(metal=((112, 28, 10), (238, 112, 40), (255, 220, 150)), lacquer=((82, 16, 22), (16, 4, 8))),
    "night": dict(metal=((48, 76, 110), (150, 186, 214), (246, 252, 255)), lacquer=((18, 34, 78), (3, 5, 16))),
}


def dragon(d, x, y, k, ink=255):
    at = lambda P: put(P, x, y, k)
    # one stroke from the head, round the neck and down to the hooked tail
    body = [(58, -112), (28, -136), (-8, -116), (-12, -66), (18, -8), (34, 56), (18, 124), (-34, 174), (-90, 184), (-132, 162)]
    tube(d, at(body), [w * k for w in (20, 24, 27, 33, 42, 40, 30, 22, 13, 3)], ink)
    fill(d, at([(-118, 174), (-150, 178), (-166, 128), (-140, 150), (-114, 148)]), ink)
    head = [[(34, -136), (60, -140), (84, -120), (116, -96)], [(116, -96), (122, -88), (114, -84)], [(114, -84), (88, -90), (64, -82), (44, -98)]]
    fill(d, at(outline(*head)), ink)
    for horn, w in (([(44, -130), (34, -162), (4, -184)], 15), ([(30, -132), (10, -150), (-22, -152)], 12)):
        tube(d, at(horn), [w * k, w * 0.6 * k, 1], ink)
    # each wing is three blades, set apart from the body and from one another
    for blades in (
        (
            [[(-46, 26), (-74, -76), (-136, -152), (-232, -190)], [(-232, -190), (-194, -128), (-178, -64), (-186, 4)], [(-186, 4), (-136, -36), (-92, -26), (-46, 26)]],
            [[(-246, -184), (-306, -150), (-348, -90), (-366, -10)], [(-366, -10), (-318, -40), (-270, -36), (-204, 6)], [(-204, 6), (-194, -64), (-210, -128), (-246, -184)]],
            [[(-52, 46), (-98, -4), (-144, 0), (-190, 30)], [(-190, 30), (-160, 44), (-142, 64), (-136, 92)], [(-136, 92), (-112, 62), (-88, 50), (-52, 46)]],
        ),
        (
            [[(98, 12), (140, -44), (182, -120), (246, -186)], [(246, -186), (210, -124), (196, -60), (206, 8)], [(206, 8), (174, -16), (136, -14), (98, 12)]],
            [[(260, -180), (318, -146), (358, -86), (374, -6)], [(374, -6), (328, -36), (282, -32), (224, 10)], [(224, 10), (212, -60), (226, -124), (260, -180)]],
            [[(76, 42), (120, 0), (162, 4), (208, 36)], [(208, 36), (178, 52), (164, 78), (164, 110)], [(164, 110), (138, 68), (112, 50), (76, 42)]],
        ),
    ):
        for blade in blades:
            fill(d, at(outline(*blade)), ink)


def draw(k):
    P = LOOKS[k]
    D = np.hypot(xx - 466, yy - 330)
    a = grad([0, 1], P["lacquer"], np.clip(D / 520, 0, 1) ** 0.8)
    a = a * (1 + 0.10 * fbm(31, 150, 40))[..., None]
    dust = np.zeros((S, S))  # flecks of leaf
    r = np.random.default_rng(7)
    for _ in range(420):
        an, q = r.uniform(0, 2 * math.pi), 190 + abs(r.normal(0, 130))
        u, v = int(466 + q * math.cos(an)), int(330 + q * 0.9 * math.sin(an))
        if 0 <= u < S and 0 <= v < S:
            dust[v, u] = r.power(0.5)
    dust = np.clip(blur(dust, 0.9) * 5, 0, 1)
    a = over(a, P["metal"][1], dust * 0.8)
    m = mask(lambda d: dragon(d, 462, 342, 1.06))
    a = a * (1 - 0.55 * np.roll(blur(m, 12), 10, 0))[..., None]
    a += (blur(m, 46) * 0.24)[..., None] * np.array(P["metal"][1])
    # leaf: broad bands of shine, fine creases and a bevelled edge
    band = 0.5 + 0.34 * np.sin((xx * 0.8 - yy * 1.1) / 92 + 0.7 * fbm(33, 110, 110)) + 0.07 * fbm(34, 9, 9) + 0.05 * noise(S, S, 1, 14, 3)
    h = blur(m, 3.2)
    gy, gx = np.gradient(h)
    metal = grad([0, 0.52, 1], P["metal"], np.clip(band + (gx * 0.6 + gy) * 3.4, 0, 1))
    a = a * (1 - m[..., None]) + metal * m[..., None]
    a = a * (1 - 0.7 * np.clip((yy - 600) / 90, 0, 1))[..., None]
    return paper(a)


def asleep(a):
    """The edges of the strokes, as if they caught a little light."""
    m = blur(mask(lambda d: dragon(d, 462, 342, 1.06)), 1.5)
    return quiet(np.clip(m * (1 - m) * 4, 0, 1)[..., None] * np.array((170, 200, 226.0)), 0, 0.6)
