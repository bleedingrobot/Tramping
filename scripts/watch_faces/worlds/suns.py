"""Two suns over a dune sea, like the cover of an old paperback. Two moons at night."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(
        sky=((92, 110, 160), (226, 160, 170), (255, 224, 180)),
        sun=((255, 240, 200), (246, 140, 120)),
        sun2=(255, 250, 236),
        dune=((236, 170, 140), (214, 128, 122), (166, 88, 108), (106, 56, 90), (54, 30, 60)),
        hi=(255, 220, 180),
    ),
    "day": dict(
        sky=((20, 88, 108), (64, 160, 158), (244, 214, 160)),
        sun=((255, 236, 170), (240, 110, 60)),
        sun2=(255, 250, 226),
        dune=((226, 140, 84), (206, 98, 62), (160, 62, 56), (96, 36, 50), (52, 22, 40)),
        hi=(255, 206, 130),
    ),
    "dusk": dict(
        sky=((44, 24, 76), (170, 52, 98), (250, 150, 90)),
        sun=((255, 214, 110), (226, 48, 78)),
        sun2=(255, 232, 180),
        dune=((206, 84, 92), (150, 50, 90), (98, 34, 82), (58, 22, 64), (28, 12, 40)),
        hi=(255, 160, 110),
    ),
    "night": dict(
        sky=((6, 12, 34), (20, 48, 84), (60, 112, 130)),
        sun=((226, 240, 232), (70, 140, 160)),
        sun2=(240, 246, 240),
        dune=((40, 88, 112), (28, 64, 94), (20, 44, 74), (12, 28, 52), (6, 14, 30)),
        hi=(120, 180, 190),
    ),
}


def draw(k):
    P = LOOKS[k]
    v = np.clip(yy / 560, 0, 1)
    v = np.round(v * 13) / 13 * 0.55 + v * 0.45
    a = np.stack([np.interp(v, [0, 0.5, 1], [c[j] for c in P["sky"]]) for j in range(3)], -1)
    sx, sy, R = 400, 338, 206
    d = np.hypot(xx - sx, yy - sy)
    f = np.clip((yy - sy + R) / (2 * R), 0, 1)[..., None]
    c = np.array(P["sun"][0]) * (1 - f) + np.array(P["sun"][1]) * f
    gap = np.zeros((S, S), bool)
    for i in range(7):
        y = sy + 30 + i * 27
        gap |= (yy > y) & (yy < y + 3 + i * 2.6)
    for i in range(3):
        rr = R + 30 + i * 34
        ring = np.exp(-(((d - rr) / 1.6) ** 2)) * 0.34
        a = a * (1 - ring[..., None]) + np.array(P["sun2"]) * ring[..., None]
    m = (np.clip(R - d, 0, 1) * ~gap)[..., None]
    a = a * (1 - m) + c * m
    d2 = np.hypot(xx - 650, yy - 168)
    m = np.clip(52 - d2, 0, 1)[..., None]
    a = a * (1 - m) + np.array(P["sun2"]) * m
    d3 = np.hypot(xx - 664, yy - 160)
    m3 = (np.clip(52 - d2, 0, 1) * np.clip((d3 - 48), 0, 1))[..., None] * 0.25
    a = a * (1 - m3) + np.array(P["sun"][1]) * m3
    x = np.arange(S).astype(float)
    # far city of thin spires
    I = pic(a).resize((S * 3, S * 3))
    dr = ImageDraw.Draw(I)
    r = np.random.default_rng(12)
    col = tuple(int(q) for q in np.array(P["dune"][0]) * 0.5 + np.array(P["sky"][2]) * 0.5)
    K = 3
    for cx, h, w in ((640, 150, 13), (668, 206, 17), (700, 122, 15), (724, 168, 12), (612, 92, 16), (750, 84, 18)):
        b = 520
        dr.polygon([((cx - w) * K, b * K), ((cx - w * 0.45) * K, (b - h * 0.72) * K), (cx * K, (b - h) * K), ((cx + w * 0.45) * K, (b - h * 0.72) * K), ((cx + w) * K, b * K)], fill=col)
        dr.ellipse([(cx - w * 0.95) * K, (b - h * 0.66 - w * 0.5) * K, (cx + w * 0.95) * K, (b - h * 0.66 + w * 0.5) * K], fill=col)
    a = arr(I.resize((S, S), Image.LANCZOS))
    tops = [
        500 + 14 * np.sin(x / 120 + 1) + 10 * np.sin(x / 47),
        540 + 26 * np.sin(x / 150 + 3.2),
        588 - 46 * np.exp(-(((x - 260) / 170) ** 2)) + 14 * np.sin(x / 90),
        624 - 34 * np.exp(-(((x - 720) / 190) ** 2)) + 8 * np.sin(x / 70 + 2),
        668 + 14 * np.sin(x / 160 + 0.5),
    ]
    for i, t in enumerate(tops):
        dep = yy - t[None]
        m = np.clip(dep + 0.5, 0, 1)[..., None]
        base = np.array(P["dune"][i], float)
        sl = np.gradient(t)[None]
        lit = np.clip(0.5 - sl * 2.6, 0, 1)
        crest = np.exp(-np.clip(dep, 0, None) / (26 + 5 * i)) * (0.25 + 0.6 * lit)
        rip = 0.05 * np.sin((yy * 1.0 + 10 * np.sin(xx / 60 + i) + xx * 0.25 * (1 if i % 2 else -1)) / (3.2 + i * 0.7)) * np.clip(1 - dep / 120, 0, 1)
        c = base * (1 + rip)[..., None]
        c = c * (1 - crest[..., None]) + np.array(P["hi"]) * crest[..., None] * (0.95 - 0.12 * i) + c * crest[..., None] * 0.12 * i
        a = a * (1 - m) + c * m
    I = pic(a).resize((S * 3, S * 3))
    dr = ImageDraw.Draw(I)
    bx, by = 262, int(tops[2][262]) + 3
    ink = tuple(int(q) for q in np.array(P["dune"][4]) * 0.9)
    q = lambda *p: [((bx + a_) * K, (by + b_) * K) for a_, b_ in p]
    dr.ellipse(q((-6, -52), (6, -40)), fill=ink)
    dr.polygon(q((-6, -40), (5, -41), (9, -26), (24, -6), (14, -4), (7, 2), (-6, 2), (-8, -22)), fill=ink)
    dr.line(q((-12, -54), (-10, 3)), fill=ink, width=K * 2)
    for s in range(1, 80):
        y = by + s * 1.5
        dr.ellipse([(bx + 6 * math.sin(s / 9) + s * 0.7 - 2) * K, (y - 1) * K, (bx + 6 * math.sin(s / 9) + s * 0.7 + 2) * K, (y + 1) * K], fill=ink) if s % 3 == 0 and y < 610 else None
    a = arr(I.resize((S, S), Image.LANCZOS))
    g = np.clip((yy - 600) / 90, 0, 1)[..., None]
    a = a * (1 - g * 0.55) + np.array(P["dune"][4]) * g * 0.55
    # worn ink and paper
    dots = 0.5 + 0.5 * np.sin((xx + yy) / 2.3) * np.sin((xx - yy) / 2.3)
    a = a * (1 - 0.07 * dots)[..., None] + 6
    a *= (1 + 0.022 * noise(S, S, 1, 1, 2) + 0.02 * noise(S, S, 30, 30, 3))[..., None]
    sp = noise(S, S, 0.9, 0.9, 11) > 4.0
    a[sp] = a[sp] * 0.5 + np.array((250, 236, 210)) * 0.5
    return a


def asleep(a):
    """The barred disc and its small companion."""
    return quiet(a, 90, 0.30) * np.clip(np.maximum(208 - np.hypot(xx - 400, yy - 338), 54 - np.hypot(xx - 650, yy - 168)) / 4, 0, 1)[..., None]
