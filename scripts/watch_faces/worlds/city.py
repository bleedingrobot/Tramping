"""A city of neon towers in the rain, with cars in the air and every light doubled in the wet street."""

from worlds.lib import *

LOOKS = {  # the sky, the glow at the end of the street, the towers near and far, and the neon
    "dawn": dict(
        sky=((74, 60, 120), (206, 120, 160), (255, 210, 190)), glow=(255, 190, 180), near=(30, 18, 44), far=(214, 140, 166), neon=((255, 120, 170), (110, 230, 240), (255, 220, 140)), lit=0.2
    ),
    "day": dict(sky=((30, 74, 96), (84, 144, 156), (196, 220, 204)), glow=(214, 236, 214), near=(8, 28, 38), far=(130, 176, 176), neon=((90, 250, 210), (255, 140, 120), (240, 240, 150)), lit=0.16),
    "dusk": dict(sky=((30, 10, 56), (136, 30, 104), (255, 120, 100)), glow=(255, 120, 110), near=(14, 5, 26), far=(176, 50, 104), neon=((255, 70, 150), (255, 176, 70), (90, 220, 255)), lit=0.34),
    "night": dict(sky=((4, 6, 24), (18, 24, 74), (44, 80, 140)), glow=(70, 130, 210), near=(3, 4, 14), far=(34, 54, 112), neon=((60, 220, 255), (255, 60, 170), (140, 110, 255)), lit=0.4),
}
STREET = 566  # where the towers meet the wet street


def draw(k):
    P = LOOKS[k]
    r = np.random.default_rng(61)
    glow = np.array(P["glow"], float)
    a = grad([0, 0.5, 1], P["sky"], yy / STREET)
    a += (np.exp(-np.hypot((xx - 466) / 190, (yy - 470) / 260) ** 1.4) * 0.55)[..., None] * glow
    a = over(a, glow, np.clip(fbm(62, 150, 40) * 0.35 - 0.1, 0, 0.35))
    shine = np.zeros((S, S, 3))  # what glows
    for i in range(5):
        f = i / 4
        colour = np.array(P["far"]) * (1 - f) ** 1.4 + np.array(P["near"]) * (1 - (1 - f) ** 1.4)
        gap = (16, 46, 96, 168, 262)[i]
        I, d = canvas(a)
        W = Image.new("RGB", (S * K, S * K))
        w = ImageDraw.Draw(W)
        for side in (-1, 1):
            x = 466 + side * gap
            while 0 < x + side * 10 < S + 20 and abs(x - 466) < 520:
                wide = r.uniform(34, 62) * (0.7 + 0.7 * f)
                top = 430 - (100 + 250 * f) * r.uniform(0.55, 1.15) - 70 * (f > 0)
                x0, x1 = sorted((x, x + side * wide))
                ink = tuple(int(v) for v in colour)
                d.rectangle([x0 * K, top * K, x1 * K, STREET * K], fill=ink)
                kind = r.integers(4)
                mid = (x0 + x1) / 2
                if kind == 0:
                    d.rectangle([(x0 + wide * 0.2) * K, (top - 20) * K, (x1 - wide * 0.2) * K, top * K], fill=ink)
                    d.line([(mid * K, (top - 20) * K), (mid * K, (top - 62) * K)], fill=ink, width=2 * K)
                    w.ellipse([(mid - 2) * K, (top - 64) * K, (mid + 2) * K, (top - 60) * K], fill=(255, 70, 70))
                elif kind == 1:
                    fill(d, [(x0, top), (x0 if side > 0 else x1, top - 34), (x1, top)], ink)
                elif kind == 2:
                    fill(d, [(x0, top), (mid, top - wide * 0.8), (x1, top)], ink)
                # windows, mostly dark, with whole floors alight now and then
                sx, sy = 6 + 3 * f, 9 + 4 * f
                for row in range(int((STREET - top - 14) / sy)):
                    whole = r.random() < 0.05
                    for col in range(int((wide - 6) / sx)):
                        if r.random() < P["lit"] * (0.7 if f > 0.1 else 0.3) or whole:
                            c = np.array((255, 214, 150) if r.random() < 0.7 else P["neon"][r.integers(3)]) * r.uniform(0.25, 0.8)
                            u, v = x0 + 4 + col * sx, top + 9 + row * sy
                            w.rectangle([u * K, v * K, (u + sx * 0.55) * K, (v + sy * 0.42) * K], fill=tuple(int(q) for q in c))
                # a sign down the corner, in letters that mean nothing
                if f > 0.2 and r.random() < 0.8:
                    c = P["neon"][r.integers(3)]
                    h, sw = r.uniform(90, 150) * (0.5 + 0.6 * f), 11 + 13 * f
                    u = (x0 if side > 0 else x1) - sw / 2 - side * 2
                    v = r.uniform(max(top + 20, 210), 400)
                    w.rectangle([u * K, v * K, (u + sw) * K, (v + h) * K], fill=(0, 0, 0), outline=c, width=int((1.2 + f) * K))
                    d.rectangle([u * K, v * K, (u + sw) * K, (v + h) * K], fill=(6, 5, 12))
                    n = int(h / sw)
                    for q in range(n):
                        gx, gy, s = u + sw * 0.25, v + sw * 0.28 + q * (h - sw * 0.2) / n, sw * 0.5
                        pts = [(gx + s * g, gy + s * j) for g in (0, 0.5, 1) for j in (0, 0.5, 1)]
                        for _ in range(3):
                            g, j = r.choice(9, 2, replace=False)
                            w.line([tuple(z * K for z in pts[g]), tuple(z * K for z in pts[j])], fill=c, width=int((0.9 + f) * K))
                x += side * (wide + r.uniform(0, 7))
        a = back(I)
        lights = arr(W.resize((S, S), Image.LANCZOS))
        solid = np.clip(1 - lights.max(-1) / 255, 0, 1)[..., None]
        shine = shine * (1 - 0.0) + lights
        a = a * (0.2 + 0.8 * solid) + lights
        a = over(a, glow, np.clip((yy - 330) / 240, 0, 1) * (yy < STREET) * 0.30 * (1 - f) ** 1.2)
    # cars in lanes through the air
    for x, y, s, tail in ((402, 286, 0.7, 1), (560, 250, 1.0, -1), (350, 352, 0.45, 1), (530, 350, 0.45, -1), (250, 214, 1.4, 1)):
        c = np.array((255, 236, 200.0) if tail > 0 else (255, 60, 60.0))
        body = np.clip((1 - np.hypot((xx - x) / (20 * s), (yy - y) / (5.5 * s))) * 9, 0, 1) + np.clip((1 - np.hypot((xx - x) / (10 * s), (yy - y + 4.5 * s) / (5 * s))) * 6, 0, 1)
        a = over(a, np.array(P["near"]) * 1.0, body.clip(0, 1))
        trail = np.exp(-(((yy - y - 1) / (1.6 * s)) ** 2)) * np.exp(-np.abs(xx - x - 16 * s) / (46 * s)) * (xx > x + 14 * s)
        lamp = sum(np.exp(-(((xx - x - o * s) / (2.6 * s)) ** 2 + ((yy - y) / (1.9 * s)) ** 2)) for o in (-17, 17))
        add = (trail * 0.7 + lamp)[..., None] * c
        a += add
        shine += add
    a += sum(np.stack([blur(shine[..., i], s) for i in range(3)], -1) * m for s, m in ((5, 0.5), (18, 0.6), (50, 0.4)))
    # the street is a mirror, broken by ripples
    deep = (yy - STREET).clip(0)
    wave = noise(S, S, 2.2, 40, 63) * (1.5 + deep * 0.09)
    m = np.stack([map_coordinates(blur(a[..., i], (5, 1)), [(STREET - deep * 1.25 + wave * 1.4).clip(0, S - 1), (xx + wave * 1.1).clip(0, S - 1)], order=1) for i in range(3)], -1)
    a = np.where((yy > STREET)[..., None], m * (0.8 - 0.3 * np.clip(deep / 120, 0, 1))[..., None] + np.array(P["near"]) * 0.3, a)
    # someone with an umbrella, going home
    I, d = canvas(a)
    x, y = 470, 604
    ink = tuple(int(v * 0.6) for v in P["near"])
    d.pieslice([(x - 25) * K, (y - 76) * K, (x + 25) * K, (y - 34) * K], 180, 360, fill=ink)
    d.ellipse([(x - 5) * K, (y - 54) * K, (x + 5) * K, (y - 43) * K], fill=ink)
    fill(d, [(x - 6, y - 43), (x + 6, y - 43), (x + 11, y - 14), (x + 5, y - 12), (x + 5, y + 2), (x + 1, y + 2), (x, y - 10), (x - 3, y + 2), (x - 7, y + 2), (x - 6, y - 12), (x - 11, y - 14)], ink)
    a = back(I)
    drops = np.clip(noise(S, S, 15, 0.7, 64) - 1.9, 0, 1)
    slant = map_coordinates(drops, [yy, (xx + yy * 0.10) % (S - 1)], order=1, mode="wrap")
    a += (slant * 70)[..., None] * (glow / 255 * 0.6 + 0.4)
    return paper(a * (1 - 0.86 * np.clip((yy - 612) / 62, 0, 1))[..., None])


def asleep(a):
    """The brightest windows and signs."""
    return quiet(a, 120, 0.42, 120, 600)
