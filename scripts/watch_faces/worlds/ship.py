"""A starship with a turning ring, above a planet as its sun comes up. The ship is traced from simple solid shapes."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(atm=(255, 140, 190), land=(84, 36, 84), sun=(255, 232, 220), key=np.array((1.0, 0.80, 0.78)), fill=np.array((0.34, 0.22, 0.44)), eng=(255, 150, 210), neb=(110, 40, 120)),
    "day": dict(atm=(110, 240, 200), land=(16, 80, 76), sun=(255, 250, 214), key=np.array((1.0, 0.97, 0.86)), fill=np.array((0.18, 0.36, 0.36)), eng=(140, 255, 220), neb=(16, 80, 90)),
    "dusk": dict(atm=(255, 150, 90), land=(96, 40, 40), sun=(255, 226, 170), key=np.array((1.0, 0.76, 0.52)), fill=np.array((0.36, 0.20, 0.30)), eng=(255, 170, 90), neb=(120, 30, 80)),
    "night": dict(atm=(96, 186, 255), land=(18, 52, 96), sun=(255, 244, 220), key=np.array((1.0, 0.94, 0.84)), fill=np.array((0.16, 0.28, 0.46)), eng=(120, 210, 255), neb=(36, 40, 120)),
}


def sdf(p):
    x, y, z = p[:, 0], p[:, 1], p[:, 2]  # z runs along the ship, nose at +
    box = lambda c, b, r=0.02: (lambda q: np.linalg.norm(np.maximum(q, 0), axis=1) + np.minimum(q.max(1), 0) - r)(np.abs(p - np.array(c)) - np.array(b))
    cyl = lambda cx, cy, r, z0, z1: (lambda a, b: np.minimum(np.maximum(a, b), 0) + np.hypot(np.maximum(a, 0), np.maximum(b, 0)))(
        np.hypot(x - cx, y - cy) - r, np.abs(z - (z0 + z1) / 2) - (z1 - z0) / 2
    )
    spine = cyl(0, 0, 0.16, -3.2, 2.4)
    cone = np.maximum(np.hypot(x, y) - 0.34 * np.clip((3.7 - z) / 1.5, 0, 1) ** 0.7, np.maximum(2.2 - z, z - 3.7)) * 0.7
    R = np.hypot(x, y)
    ring = np.hypot(np.maximum(np.abs(R - 1.55) - 0.12, 0), np.maximum(np.abs(z - 0.75) - 0.24, 0)) - 0.05
    an = np.arctan2(y, x)
    s = np.round(an / (np.pi / 2)) * (np.pi / 2)
    u = x * np.cos(s) + y * np.sin(s)
    v = -x * np.sin(s) + y * np.cos(s)
    spoke = np.maximum(np.hypot(v, z - 0.75) - 0.06, np.abs(u - 0.8) - 0.8)
    o = np.minimum.reduce(
        [
            spine,
            cone,
            ring,
            spoke,
            box((0, 0, -2.6), (0.42, 0.42, 0.62)),
            box((0, 0.34, 1.75), (0.15, 0.16, 0.42)),
            box((0, 0, -1.0), (0.27, 0.27, 0.55)),
            box((0, 0, -0.25), (0.06, 0.95, 0.035)),
            box((0.0, 0, -1.6), (1.5, 0.02, 0.26)),
        ]
    )
    for a_, b_ in ((0.25, 0.25), (-0.25, 0.25), (0.25, -0.25), (-0.25, -0.25)):
        o = np.minimum(o, np.maximum(np.hypot(x - a_, y - b_) - (0.13 + 0.13 * np.clip((-3.2 - z) / 0.5, 0, 1)), np.maximum(-3.75 - z, z + 3.1)) * 0.8)
    return o


def draw(k):
    P = LOOKS[k]
    a = np.zeros((S, S, 3)) + np.array((3, 4, 10))
    n = np.clip(fbm(7, 130, 90) * 0.5 + 0.15, 0, 1) ** 2
    a += n[..., None] * np.array(P["neb"]) * 0.9
    a = stars(a, 900, 5, 1, 240)
    cx, cy, R = 300, 1420, 900
    D = np.hypot(xx - cx, yy - cy)
    m = np.clip(R - D, 0, 1)
    sunx = 640
    lit = np.exp(-(((xx - sunx) / 330) ** 2))
    surf = np.array(P["land"]) * (0.35 + 1.5 * lit * np.exp(-np.clip(R - D, 0, None) / 80))[..., None] + (np.clip(fbm(12, 120, 14), 0, 2) * lit * np.exp(-np.clip(R - D, 0, None) / 110) * 70)[
        ..., None
    ] * np.array(P["key"])
    a = a * (1 - m[..., None]) + surf * m[..., None]
    a += ((np.exp(-np.abs(D - R) / 9) * 1.15 + np.exp(-np.clip(D - R, 0, None) / 34) * 0.5 * (D > R) + np.exp(-np.clip(R - D, 0, None) / 50) * 0.45 * (D < R)) * (0.12 + 0.95 * lit))[
        ..., None
    ] * np.array(P["atm"])
    sy = cy - math.sqrt(R * R - (sunx - cx) ** 2)
    ds = np.hypot(xx - sunx, yy - sy)
    a += (np.exp(-((ds / 15) ** 2)) * 1.6 + np.exp(-ds / 46) * 0.55 + np.exp(-np.abs(yy - sy) / 2.2 - np.abs(xx - sunx) / 170) * 0.6)[..., None] * np.array(P["sun"])
    # the ship, traced by marching out along each line of sight
    N = S
    ey = np.array((-5.2, 2.7, 8.2))
    tg = np.array((0.25, -0.35, 0.1))
    f = tg - ey
    dist = np.linalg.norm(f)
    f /= dist
    roll = np.array((0.16, 1, 0.0))
    r = np.cross(f, roll)
    r /= np.linalg.norm(r)
    u = np.cross(r, f)
    xs = (xx - 466) / 466 * 0.475
    ys = -(yy - 300) / 466 * 0.475
    dr = f + xs[..., None] * r + ys[..., None] * u
    dr /= np.linalg.norm(dr, axis=-1, keepdims=True)
    sel = (yy < 640).ravel()
    dd = dr.reshape(-1, 3)
    T = np.full(N * N, 4.0)
    act = np.where(sel)[0]
    hit = np.zeros(N * N, bool)
    for _ in range(110):
        q = sdf(ey + dd[act] * T[act][:, None])
        T[act] += q * 0.95
        h = q < 0.004
        hit[act[h]] = True
        act = act[~h & (T[act] < 18)]
        if not len(act):
            break
    j = np.where(hit)[0]
    p = ey + dd[j] * T[j][:, None]
    e = 0.006
    nr = np.stack([sdf(p + np.eye(3)[i] * e) - sdf(p - np.eye(3)[i] * e) for i in range(3)], 1)
    nr /= np.linalg.norm(nr, axis=1, keepdims=True) + 1e-9
    Ld = np.array((0.72, 0.52, 0.10))
    Ld /= np.linalg.norm(Ld)
    lam = np.clip(nr @ Ld, 0, 1)
    sh = np.ones(len(j))
    t = np.full(len(j), 0.05)
    for _ in range(26):
        q = sdf(p + nr * 0.02 + Ld * t[:, None])
        sh = np.minimum(sh, np.clip(q * 14 / t, 0, 1))
        t += np.clip(q, 0.03, 0.4)
    ao = np.clip(sdf(p + nr * 0.14) / 0.14, 0, 1)
    g = np.random.default_rng(4)
    cell = (np.floor(p[:, 2] * 9).astype(int) * 73 + np.floor(np.arctan2(p[:, 1], p[:, 0]) * 5).astype(int) * 131) % 997
    pan = g.random(997)[cell]
    lines = np.abs((p[:, 2] * 9) % 1 - 0.5) > 0.45
    alb = np.where(pan > 0.86, 0.34, 0.55 + 0.16 * pan) * (1 - 0.35 * lines)
    below = np.clip(-nr @ u, 0, 1)
    rim = np.clip(1 + (nr * dd[j]).sum(1), 0, 1) ** 3
    c = alb[:, None] * (lam * sh)[:, None] * P["key"] * 1.75 + alb[:, None] * (0.22 + 0.55 * ao)[:, None] * P["fill"] * (0.55 + 0.9 * below)[:, None] + rim[:, None] * P["fill"] * 0.7
    w = g.random(6000)
    RR = np.hypot(p[:, 0], p[:, 1])
    onring = (RR > 1.3) & (np.abs(np.abs(nr[:, 2])) > 0.6)
    ci = np.floor((np.arctan2(p[:, 1], p[:, 0]) / (2 * np.pi) + 0.5) * 120).astype(int)
    mid = np.abs(RR - 1.55) < 0.035
    wd = onring & mid & (w[ci] > 0.3) & (((np.arctan2(p[:, 1], p[:, 0]) / (2 * np.pi) + 0.5) * 120) % 1 < 0.55)
    ro = (RR > 1.66) & (np.abs(nr[:, 2]) < 0.5)
    wd |= ro & (np.abs(np.abs(p[:, 2] - 0.75) - 0.09) < 0.022) & (w[ci + 200] > 0.35) & (((np.arctan2(p[:, 1], p[:, 0]) / (2 * np.pi) + 0.5) * 120) % 1 < 0.55)
    br = (p[:, 2] > 1.3) & (RR < 0.6) & (np.abs((p[:, 2] * 16) % 1 - 0.5) < 0.27) & (np.abs(p[:, 1] - 0.36) < 0.028) & (np.abs(nr[:, 0]) > 0.5)
    wd |= br
    sp = (
        (RR < 0.5)
        & (p[:, 2] < 1.3)
        & (p[:, 2] > -3.1)
        & (np.abs((p[:, 2] * 12) % 1 - 0.5) < 0.16)
        & (np.abs(p[:, 1] - 0.08) < 0.02)
        & (np.abs(nr[:, 0]) > 0.5)
        & (w[(np.floor(p[:, 2] * 12).astype(int) + 900)] > 0.4)
    )
    wd |= sp
    col = np.clip(c * 235, 0, 255)
    lay = np.zeros((N * N, 3))
    lay[j] = col
    li = np.zeros(N * N)
    li[j] = wd
    M = hit.reshape(N, N).astype(float)
    M = blur(M, 0.7)
    M = np.clip((M - 0.3) / 0.4, 0, 1)
    lay = lay.reshape(N, N, 3)
    b = blur(hit.reshape(N, N).astype(float), 0.6) + 1e-6
    lay = np.stack([blur(lay[..., i], 0.6) / b for i in range(3)], -1)
    a = a * (1 - M[..., None]) + lay * M[..., None]
    li = blur(li.reshape(N, N), 0.6)
    a += (li * 1.2 + blur(li, 4) * 1.1)[..., None] * np.array((255, 222, 150))
    for a_, b_ in ((0.25, 0.25), (-0.25, 0.25), (0.25, -0.25), (-0.25, -0.25)):
        pr = lambda q: (lambda v: (466 + (v @ r) / (v @ f) / 0.475 * 466, 300 - (v @ u) / (v @ f) / 0.475 * 466))(np.array(q) - ey)
        x0, y0 = pr((a_, b_, -3.75))
        x1, y1 = pr((a_, b_, -6.3))
        L = np.hypot(x1 - x0, y1 - y0)
        ux, uy = (x1 - x0) / L, (y1 - y0) / L
        s = (xx - x0) * ux + (yy - y0) * uy
        t = -(xx - x0) * uy + (yy - y0) * ux
        fl = (s > 0) * np.exp(-np.clip(s, 0, None) / (L * 0.42)) * np.exp(-((t / (7 + s * 0.035)) ** 2))
        ho = np.exp(-((xx - x0) ** 2 + (yy - y0) ** 2) / 190)
        a += ((fl * 0.75 + ho * 0.6) * (1 - M * 0.75))[..., None] * np.array(P["eng"]) + (ho**2 * 0.5 * (1 - M * 0.75))[..., None] * 255
    g_ = np.clip((yy - 620) / 90, 0, 1)
    a = a * (1 - 0.72 * g_)[..., None]
    return paper(a)


def asleep(a):
    """The lit edge of the planet and the ship's windows."""
    return quiet(a, 90, 0.42, 0, 700)
