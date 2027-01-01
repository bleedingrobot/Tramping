"""An astronaut adrift at the end of a loose line, with a whole world in the visor."""

from worlds.solid import *

LOOKS = {  # the clouds of space, the planet's edge, sunlight and the light from below
    "dawn": dict(space=((18, 10, 34), (150, 60, 130), (255, 150, 150)), air=(255, 170, 200), land=(120, 60, 110), key=(1.5, 1.2, 1.1), fill=(0.34, 0.2, 0.36)),
    "day": dict(space=((4, 18, 30), (20, 110, 130), (150, 226, 190)), air=(140, 244, 226), land=(22, 104, 112), key=(1.55, 1.48, 1.3), fill=(0.14, 0.34, 0.36)),
    "dusk": dict(space=((24, 6, 16), (150, 44, 40), (255, 166, 80)), air=(255, 170, 100), land=(130, 52, 40), key=(1.6, 1.16, 0.8), fill=(0.38, 0.17, 0.16)),
    "night": dict(space=((3, 5, 18), (32, 46, 130), (110, 150, 240)), air=(110, 186, 255), land=(20, 56, 110), key=(1.3, 1.34, 1.42), fill=(0.12, 0.2, 0.42)),
}


def suit(p):
    head = ball(p, (0, 1.16, 0.04), 0.44)
    collar = drum(p, (0, 0.72, 0), (0, 0.84, 0), 0.34, 0.05)
    body = soft(block(p, (0, 0.28, 0), (0.4, 0.46, 0.27), 0.2), egg(p, (0, -0.2, 0), (0.37, 0.3, 0.27)), 0.14)
    pack = block(p, (0, 0.5, -0.42), (0.38, 0.56, 0.2), 0.08)
    box = block(p, (0, 0.3, 0.32), (0.2, 0.13, 0.08), 0.03)
    limbs = []
    for pts, r in (
        (((-0.42, 0.56, 0), (-0.86, 0.5, 0.18), (-1.14, 0.88, 0.34)), (0.17, 0.155, 0.13)),
        (((0.42, 0.54, 0), (0.84, 0.22, 0.16), (1.2, 0.3, 0.44)), (0.17, 0.155, 0.13)),
        (((-0.2, -0.34, 0), (-0.44, -0.92, 0.3), (-0.5, -1.46, -0.06)), (0.215, 0.185, 0.16)),
        (((0.2, -0.34, 0), (0.42, -0.84, 0.42), (0.74, -1.3, 0.12)), (0.215, 0.185, 0.16)),
    ):
        limb = soft(rod(p, pts[0], pts[1], r[0], r[1]), rod(p, pts[1], pts[2], r[1], r[2]), 0.07)
        way = unit(np.array(pts[2]) - np.array(pts[1]))
        end = np.array(pts[2]) + way * 0.1
        cuff = drum(p, np.array(pts[2]) - way * 0.07, np.array(pts[2]) + way * 0.01, r[2] + 0.035)
        limbs += [
            limb,
            cuff,
            (
                np.minimum(rod(p, end, end + way * 0.15, 0.13, 0.1), rod(p, end, end + way * 0.08 + np.array((0, 0.13, 0.06)), 0.07, 0.05))
                if r[0] < 0.2
                else soft(ball(p, end, 0.16), ball(p, end + np.array((0.02, -0.03, 0.15)), 0.13), 0.1)
            ),
        ]
    return np.minimum.reduce([head, collar, body, pack, box] + limbs)


def sky(P, seed):
    n = np.clip(fbm(seed, 130, 90) * 0.5 + 0.3 - np.abs((yy - 300) - (xx - 466) * -0.5) / 620, 0, 1)
    a = np.zeros((S, S, 3)) + np.array(P["space"][0])
    a += n[..., None] * np.array(P["space"][1]) * 0.9 + (np.clip(n - 0.35, 0, 1) ** 1.6)[..., None] * np.array(P["space"][2]) * 1.3
    a *= (1 - 0.45 * np.clip(fbm(seed + 1, 60, 40) * 0.6, 0, 1))[..., None]
    return stars(a, 900, seed, 1, 230)


def draw(k):
    P = LOOKS[k]
    a = sky(P, 51)
    cx, cy, R = 560, 1500, 960
    D = np.hypot(xx - cx, yy - cy)
    swirl = np.clip(fbm(53, 120, 16), -1, 2)
    a = over(a, np.array(P["land"]), np.clip(R - D, 0, 1))
    inside = np.exp(-np.clip(R - D, 0, None) / 90) * (D < R)
    a += (inside * (0.5 + 0.4 * swirl.clip(0)))[..., None] * np.array(P["air"]) + (np.exp(-np.clip(D - R, 0, None) / 26) * (D >= R) * 0.75)[..., None] * np.array(P["air"])
    # the loose line, wandering off behind
    I, d = canvas(a)
    line = spline([(486, 372), (620, 476), (766, 452), (812, 350), (768, 250), (826, 160), (960, 120)], 30)
    d.line([tuple(q * K) for q in line], fill=tuple(int(v) for v in np.array(P["key"]) * 120), width=12, joint="curve")
    a = back(I)
    t = trace(suit, (-1.5, 0.9, 7.2), (0.0, 0.0, 0), (-0.75, 0.75, 0.55), zoom=0.36, at=(452, 340), roll=0.38, bottom=700, reach=11)
    p, n, v = t["p"], t["n"], t["d"]
    cloth = np.array((226, 226, 222.0)) * (1 + 0.05 * np.sin(p[:, 1] * 46 + 2 * np.sin(p[:, 0] * 9)))[:, None]
    for i, (c, s) in enumerate((((-0.86, 0.5, 0.18), 0.12), ((0.84, 0.22, 0.16), 0.12))):  # a band on each arm
        cloth[np.abs(length(p - np.array(c)) - 0.19) < 0.03] = (232, 108, 52)
    front = (np.abs(p[:, 0]) < 0.17) & (p[:, 2] > 0.36) & (np.abs(p[:, 1] - 0.3) < 0.1)
    cloth[front] = (120, 124, 130)
    c = cloth * (t["lit"][:, None] * np.array(P["key"]) * 0.82 + (0.2 + 0.6 * t["open"])[:, None] * np.array(P["fill"])) + (np.clip(-n[:, 1], 0, 1) * 0.35)[:, None] * np.array(P["air"]) * 0.7
    # the visor is a mirror: space above, the planet below and the sun as a star
    q = p - np.array((0, 1.16, 0.04))
    visor = (length(q) < 0.46) & (q[:, 2] > 0.13) & (np.abs(q[:, 0]) < 0.34) & (q[:, 1] > -0.25) & (q[:, 1] < 0.3)
    m = v - 2 * (v * n).sum(1)[:, None] * n
    world = np.clip((-0.05 - m[:, 1] + 0.06 * np.sin(m[:, 0] * 9)) * 9, 0, 1)[:, None]
    up = np.clip(m[:, 1], 0, 1)[:, None]
    gold = np.array((255, 196, 96.0))
    see = (1 - world) * (np.array(P["space"][0]) + np.array(P["space"][1]) * (1 - up) * 0.9) + world * (np.array(P["air"]) * 0.75 + 20)
    edge = np.exp(-(((-0.05 - m[:, 1]) * 9) ** 2))[:, None]
    see = see * 0.72 + gold * 0.16 + edge * np.array(P["air"]) * 0.7
    see += (np.clip(m @ unit((-0.75, 0.75, 0.55)), 0, 1) ** 60)[:, None] * 255
    c[visor] = see[visor]
    a, cover = lay(a, t, c)
    lamp = blur(spread(t, front & (np.abs((p[:, 0] * 13) % 1 - 0.5) < 0.2) & (np.abs(p[:, 1] - 0.33) < 0.022)), 0.6)
    a += (lamp + blur(lamp, 4) * 2)[..., None] * np.array((255, 120, 80))
    return paper(a * (1 - 0.8 * np.clip((yy - 604) / 90, 0, 1))[..., None])


def asleep(a):
    """The sunlit side of the suit, and the edge of the world."""
    return quiet(a, 110, 0.34, 0, 620)
