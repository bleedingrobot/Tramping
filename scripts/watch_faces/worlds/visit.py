"""A flying saucer over the bush, two visitors, a hut, and a sheep on its way up."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(
        sky=((60, 60, 120), (196, 120, 150), (255, 204, 170)),
        beam=(255, 246, 200),
        hills=((158, 100, 130), (98, 58, 98), (40, 22, 50)),
        hull=((214, 170, 180), (60, 36, 66)),
        lt=(255, 246, 190),
        stars=40,
    ),
    "day": dict(
        sky=((24, 84, 120), (70, 146, 160), (190, 214, 180)), beam=(244, 255, 190), hills=((66, 128, 122), (32, 84, 84), (8, 36, 40)), hull=((206, 220, 220), (34, 58, 68)), lt=(244, 255, 190), stars=0
    ),
    "dusk": dict(
        sky=((16, 8, 40), (70, 26, 92), (208, 84, 110)), beam=(255, 224, 160), hills=((110, 44, 92), (62, 24, 68), (20, 8, 30)), hull=((190, 130, 150), (36, 16, 50)), lt=(255, 232, 150), stars=220
    ),
    "night": dict(
        sky=((4, 8, 22), (10, 30, 46), (26, 74, 76)), beam=(150, 255, 190), hills=((14, 50, 54), (8, 30, 36), (3, 13, 17)), hull=((96, 124, 132), (14, 24, 32)), lt=(170, 255, 200), stars=220
    ),
}


def draw(k):
    P = LOOKS[k]
    a = grad([0, 0.5, 1], P["sky"], yy / 600)
    a = stars(a, 600, 9, 0.6, P["stars"])
    mw = np.exp(-((((xx * 0.5 + yy * 0.9) - 420) / 130) ** 2)) * np.clip(1 + 0.5 * fbm(3, 50, 40), 0, 2)
    a += mw[..., None] * np.array(P["hills"][0]) * 0.5
    x = np.arange(S)
    r = np.random.default_rng(3)
    ux, uy = 466, 188

    def ridge(y0, am, sd, c, tr, f):
        nonlocal a
        q = np.random.default_rng(sd)
        h = sum(blur(q.standard_normal(S), s, mode="wrap") * s**0.5 * w for s, w in ((90, 1.0), (30, 0.6), (9, 0.25)))
        h /= h.std()
        t = y0 - am * h
        if tr:
            for _ in range(tr):
                c0 = q.uniform(0, S)
                hh = q.uniform(18, 46) * f
                ww = hh * 0.24
                if abs(c0 - 466) < 118 and f > 1:
                    continue
                dx = np.abs(x - c0)
                tt = 1 - dx / ww
                t = np.where(dx < ww, np.minimum(t, np.interp(c0, x, t) - hh * np.clip(tt, 0, 1) + ((tt * 7) % 1) * hh * 0.06), t)
        a = over(a, c, np.clip(yy - t[None] + 0.5, 0, 1))
        a = over(a, np.array(P["sky"][2]) * 0.8, np.clip((yy - t[None]) / 80, 0, 1) * 0.35 * (f < 1.2) * (yy > t[None]))
        return t

    ridge(452, 26, 51, P["hills"][0], 0, 0.8)
    ridge(512, 16, 52, P["hills"][1], 120, 1.0)
    gy = 590
    t3 = ridge(606, 7, 53, P["hills"][2], 60, 1.5)
    w0, w1 = 36, 150
    f = np.clip((yy - uy - 26) / (gy - uy - 26), 0, 1)
    half = w0 + (w1 - w0) * f
    e = np.clip((half - np.abs(xx - ux)) / (5 + 12 * f), 0, 1) * (yy > uy + 20) * (yy < gy + 30 * np.sqrt(np.clip(1 - ((xx - ux) / w1) ** 2, 0, 1)))
    mist = 1 + 0.20 * noise(S, S, 60, 16, 8) + 0.1 * fbm(4, 40, 40)
    b = e * (0.62 - 0.30 * f) * mist
    a += b[..., None] * (np.array(P["beam"]) * 0.9 if P["stars"] > 100 else (np.array(P["beam"]) - a).clip(0) * 0.85)
    pool = np.exp(-((((xx - ux) / 165) ** 2 + ((yy - gy - 10) / 26) ** 2) ** 1.5))
    a += pool[..., None] * np.array(P["beam"]) * 0.5
    a += np.exp(-np.hypot((xx - ux) / 190, (yy - uy) / 90))[..., None] * np.array(P["beam"]) * (0.36 if P["stars"] > 100 else 0.12)
    I, d = canvas(a)
    ink = tuple(int(v) for v in np.array(P["hills"][2]) * 0.55)
    q = lambda X, Y, *p: [((X + u) * K, (Y + v) * K) for u, v in p]
    # a small hut at the edge of the light, its door open
    hx, hy = 694, 602
    d.polygon(q(hx, hy, (-44, 0), (-44, -34), (-54, -32), (-10, -62), (50, -34), (42, -34), (42, 4)), fill=ink)
    d.rectangle(q(hx, hy, (18, -74), (26, -44)), fill=ink)
    d.rectangle(q(hx, hy, (-30, -28), (-16, 0)), fill=(255, 210, 120))
    d.rectangle(q(hx, hy, (2, -26), (20, -12)), fill=(255, 210, 120))
    # a sheep on its way up
    sx, sy = 452, 402
    for u, v, z in ((-16, 0, 13), (-4, -6, 15), (10, -4, 14), (18, 3, 11), (2, 6, 14), (-10, 7, 11)):
        d.ellipse(q(sx, sy, (u - z, v - z), (u + z, v + z)), fill=(246, 244, 236))
    d.ellipse(q(sx, sy, (-42, -12), (-22, 6)), fill=ink)
    d.ellipse(q(sx, sy, (-26, -14), (-16, -7)), fill=ink)
    for u, v in ((-12, 30), (-3, 33), (12, 31), (20, 27)):
        d.line(q(sx, sy, (u * 0.8, 14), (u + 3, v)), fill=ink, width=4 * K)
    # two visitors, tall and thin
    for X, Y, s in ((532, 610, 1.0), (570, 606, 0.8)):
        d.ellipse(q(X, Y, (-15 * s, -98 * s), (15 * s, -66 * s)), fill=ink)
        d.polygon(q(X, Y, (-12 * s, -74 * s), (0, -55 * s), (12 * s, -74 * s)), fill=ink)
        d.polygon(
            q(X, Y, (-3 * s, -60 * s), (3 * s, -60 * s), (8 * s, -44 * s), (6 * s, -24 * s), (8 * s, 2), (3 * s, 2), (0, -20 * s), (-3 * s, 2), (-8 * s, 2), (-6 * s, -24 * s), (-8 * s, -44 * s)),
            fill=ink,
        )
        tube(d, [(X - 6 * s, Y - 46 * s), (X - 15 * s, Y - 32 * s), (X - (14 if s < 1 else 22) * s, Y - (14 if s < 1 else 52) * s)], [4 * s, 3 * s, 2.4 * s], ink)
        tube(d, [(X + 6 * s, Y - 46 * s), (X + 14 * s, Y - 30 * s), (X + 12 * s, Y - 12 * s)], [4 * s, 3 * s, 2.4 * s], ink)
        for e_ in (-1, 1):
            d.ellipse(q(X, Y, (e_ * 7 * s - 4 * s, -85 * s), (e_ * 7 * s + 4 * s, -77 * s)), fill=P["lt"])
    a = back(I)
    # the saucer: a lens with a dome, lit from below
    U, V = (xx - ux) / 196, (yy - uy)
    rim = 8 * (1 - U**2).clip(0)
    up = -46 * (1 - U**2).clip(0) ** 0.72
    dn = 30 * (1 - U**2).clip(0) ** 0.62
    dome = -46 - 52 * np.sqrt(np.clip(1 - ((xx - ux) / 76) ** 2, 0, 1)) + 14
    dm = np.clip(V - dome + 0.5, 0, 1) * (V < -20) * (np.abs(xx - ux) < 76)
    gls = np.exp(-(((xx - ux + 30) / 16) ** 2 + ((V + 72) / 12) ** 2))
    a = (
        a * (1 - dm[..., None] * 0.85)
        + dm[..., None] * 0.85 * (np.array(P["beam"]) * (0.30 + 0.30 * np.clip((V + 98) / 60, 0, 1))[..., None] + np.array(P["hull"][0]) * 0.2)
        + gls[..., None] * 120 * dm[..., None]
    )
    bd = np.clip(V - up + 0.5, 0, 1) * np.clip(dn - V + 0.5, 0, 1) * (np.abs(U) < 1)
    f = np.clip((V + 46) / 76, 0, 1)
    c = grad([0, 0.45, 0.56, 0.62, 1], [np.array(P["hull"][0]) * 1.25, np.array(P["hull"][0]) * 0.5, np.array(P["hull"][0]) * 1.5, np.array(P["hull"][1]), np.array(P["hull"][1]) * 1.6], f)
    c = c * (1 + 0.35 * np.exp(-(((U + 0.42) / 0.22) ** 2)) * (V < 0) - 0.35 * U * (V < 0))[..., None]
    a = a * (1 - bd[..., None]) + c * bd[..., None]
    L = np.zeros((S, S))
    for i in range(13):
        an = math.pi * (i + 0.5) / 13
        px, py = ux - 178 * math.cos(an), uy + 4 + 11 * math.sin(an)
        L += np.clip((1 - np.hypot((xx - px) / (3 + 5 * math.sin(an)), (yy - py) / 4.6)) * 3, 0, 1)
    a = over(a, (255, 255, 240), np.clip(L, 0, 1))
    a += blur(L, 7)[..., None] * np.array(P["lt"]) * 1.0
    hole = np.clip((1 - np.hypot((xx - ux) / 44, (V - 25) / 7)) * 4, 0, 1)
    a = over(a, np.array(P["beam"]) * 0.4 + 150, hole)
    a += blur(hole, 10)[..., None] * np.array(P["beam"]) * 0.7
    g = np.clip((yy - 624) / 60, 0, 1)
    a = over(a, np.array(P["hills"][2]) * 0.8, g * 0.95)
    return paper(a)


def asleep(a):
    """The saucer's lights, its beam and the sheep."""
    near = np.clip((40 + (yy - 188).clip(0) * 0.30 + 110 * np.exp(-(((yy - 190) / 40) ** 2)) - np.abs(xx - 466)) / 14, 0, 1)
    return quiet(a, 70, 0.36, 90, 612) * near[..., None]
