"""A glowing magic circle with two seven-pointed stars and a ring of made-up letters."""

from worlds.lib import *

LOOKS = {
    # the light, its deeper glow, and how far the circle has turned
    "dawn": ((255, 176, 214), (206, 50, 140), 0.46),
    "day": ((130, 255, 196), (16, 160, 110), 0.02),
    "dusk": ((255, 190, 84), (226, 70, 30), 0.62),
    "night": ((90, 230, 255), (40, 90, 255), 0.2),
}


def draw(k):
    c1, c2, turn = LOOKS[k]
    a = grad([0, 1], [(4, 4, 10), (4, 4, 10)], yy / S)
    smoke = np.clip(fbm(5, 90, 90) * 0.5 + 0.25, 0, 1) ** 2
    D = np.hypot(xx - 466, yy - 466)
    a += (smoke * np.exp(-(((D - 300) / 190) ** 2)))[..., None] * np.array(c2) * 0.26
    L = Image.new("L", (S * 2, S * 2))
    d = ImageDraw.Draw(L)
    C = 932
    circ = lambda r, w: d.ellipse([C - r * 2, C - r * 2, C + r * 2, C + r * 2], outline=255, width=w)
    P = lambda r, an: (C + r * 2 * math.sin(an), C - r * 2 * math.cos(an))
    for r, w in ((446, 7), (436, 2), (376, 4), (368, 2), (300, 5), (232, 2), (224, 5)):
        circ(r, w)
    for off in (0, math.pi / 7):
        d.line([P(366, turn + off + i * 3 * 2 * math.pi / 7) for i in range(8)], fill=230, width=5)
    for i in range(14):
        an = turn * 0.5 + i * math.pi / 7
        x, y = P(300, an)
        r = 34
        d.ellipse([x - r, y - r, x + r, y + r], fill=0, outline=255, width=4)
        for q in range(3):
            b = an + q * 2.1 + i
            d.line([(x + 18 * math.cos(b), y + 18 * math.sin(b)), (x + 18 * math.cos(b + 2.2 + i * 0.3), y + 18 * math.sin(b + 2.2 + i * 0.3))], fill=255, width=4)
    for i in range(72):
        an = -turn + i * math.pi / 36
        d.line([P(436, an), P(430 if i % 6 else 422, an)], fill=255, width=3)
    rg = np.random.default_rng(6)
    n = 44  # made-up letters
    for i in range(n):
        an = -turn * 0.7 + i * 2 * math.pi / n
        G = Image.new("L", (88, 88))
        g = ImageDraw.Draw(G)
        pts = [(24 + 20 * a_, 14 + 20 * b_) for a_ in range(3) for b_ in range(4)]
        g.line([(44, 14), (44, 74)] if rg.random() < 0.6 else [(28, 14), (28, 74)], fill=255, width=6)
        for _ in range(rg.integers(2, 4)):
            u, v = rg.choice(12, 2, replace=False)
            g.line([pts[u], pts[v]], fill=255, width=6)
        if rg.random() < 0.35:
            u = pts[rg.integers(12)]
            g.ellipse([u[0] - 6, u[1] - 6, u[0] + 6, u[1] + 6], fill=255)
        G = G.rotate(-math.degrees(an), Image.BICUBIC)
        x, y = P(403, an)
        L.paste(255, (int(x - 44), int(y - 44)), G)
    l = np.asarray(L.resize((S, S), Image.LANCZOS)).astype(float) / 255
    cut = np.clip((D - 214) / 14, 0, 1)
    l = l * np.clip((D - 214) / 6, 0, 1)
    l *= 0.75 + 0.35 * np.clip(1 + 0.5 * noise(S, S, 70, 70, 3), 0, 1.6)
    a += (
        l[..., None] * (np.array(c1) * 0.55 + np.array((255, 255, 255)) * 0.5)
        + blur(l, 5)[..., None] * np.array(c1) * 1.1
        + blur(l, 20)[..., None] * np.array(c2) * 1.5
        + blur(l, 60)[..., None] * np.array(c2) * 0.9
    )
    s = np.zeros((S, S))
    r = np.random.default_rng(8)
    for _ in range(300):
        an = r.uniform(0, 7)
        R = r.normal(330, 70)
        x, y = int(466 + R * math.cos(an)), int(466 + R * math.sin(an))
        s[min(y, S - 1) % S, min(x, S - 1) % S] = r.power(0.4)
    a += (blur(s, 1) * 6 + blur(s, 4) * 22)[..., None] * np.array(c1)
    a *= (1 - 0.80 * np.exp(-((D / 205) ** 6)))[..., None]
    return a


def asleep(a):
    """Only the lines, faint."""
    return quiet(a, 120, 0.40, 0, 932, 1)
