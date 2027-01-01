"""A giant robot, long asleep in the hills, mossy and covered in birds, with someone holding up a light to it."""

from worlds.solid import *

LOOKS = {  # the sky, haze, sunlight, the light from the sky, the hills, and the robot's eyes
    "dawn": dict(
        sky=((96, 100, 160), (230, 160, 170), (255, 224, 190)),
        haze=(255, 206, 190),
        key=(1.5, 1.02, 0.84),
        fill=(0.44, 0.38, 0.56),
        hills=((214, 150, 164), (150, 96, 130), (52, 30, 60)),
        eyes=(150, 240, 255),
        light=(-0.8, 0.35, 0.35),
        stars=0,
    ),
    "day": dict(
        sky=((44, 120, 160), (124, 190, 200), (238, 236, 200)),
        haze=(226, 236, 210),
        key=(1.35, 1.26, 1.0),
        fill=(0.34, 0.46, 0.52),
        hills=((134, 184, 166), (70, 126, 112), (16, 46, 44)),
        eyes=(160, 250, 240),
        light=(-0.5, 0.8, 0.5),
        stars=0,
    ),
    "dusk": dict(
        sky=((52, 24, 80), (196, 74, 92), (255, 176, 96)),
        haze=(255, 150, 96),
        key=(1.6, 0.78, 0.42),
        fill=(0.36, 0.2, 0.38),
        hills=((196, 84, 92), (110, 40, 78), (32, 12, 36)),
        eyes=(255, 226, 130),
        light=(0.85, 0.3, 0.25),
        stars=60,
    ),
    "night": dict(
        sky=((4, 10, 30), (16, 46, 80), (60, 112, 130)),
        haze=(60, 116, 136),
        key=(0.5, 0.74, 0.92),
        fill=(0.08, 0.15, 0.24),
        hills=((34, 78, 98), (16, 42, 62), (4, 12, 22)),
        eyes=(130, 246, 255),
        light=(0.6, 0.7, 0.3),
        stars=260,
    ),
}


def robot(p):
    x, y, z = p.T
    m = np.stack([np.abs(x), y, z], 1)  # the same on both sides
    head = soft(block(p, (0, 2.62, 0.08), (0.52, 0.36, 0.44), 0.2), egg(p, (0, 2.86, 0.04), (0.5, 0.3, 0.44)), 0.1)
    face = block(p, (0, 2.6, 0.5), (0.4, 0.2, 0.1), 0.09)
    head = np.maximum(head, -face)
    ears = drum(m, (0.5, 2.62, 0.05), (0.64, 2.62, 0.05), 0.17)
    wire = np.minimum(rod(p, (0.3, 3.05, 0), (0.42, 3.5, -0.05), 0.022), ball(p, (0.42, 3.52, -0.05), 0.06))
    neck = drum(p, (0, 2.0, 0), (0, 2.4, 0), 0.2)
    body = soft(block(p, (0, 1.35, 0), (0.86, 0.66, 0.56), 0.26), block(p, (0, 0.45, 0), (0.6, 0.5, 0.44), 0.22), 0.25)
    plate = np.maximum(body - 0.035, -(block(p, (0, 1.42, 0.6), (0.44, 0.3, 0.5), 0.1)))
    dial = drum(p, (0, 1.42, 0.5), (0, 1.42, 0.6), 0.2)
    shoulder = ball(m, (1.12, 1.68, 0), 0.34)
    left = np.stack([-x, y, z], 1)
    arm = np.minimum.reduce([rod(left, (1.18, 1.6, 0), (1.42, 0.72, 0.1), 0.17, 0.15), ball(left, (1.44, 0.66, 0.1), 0.22), rod(left, (1.44, 0.6, 0.12), (1.4, -0.3, 0.5), 0.2, 0.25)])
    other = np.minimum.reduce([rod(p, (1.18, 1.6, 0), (1.46, 0.8, 0.2), 0.17, 0.15), ball(p, (1.48, 0.74, 0.2), 0.22), rod(p, (1.48, 0.7, 0.24), (1.3, 0.12, 1.0), 0.2, 0.24)])
    hand = np.minimum.reduce([egg(p, (1.24, 0.02, 1.16), (0.26, 0.12, 0.26))] + [rod(p, (1.24 + q, 0.02, 1.3), (1.2 + q * 1.5, -0.02, 1.62), 0.065, 0.05) for q in (-0.17, 0, 0.17)])
    return np.minimum.reduce([head, ears, wire, neck, plate, dial, shoulder, arm, other, hand])


def draw(k):
    P = LOOKS[k]
    haze = np.array(P["haze"], float)
    a = grad([0, 0.55, 1], P["sky"], yy / 600)
    a = stars(a, 600, 41, 0.6, P["stars"])
    cloud = np.clip(fbm(42, 130, 34) * 0.55 - 0.05, 0, 1) * np.clip((yy - 40) / 200, 0, 1)
    a = over(a, haze, cloud * 0.55)
    x = np.arange(S)

    def ridge(y0, tall, seed, colour, mist):
        nonlocal a
        r = np.random.default_rng(seed)
        h = sum(blur(r.standard_normal(S), s, mode="wrap") * s**0.5 * w for s, w in ((90, 1.0), (34, 0.5), (10, 0.18)))
        top = y0 - tall * h / h.std()
        a = over(a, colour, np.clip(yy - top[None] + 0.5, 0, 1))
        a = over(a, haze, np.clip((yy - top[None]) / 120, 0, 1) * (yy > top[None]) * mist)
        return top

    ridge(430, 34, 43, np.array(P["hills"][0]) * 0.6 + haze * 0.4, 0.6)
    t = trace(robot, (-1.3, 1.5, 9.4), (0.06, 1.42, 0), P["light"], zoom=0.292, at=(452, 372), bottom=640, reach=14)
    p, n = t["p"], t["n"]
    rust = np.clip(map_coordinates(fbm(44, 16, 26), [(p[:, 1] * 190 + p[:, 2] * 60) % S, (p[:, 0] * 190 + p[:, 2] * 120) % S], order=1, mode="wrap"), -2, 2)
    metal = np.array((168, 172, 166.0)) * (1 + 0.07 * rust)[:, None]
    metal = np.where((rust > 1.5)[:, None], np.array((150, 92, 58.0)), metal)
    moss = np.clip(n[:, 1] * 1.6 - 0.55 + rust * 0.35, 0, 1)[:, None]
    metal = metal * (1 - moss) + np.array((92, 120, 62.0)) * moss
    seam = (np.abs((p[:, 1] * 2.4) % 1 - 0.5) > 0.485) | (np.abs(np.abs(p[:, 0]) - 0.46) < 0.008)
    metal = metal * np.where(seam, 0.55, 1)[:, None]
    dark = (p[:, 2] > 0.36) & (np.abs(p[:, 0]) < 0.41) & (np.abs(p[:, 1] - 2.6) < 0.21) & (n[:, 2] > 0.6)
    metal[dark] = (26, 30, 36)
    c = metal * (t["lit"][:, None] * np.array(P["key"]) + (0.25 + 0.6 * t["open"])[:, None] * np.array(P["fill"])) + (t["rim"] ** 3)[:, None] * haze * 0.35
    a, cover = lay(a, t, c)
    eyes = spread(t, dark & (np.hypot(np.abs(p[:, 0]) - 0.19, p[:, 1] - 2.61) < 0.085))
    eyes = blur(eyes, 0.8)
    a = over(a, np.array(P["eyes"]) * 0.5 + 128, eyes)
    a += (blur(eyes, 5) * 1.3 + blur(eyes, 22) * 2.2)[..., None] * np.array(P["eyes"])
    heart = blur(spread(t, (np.hypot(p[:, 0], p[:, 1] - 1.42) < 0.13) & (p[:, 2] > 0.55)), 0.8)
    a += (heart * 0.4 + blur(heart, 9) * 0.5)[..., None] * np.array(P["eyes"])
    # mist rising to its waist
    rise = np.clip((yy - 420) / 190 + 0.16 * fbm(45, 110, 26), 0, 1)
    a = over(a, haze, rise * 0.72)
    ridge(556, 15, 46, P["hills"][1], 0.35)
    top = ridge(606, 9, 47, P["hills"][2], 0)
    I, d = canvas(a)
    ink = tuple(int(v) for v in np.array(P["hills"][2]) * 0.55)
    for i, (u, s) in enumerate(((120, 1.0), (160, 1.3), (196, 0.8), (246, 1.0), (776, 1.2), (826, 0.9), (742, 0.7), (870, 1.3))):
        y = top[u] + 8
        for q in range(4):
            w, b = (17 - q * 3.4) * s, y - (8 + q * 14) * s
            fill(d, [(u - w, b), (u, b - 27 * s), (u + w, b)], ink)
        d.rectangle([(u - 2) * K, (y - 12) * K, (u + 2) * K, (y + 6) * K], fill=ink)
    # someone with a lamp held up, no taller than its finger
    u, y = 606, top[606] + 4
    d.ellipse([(u - 4) * K, (y - 34) * K, (u + 4) * K, (y - 26) * K], fill=ink)
    fill(d, [(u - 5, y - 25), (u + 5, y - 25), (u + 8, y - 6), (u + 4, y + 2), (u - 5, y + 2), (u - 7, y - 6)], ink)
    d.line([((u + 3) * K, (y - 22) * K), ((u + 13) * K, (y - 36) * K)], fill=ink, width=3 * K)
    # birds, two of them perched
    for bx, by, s in ((300, 150, 1.0), (262, 176, 0.8), (334, 120, 0.7), (690, 190, 0.9), (724, 164, 0.7)):
        for side in (-1, 1):
            d.line([tuple(q * K) for q in quad((bx, by), (bx + side * 9 * s, by - 11 * s), (bx + side * 20 * s, by - 4 * s))], fill=ink, width=int(3 * K * s), joint="curve")
    a = back(I)
    glow = np.hypot(xx - (u + 14), yy - (y - 39))
    a += (np.exp(-((glow / 4) ** 2)) * 1.0 + np.exp(-glow / 20) * 0.55)[..., None] * np.array((255, 214, 130))
    return paper(over(a, np.array(P["hills"][2]) * 0.7, np.clip((yy - 622) / 60, 0, 1) * 0.95))


def asleep(a):
    """Its eyes, and a little of the edge of its head and shoulders."""
    return quiet(a, 90, 0.4, 0, 560)
