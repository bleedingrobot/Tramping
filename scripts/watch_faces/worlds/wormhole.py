"""A wormhole: a ball of somewhere else, hanging among the stars, with a small ship on its way in. Through it is a sunny
sea on another world, bent round by the same rule as a real wormhole's light would be, near enough."""

from worlds.lib import *

LOOKS = {  # space on this side, its clouds, and on the other side the sky, its glow, the sea and the islands
    "dawn": dict(
        space=((16, 8, 30), (130, 50, 130), (80, 60, 160)), sky=((120, 150, 220), (255, 190, 180), (255, 236, 200)), sea=((240, 160, 170), (90, 60, 120)), land=(110, 64, 112), rim=(255, 200, 220)
    ),
    "day": dict(
        space=((3, 14, 24), (16, 90, 110), (30, 60, 130)), sky=((40, 140, 214), (140, 220, 240), (250, 250, 220)), sea=((90, 220, 210), (10, 90, 130)), land=(30, 100, 84), rim=(190, 250, 240)
    ),
    "dusk": dict(space=((20, 6, 18), (150, 40, 60), (90, 30, 110)), sky=((110, 50, 130), (255, 120, 90), (255, 220, 130)), sea=((255, 150, 90), (90, 30, 80)), land=(70, 22, 62), rim=(255, 200, 140)),
    "night": dict(space=((3, 4, 16), (36, 40, 130), (20, 80, 130)), sky=((36, 60, 150), (120, 130, 230), (230, 210, 255)), sea=((130, 160, 240), (24, 30, 90)), land=(22, 26, 74), rim=(170, 210, 255)),
}
X, Y, R = 466, 312, 196


def here(P):
    """Space on this side, drawn wide so that it can be bent."""
    a = np.zeros((S, S, 3)) + np.array(P["space"][0])
    one, two = (np.clip(fbm(s, 120, 80) * 0.55 + 0.15, 0, 1) ** 1.5 for s in (71, 72))
    a += one[..., None] * np.array(P["space"][1]) * 1.1 + two[..., None] * np.array(P["space"][2])
    a *= (1 - 0.5 * np.clip(fbm(73, 50, 30) * 0.7, 0, 1))[..., None]
    return stars(a, 1500, 74, 1, 250)


def there(P, u, v):
    """The other side, looking u across and v down, in radians."""
    w = np.clip(0.5 + v / 0.9, 0, 1)
    a = np.stack([np.interp(w, [0, 0.36, 0.5], [c[i] for c in P["sky"]]) for i in range(3)], -1)
    n = lambda seed, s: map_coordinates(fbm(seed, s, s * 0.35), [(v * 420) % S, (u * 420) % S], order=1, mode="wrap")
    cloud = np.clip(n(75, 70) * 0.7 - 0.05, 0, 1) * np.clip(-v * 5, 0, 1)
    a = over(a, (255, 255, 250), cloud * 0.75)
    for su, sv, s in ((0.25, -0.24, 0.085), (0.40, -0.33, 0.03)):
        d = np.hypot(u - su, v - sv)
        a += (np.exp(-d / 0.16) * 0.35)[..., None] * 255
        a = over(a, (255, 253, 240), np.clip((s - d) * 220, 0, 1))
    far = np.clip(v / 0.7, 0, 1)
    sea = np.array(P["sea"][0]) * (1 - far[..., None] ** 0.6) + np.array(P["sea"][1]) * far[..., None] ** 0.6
    ripple = np.sin(1 / (np.abs(v) + 0.02) * 9 + 3 * np.sin(u * 21)) * 0.5 + n(76, 12) * 0.4
    sea = sea + (np.exp(-(((u - 0.25) / (0.05 + np.abs(v) * 0.5)) ** 2)) * np.clip(ripple, 0, 1))[..., None] * 150
    a = np.where((v > 0)[..., None], sea, a)
    for c, w_, h in ((-0.42, 0.20, 0.17), (-0.16, 0.10, 0.26), (0.02, 0.07, 0.12), (0.74, 0.18, 0.14)):
        t = np.clip(1 - np.abs((u - c) / w_), 0, 1)
        top = -h * (t**0.55) * (1 + 0.05 * np.sin(u * 90) + 0.04 * np.sin(u * 47 + 1))
        m = np.clip((v - top) * 260, 0, 1) * (v < 0.006) * (t > 0)
        a = over(a, np.array(P["land"]) * 0.8 + np.array(P["sky"][2]) * 0.16, m)
        m = np.clip(0.5 - (v + top * 0.5) * 30, 0, 1) * (v >= 0.006) * np.clip((-top * 0.6 - v) * 90, 0, 1)
        a = over(a, np.array(P["land"]), m * 0.4)
    return a


def draw(k):
    P = LOOKS[k]
    space = here(P)
    dx, dy = xx - X, yy - Y
    d = np.hypot(dx, dy) + 1e-6
    # outside, things are pushed away from the ball, and wrapped right round at its edge
    pull = d - R * 0.98 * (R / d) ** 2.2
    a = np.stack([map_coordinates(space[..., i], [(Y + dy / d * pull * 0.9) % (S - 1), (X + dx / d * pull * 0.9) % (S - 1)], order=1, mode="wrap") for i in range(3)], -1)
    q = np.clip(d / R, 0, 0.9999)
    turn = np.arcsin(q) * 0.52 + q**9 * 1.3
    inner = there(P, dx / d * turn, dy / d * turn + 0.06)
    inner *= (1 - 0.62 * q**7)[..., None]
    m = np.clip(R - d, 0, 1)
    a = over(a, (0, 0, 0), np.exp(-np.abs(d - R) / 16) * (d > R) * 0.4)
    a = a * (1 - m[..., None]) + inner * m[..., None]
    rim = np.array(P["rim"], float)
    a += (np.exp(-(((d - R) / 2.4) ** 2)) * 0.95 + np.exp(-np.abs(d - R) / 20) * 0.34 + np.exp(-np.clip(d - R, 0, None) / 90) * 0.20 * (d > R))[..., None] * rim
    a += (np.exp(-(((d - R * 1.13) / 1.5) ** 2)) * 0.25)[..., None] * rim
    # the ship, its engine burning
    sx, sy, t = 690, 520, math.radians(-138)
    for i, s in ((70, 0.5), (26, 0.9)):
        u = -((xx - sx) * math.cos(t) + (yy - sy) * math.sin(t))
        v = -(xx - sx) * math.sin(t) + (yy - sy) * math.cos(t)
        a += ((u > 18) * np.exp(-(u - 18).clip(0) / i) * np.exp(-((v / (3 + u.clip(0) * 0.03)) ** 2)) * s)[..., None] * (rim * 0.5 + 120)
    I, d_ = canvas(a)
    hull = put([(34, 0), (14, -6), (-6, -7), (-20, -22), (-25, -21), (-20, -6), (-24, 0), (-20, 6), (-25, 21), (-20, 22), (-6, 7), (14, 6)], sx, sy, 1.0, t)
    fill(d_, hull, tuple(int(v) for v in np.array(P["space"][1]) * 0.25 + 12))
    top = put([(34, 0), (14, -6), (-6, -7), (-20, -22), (-25, -21), (-20, -6), (-24, 0)], sx, sy, 1.0, t)
    fill(d_, top, tuple(int(v) for v in rim * 0.62))
    a = back(I)
    return paper(a * (1 - 0.82 * np.clip((yy - 606) / 84, 0, 1))[..., None])


def asleep(a):
    """The edge of the ball, and a little of what is inside."""
    return quiet(a, 130, 0.30, 0, 560) * np.clip((R + 12 - np.hypot(xx - X, yy - Y)) / 12, 0, 1)[..., None]
