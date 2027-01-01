"""A ringed giant filling the sky of another world, with a landed rocket and someone out for a walk."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(
        sky=((52, 50, 104), (176, 110, 160), (255, 206, 180)),
        bands=((255, 236, 214), (236, 184, 176), (196, 130, 156), (255, 222, 200), (140, 96, 140)),
        ring=(255, 236, 220),
        haze=(255, 186, 170),
        land=((190, 120, 150), (130, 76, 122), (70, 40, 84), (28, 16, 42)),
        sun=(0.78, -0.10, 0.55),
        lit=(255, 226, 150),
        stars=70,
    ),
    "day": dict(
        sky=((20, 84, 104), (70, 150, 150), (236, 220, 170)),
        bands=((255, 244, 212), (232, 196, 140), (190, 140, 104), (250, 226, 180), (130, 110, 100)),
        ring=(255, 246, 220),
        haze=(226, 206, 150),
        land=((170, 140, 100), (116, 100, 80), (58, 66, 64), (16, 34, 38)),
        sun=(-0.30, -0.62, 0.72),
        lit=(255, 226, 150),
        stars=0,
    ),
    "dusk": dict(
        sky=((14, 12, 40), (70, 36, 92), (232, 118, 96)),
        bands=((255, 214, 160), (232, 150, 104), (186, 92, 88), (250, 196, 150), (120, 64, 90)),
        ring=(255, 220, 180),
        haze=(240, 130, 104),
        land=((150, 70, 90), (92, 40, 76), (40, 20, 50), (14, 8, 24)),
        sun=(-0.72, -0.38, 0.58),
        lit=(255, 214, 130),
        stars=230,
    ),
    "night": dict(
        sky=((3, 6, 18), (8, 22, 46), (20, 70, 96)),
        bands=((170, 226, 226), (86, 160, 178), (40, 96, 130), (150, 206, 214), (24, 58, 96)),
        ring=(190, 230, 240),
        haze=(40, 110, 130),
        land=((22, 66, 88), (14, 40, 62), (8, 20, 36), (3, 8, 16)),
        sun=(0.78, -0.30, 0.45),
        lit=(255, 190, 100),
        stars=230,
    ),
}


def draw(k):
    P = LOOKS[k]
    v = yy / 620
    a = np.stack([np.interp(v, [0, 0.5, 1], [c[j] for c in P["sky"]]) for j in range(3)], -1)
    neb = np.clip(fbm(4, 120, 70) * 0.5 + 0.2, 0, 1) ** 2
    a += neb[..., None] * np.array(P["haze"]) * 0.16 * np.clip(1.2 - v, 0, 1)[..., None]
    r = np.random.default_rng(3)
    sl = np.zeros((S, S))
    for _ in range(700):
        sl[r.integers(0, 600), r.integers(0, S)] = r.power(0.3)
    a += (blur(sl, 0.75) * 4.2 * np.clip(1.1 - v * 1.1, 0, 1) * P["stars"])[..., None]
    cx, cy, R = 560, 270, 205
    tl = math.radians(-20)
    X = xx - cx
    Y = yy - cy
    U = X * math.cos(tl) + Y * math.sin(tl)
    V = -X * math.sin(tl) + Y * math.cos(tl)
    u, w = U / R, V / R
    q = u * u + w * w
    z = np.sqrt(np.clip(1 - q, 0, 1))
    lat = w + 0.16 * z
    warp = 0.035 * noise(S, S, 14, 70, 6) + 0.018 * noise(S, S, 5, 26, 7)
    b = lat + warp * (1 - 0.6 * q)
    n = np.interp(b * 40 + 40, np.arange(81), blur(np.random.default_rng(9).random(81), 0.8) * 1.0)
    n = (n - n.min()) / (n.max() - n.min())
    col = np.stack([np.interp(n, np.linspace(0, 1, 5), [c[j] for c in P["bands"]]) for j in range(3)], -1)
    sx = P["sun"]
    nx, ny = (X / R), (Y / R)
    lam = np.clip(nx * sx[0] + ny * sx[1] + z * sx[2], 0, 1)
    ringshadow = 1 - 0.55 * np.exp(-(((w * 1.0 - 0.10 * z - 0.02) / 0.05) ** 2))
    pl = col * (lam**0.8 * 1.12 * ringshadow + 0.03)[..., None]
    rim = np.clip(1 - z, 0, 1) ** 3 * np.clip(nx * sx[0] + ny * sx[1] + 0.5, 0, 1)
    pl += rim[..., None] * np.array(P["haze"]) * 0.8
    cov = np.clip((1 - np.sqrt(q)) * R, 0, 1)[..., None]
    tilt = 0.235
    rr = np.hypot(u, w / tilt)
    prof = np.interp(rr * 200, np.arange(600), blur(np.random.default_rng(21).random(600), 1.6))
    prof = np.clip((prof - prof.min()) / (prof.max() - prof.min() + 1e-6) * 1.25, 0.12, 1)
    al = np.clip((rr - 1.28) / 0.03, 0, 1) * np.clip((2.18 - rr) / 0.05, 0, 1)
    al *= 1 - 0.9 * np.exp(-(((rr - 1.83) / 0.028) ** 2)) - 0.0
    al *= prof * 0.9
    sh = np.ones((S, S))
    s2 = np.array((sx[0] * math.cos(tl) + sx[1] * math.sin(tl), -sx[0] * math.sin(tl) + sx[1] * math.cos(tl)))
    px, py = u, w / tilt
    along = -(px * s2[0] / np.hypot(*s2) + py * 0.25 * np.sign(1))
    perp = np.abs(py * 0.95 + px * 0.15)
    sh = 1 - 0.88 * ((along > 0) & (perp < 1.0)) * np.clip(along * 2, 0, 1)
    sh = blur(sh, 12)
    rg = np.array(P["ring"]) * (0.55 + 0.5 * prof)[..., None] * sh[..., None]
    back = w < 0
    A1 = (al * back)[..., None]
    a = a * (1 - A1) + rg * A1
    a = a * (1 - cov) + pl * cov
    A2 = (al * ~back)[..., None]
    a = a * (1 - A2) + rg * A2
    # two small moons
    for mx, my, mr, f in ((190, 160, 26, 1.0), (300, 92, 10, 0.8)):
        x, y = (xx - mx) / mr, (yy - my) / mr
        zz = np.sqrt(np.clip(1 - x * x - y * y, 0, 1))
        l = np.clip(x * sx[0] + y * sx[1] + zz * sx[2], 0, 1) * (1 + 0.12 * noise(S, S, 3, 3, 5))
        c = np.clip((1 - np.hypot(x, y)) * mr, 0, 1)[..., None]
        a = a * (1 - c) + (np.array(P["ring"]) * (0.9 * l + 0.04)[..., None] * f) * c
    g = np.clip((yy - 330) / 300, 0, 1)[..., None] ** 1.6 * 0.6
    a = a * (1 - g) + np.array(P["haze"]) * g
    # rock spires and ridges
    x = np.arange(S)
    for i, (y0, amp, sc, seed) in enumerate(((505, 46, 60, 1), (545, 52, 42, 2), (590, 44, 34, 3), (640, 20, 70, 4))):
        rn = np.random.default_rng(seed)
        h = blur(rn.standard_normal(S), sc, mode="wrap")
        h /= h.std()
        h2 = blur(rn.standard_normal(S), 6, mode="wrap")
        h2 /= h2.std()
        top = y0 - amp * np.abs(h) * 1.0 - h2 * 5
        for _ in range((5, 4, 2, 0)[i]):
            c = rn.uniform(40, S - 40)
            ww = rn.uniform(10, 26) * (1 + 0.4 * i)
            hh = rn.uniform(50, 120) * (1 - 0.08 * i)
            top = np.minimum(top, y0 + 10 - hh * np.clip(1 - np.abs((x - c) / ww) ** 1.5, 0, 1) ** 0.6 - h2 * 3)
        m = np.clip(yy - top[None] + 0.5, 0, 1)[..., None]
        c = np.array(P["land"][i], float)
        f = np.clip((yy - top[None]) / 90, 0, 1)[..., None] * (0.38 if i < 3 else 0)
        edge = np.exp(-np.clip(yy - top[None], 0, None) / 5)[..., None] * 0.35
        cc = c * (1 - f) + np.array(P["haze"]) * 0.7 * f + np.array(P["haze"]) * edge * (0.9 - 0.2 * i)
        a = a * (1 - m) + cc * m
        tp = top
    I = pic(a).resize((S * 2, S * 2))
    d = ImageDraw.Draw(I)
    # a landed ship with lights, and someone walking
    gx, gy = 236, int(tp[236]) + 6
    blk = tuple(int(v) for v in np.array(P["land"][3]) * 0.8)
    q = lambda *p: [((gx + a_) * 2, (gy + b_) * 2) for a_, b_ in p]
    d.polygon(q((-15, -16), (-9, -86), (0, -122), (9, -86), (15, -16)), fill=blk)
    d.polygon(q((-13, -44), (-32, -10), (-32, 4), (-12, -16)), fill=blk)
    d.polygon(q((13, -44), (32, -10), (32, 4), (12, -16)), fill=blk)
    d.polygon(q((-4, -20), (4, -20), (3, 2), (-3, 2)), fill=blk)
    for yb in (-88, -70, -52):
        d.ellipse(q((-3.4, yb - 3.4), (3.4, yb + 3.4)), fill=P["lit"])
    px_, py_ = 318, int(tp[318]) + 4
    d.ellipse([(px_ - 3.5) * 2, (py_ - 25) * 2, (px_ + 3.5) * 2, (py_ - 18) * 2], fill=blk)
    d.polygon([((px_ + a_) * 2, (py_ + b_) * 2) for a_, b_ in ((-4, -18), (4, -18), (5, -7), (4, 2), (1, 2), (0, -6), (-2, 2), (-5, 2), (-5, -8))], fill=blk)
    a = arr(I.resize((S, S), Image.LANCZOS))
    gl = np.exp(-((xx - gx) ** 2 + (yy - gy + 70) ** 2) / 1300)
    a += gl[..., None] * np.array(P["lit"]) * 0.35
    return paper(a)


def asleep(a):
    """The planet's lit side and its rings."""
    return quiet(a, 70, 0.36, 0, 560)
