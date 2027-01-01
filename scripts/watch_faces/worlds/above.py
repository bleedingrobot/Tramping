"""A dragon seen from above, high over hills, a river and low cloud, with its shadow on the ground."""

from worlds.lib import *

LOOKS = {  # the ground from valley to top, the light and shade on it, the cloud, the river, and the dragon
    "dawn": dict(land=((70, 52, 86), (136, 92, 112), (236, 178, 160)), sun=(-0.8, -0.3), shade=(52, 36, 76), cloud=(255, 222, 206), river=(255, 214, 190), body=(38, 20, 44), rib=(112, 66, 92)),
    "day": dict(land=((28, 84, 66), (92, 130, 82), (206, 196, 140)), sun=(-0.5, -0.6), shade=(12, 46, 56), cloud=(250, 252, 244), river=(150, 214, 220), body=(14, 24, 28), rib=(62, 92, 88)),
    "dusk": dict(land=((66, 20, 40), (150, 50, 46), (250, 150, 76)), sun=(0.85, -0.2), shade=(36, 10, 32), cloud=(255, 176, 120), river=(255, 190, 110), body=(18, 7, 12), rib=(96, 36, 32)),
    "night": dict(land=((8, 22, 42), (24, 54, 84), (92, 136, 160)), sun=(0.5, -0.6), shade=(3, 8, 20), cloud=(146, 180, 206), river=(176, 214, 232), body=(2, 4, 10), rib=(34, 58, 82)),
}
AT = (474, 306, 0.98, 0.16)  # where the dragon is, how big, and how far it is turned


def dragon(d, ink=255, rib=None, at=AT):
    x, y, k, turn = at
    P_ = lambda P: put(P, x, y, k, turn)
    wing = [
        [(16, -52), (70, -66), (116, -104), (164, -138)],
        [(164, -138), (172, -150), (190, -156)],
        [(190, -156), (186, -140), (196, -132)],
        [(196, -132), (270, -122), (338, -82), (396, -14)],
        [(396, -14), (360, -20), (338, 4), (344, 60)],
        [(344, 60), (304, 22), (268, 34), (262, 104)],
        [(262, 104), (222, 54), (180, 58), (158, 122)],
        [(158, 122), (132, 66), (84, 44), (18, 62)],
    ]
    for side in (lambda P: P, flip):
        fill(d, P_(outline(*[side(p) for p in wing])), ink)
    if rib:
        for side in (lambda P: P, flip):
            for tip in ((396, -14), (344, 60), (262, 104), (158, 122)):
                c = ((180 + tip[0]) / 2 + 14, (-134 + tip[1]) / 2 - 22)
                d.line([tuple(p * K) for p in quad(*P_(side([(180, -134), c, tip])))], fill=rib, width=7, joint="curve")
            d.line([tuple(p * K) for p in spline(P_(side([(16, -48), (70, -60), (116, -98), (180, -134)])), 14)], fill=rib, width=9, joint="curve")
    # hind legs, then the body from the neck to the end of the tail in one
    for side in (lambda P: P, flip):
        tube(d, P_(side([(14, 72), (50, 100), (38, 142)])), [34 * k, 22 * k, 10 * k], ink)
        for q in (-15, 0, 15):
            tube(d, P_(side([(38, 138), (38 + q * 0.7, 154), (38 + q * 1.3, 170)])), [9 * k, 6 * k, 1], ink)
    spine = P_([(0, -196), (-3, -150), (0, -90), (0, -30), (0, 40), (4, 100), (14, 160), (12, 220), (-10, 270), (-44, 300)])
    tube(d, spine, [w * k for w in (30, 30, 44, 76, 66, 42, 28, 18, 11, 5)], ink)
    fill(d, P_([(-30, 282), (-40, 312), (-84, 326), (-64, 286), (-48, 276)]), ink)
    head = [[(-20, -190), (-27, -214), (-17, -240), (-10, -268)], [(-10, -268), (0, -276), (10, -268)], [(10, -268), (17, -240), (27, -214), (20, -190)]]
    fill(d, P_(outline(*head)), ink)
    for side in (lambda P: P, flip):
        tube(d, P_(side([(18, -208), (36, -190), (38, -158)])), [14 * k, 9 * k, 1], ink)
        tube(d, P_(side([(22, -220), (40, -214), (54, -196)])), [9 * k, 6 * k, 1], ink)
    if rib:
        L = spline(spine, 40)
        for i in range(16, len(L) - 30, 11):  # plates down the back
            g = L[i + 1] - L[i - 1]
            g /= np.linalg.norm(g)
            n = np.array((-g[1], g[0]))
            s = k * np.interp(i / len(L), [0, 0.35, 1], [5, 9, 2])
            fill(d, [tuple(L[i] - g * s), tuple(L[i] + n * s * 0.7), tuple(L[i] + g * s * 1.5), tuple(L[i] - n * s * 0.7)], rib)


def ground():
    """Made-up hills cut by a river: how high, and how near the river."""
    bend = 300 + 120 * np.sin(yy / 150 + 0.6) + 40 * np.sin(yy / 61) + yy * 0.25
    river = np.abs(xx - bend)
    ridged = sum((1 - np.abs(noise(S, S, s, s, 60 + i)).clip(0, 2)) * 0.5**i for i, s in enumerate((70, 34, 16, 8, 4)))
    ridged = (ridged - ridged.min()) / (ridged.max() - ridged.min())
    return ridged * np.clip(river / 190, 0.0, 1) ** 0.7, river


def draw(k):
    P = LOOKS[k]
    h, river = ground()
    gy, gx = np.gradient(blur(h, 1.0))
    sx, sy = P["sun"]
    lit = np.clip(0.5 - (gx * sx + gy * sy) * -20, 0, 1)
    a = grad([0.1, 0.5, 0.95], P["land"], h)
    a = np.array(P["shade"]) * (1 - lit[..., None]) + a * lit[..., None] * 1.7
    a = over(a, P["river"], np.clip((7 + 3 * np.sin(yy / 40) - river) / 2, 0, 1) * 0.85)
    a = a * (1 - 0.3 * np.clip(blur(h, 30) * -1 + 0.5, 0, 1))[..., None]
    # the shadow falls far below, so it is small and soft
    x, y, s, t = AT
    a = over(a, np.array(P["shade"]) * 0.5, blur(mask(lambda d: dragon(d, at=(x - 62 * np.sign(sx) * -1, y + 74, s * 0.84, t))), 7) * 0.62)
    c = np.clip(fbm(71, 120, 70) * 0.5 - 0.16 + 0.55 * np.clip((np.hypot(xx - 466, yy - 400) - 250) / 200, 0, 1), 0, 1)
    a = over(a, P["cloud"], np.clip(c, 0, 1) * 0.72)
    a = a * (1 - 0.35 * np.clip((np.hypot(xx - 466, yy - 466) - 300) / 170, 0, 1))[..., None]
    I, d = canvas(a)
    dragon(d, tuple(P["body"]), tuple(P["rib"]))
    a = back(I)
    g = np.clip((yy - 590) / 84, 0, 1)
    return paper(over(a, np.array(P["shade"]) * 0.55, g * 0.95))


def asleep(a):
    """The dragon's outline with its ribs."""
    m = mask(lambda d: dragon(d))
    m = blur(m, 1.4)
    return quiet(np.clip(m * (1 - m) * 4, 0, 1)[..., None] * np.array((160, 196, 220.0)), 0, 0.62)
