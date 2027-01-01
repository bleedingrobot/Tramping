"""Whales made of stars, a mother and her calf, swimming over the clouds of another world."""

from worlds.lib import *

LOOKS = {  # the sky, the clouds, the whale's back and belly, and the light that edges it
    "dawn": dict(sky=((60, 50, 120), (214, 120, 166), (255, 216, 190)), cloud=((255, 226, 214), (190, 116, 160), (62, 34, 78)), skin=((58, 40, 104), (190, 120, 176)), light=(255, 226, 226), stars=90),
    "day": dict(sky=((16, 84, 130), (80, 170, 190), (220, 240, 214)), cloud=((246, 255, 244), (120, 190, 196), (14, 58, 78)), skin=((12, 60, 96), (120, 200, 200)), light=(236, 255, 246), stars=0),
    "dusk": dict(sky=((40, 16, 70), (184, 54, 104), (255, 164, 96)), cloud=((255, 190, 140), (160, 52, 100), (40, 14, 44)), skin=((44, 16, 66), (196, 76, 110)), light=(255, 214, 160), stars=150),
    "night": dict(sky=((3, 6, 24), (16, 40, 96), (50, 120, 160)), cloud=((120, 180, 210), (30, 66, 120), (5, 12, 32)), skin=((6, 16, 50), (50, 110, 170)), light=(170, 236, 255), stars=260),
}


def whale(d, x, y, k, turn, ink=255):
    """One whale heading left: its body and tail, and the far and near fins as their own shapes."""
    at = lambda P: put(P, x, y, k, turn)
    fill(
        d,
        at(
            outline(
                [(-300, 6), (-288, -40), (-230, -78), (-130, -98), (-10, -92), (110, -58), (210, -22), (292, -20)],
                [(292, -20), (322, -52), (372, -84), (430, -92)],
                [(430, -92), (408, -52), (366, -22), (340, -6)],
                [(340, -6), (376, 6), (408, 34), (424, 72)],
                [(424, 72), (372, 58), (326, 34), (296, 8)],
                [(296, 8), (210, 22), (110, 54), (0, 82), (-120, 92), (-226, 72), (-286, 40), (-300, 6)],
            )
        ),
        ink,
    )
    fill(d, at(outline([(96, -66), (118, -92), (150, -98)], [(150, -98), (146, -72), (160, -42)], [(160, -42), (130, -40), (96, -66)])), ink)


def fin(d, x, y, k, turn, ink=255):
    fill(d, put(outline([(-130, 50), (-96, 120), (-30, 182), (58, 214)], [(58, 214), (36, 150), (0, 96), (-52, 48)], [(-52, 48), (-92, 34), (-130, 50)]), x, y, k, turn), ink)


def swim(a, P, x, y, k, turn, seed, fade=0.0):
    """Paints one whale over the picture."""
    body = mask(lambda d: whale(d, x, y, k, turn))
    near = mask(lambda d: fin(d, x, y, k, turn))
    c, s = math.cos(-turn), math.sin(-turn)
    u, v = ((xx - x) * c - (yy - y) * s) / k, ((xx - x) * s + (yy - y) * c) / k
    light = np.array(P["light"], float)
    a = a + (blur(body, 26 * k) * 0.28)[..., None] * light
    tone = np.clip((v + 96) / 176 + 0.10 * fbm(seed, 40 * k, 20 * k), 0, 1) ** 1.3
    skin = grad([0, 0.45, 1], (P["skin"][0], np.array(P["skin"][0]) * 0.75 + np.array(P["skin"][1]) * 0.25, P["skin"][1]), tone)
    # pleats under the jaw
    line = 20 + 0.00040 * (u + 300) * 60
    pleat = (np.sin((v - 0.05 * u) * 0.62) > 0.72) * (v > 26 + 0.05 * (u + 300)) * (u < 60) * np.clip((60 - u) / 120, 0, 1)
    skin = skin * (1 - 0.34 * blur(pleat * 1.0, 0.8))[..., None]
    # a galaxy drifting through it, and stars drawn together as if on a chart
    r = np.random.default_rng(seed)
    dust = np.exp(-(((v + 26 + 24 * np.sin(u / 90)) / 30) ** 2)) * np.clip(0.7 + 0.5 * fbm(seed + 1, 26 * k, 16 * k), 0, 2)
    skin = skin + (dust * 0.42)[..., None] * light
    speck = np.zeros((S, S))
    for _ in range(int(900 * k)):
        su, sv = r.uniform(-290, 290), r.normal(-22, 32)
        px, py = put([(su, sv)], x, y, k, turn)[0]
        if 0 <= px < S and 0 <= py < S:
            speck[int(py), int(px)] = r.power(0.35)
    skin = skin + (blur(speck, 0.75) * 5.0)[..., None] * 255
    chart = [(-236, -30), (-170, -62), (-96, -40), (-20, -70), (62, -36), (146, -30), (236, -8)]
    I = Image.new("L", (S * K, S * K))
    d = ImageDraw.Draw(I)
    pts = [tuple(q * K for q in p) for p in put(chart, x, y, k, turn)]
    d.line(pts, fill=110, width=int(1.4 * K))
    for i, (px, py) in enumerate(pts):
        q = (3.0 + (i % 3)) * K * k
        d.ellipse([px - q, py - q, px + q, py + q], fill=255)
    chart = np.asarray(I.resize((S, S), Image.LANCZOS)) / 255.0
    skin = skin + (chart + blur(chart, 5) * 1.5)[..., None] * light * 0.9
    # mouth and eye
    mouth = np.exp(-(((v - (12 + 0.00085 * (u + 300) ** 2 * 0.9 - 0.05 * (u + 300))) / 1.7) ** 2)) * (u < -150)
    skin = skin * (1 - 0.6 * mouth)[..., None]
    eye = np.hypot((u + 146) / 7.5, (v - 12) / 5.5)
    skin = over(skin, np.array(P["skin"][0]) * 0.3, np.clip((1 - eye) * 5, 0, 1))
    skin = over(skin, (255, 255, 255), np.clip((1 - np.hypot((u + 148) / 2.2, (v - 10) / 2.0)) * 3, 0, 1))
    edge = np.clip(body - blur(body, 5 * k), 0, 1)
    skin = skin + (edge * np.clip(0.9 - v / 70, 0.15, 1.5) * 0.95)[..., None] * light
    a = a * (1 - body[..., None]) + skin * body[..., None]
    a = a * (1 - 0.35 * np.roll(blur(near, 9), 6, 0) * body)[..., None]
    flap = grad([0, 1], (np.array(P["skin"][0]) * 0.9, np.array(P["skin"][1]) * 0.8), np.clip((v - 40) / 180, 0, 1))
    flap = flap + (np.clip(near - blur(near, 5 * k), 0, 1) * 1.1)[..., None] * light + (blur(speck, 0.75) * 2)[..., None] * 255
    return a * (1 - near[..., None]) + flap * near[..., None]


def clouds(a, P, y0, seed, size, depth):
    r = np.random.default_rng(seed)
    m = np.zeros((S, S))
    for _ in range(40):
        x, q = r.uniform(-40, S + 40), r.uniform(0.45, 1) * size
        y = y0 + r.uniform(-14, 20)
        m = np.maximum(m, np.clip((q - np.hypot(xx - x, (yy - y - q * 0.4) * 1.3)) / 9, 0, 1))
    m = np.maximum(m, np.clip((yy - y0 - size * 0.4) / 10, 0, 1))
    t = np.clip((yy - y0 + size * 0.7) / (size * 2.0), 0, 1)
    c = grad([0, 0.5, 1], P["cloud"], np.clip(t + depth, 0, 1)) * (1 + 0.05 * fbm(seed + 1, 30, 18))[..., None]
    return over(a, c, blur(m, 1.6))


def draw(k):
    P = LOOKS[k]
    a = grad([0, 0.55, 1], P["sky"], yy / 620)
    a += (np.clip(fbm(91, 150, 60) * 0.5 - 0.1 - np.abs(yy - 200 + (xx - 466) * 0.35) / 420, 0, 1))[..., None] * np.array(P["light"]) * 0.45
    a = stars(a, 800, 92, 0.6, P["stars"])
    d = np.hypot(xx - 714, yy - 136)
    a += (np.exp(-np.clip(d - 54, 0, None) / 40) * 0.25)[..., None] * np.array(P["light"])
    face = np.clip((d * 0 + 1) * 0.92 + 0.06 * fbm(93, 16, 12), 0, 1)
    lit = np.clip((np.hypot(xx - 744, yy - 122) - 50) / 6, 0, 1)
    a = over(a, np.array(P["light"])[None, None] * face[..., None], np.clip(54 - d, 0, 1) * lit)
    a = clouds(a, P, 520, 94, 62, -0.1)
    a = swim(a, P, 460, 286, 0.94, math.radians(7), 95)
    a = swim(a, P, 258, 500, 0.34, math.radians(-5), 97)
    a = clouds(a, P, 590, 98, 66, 0.22)
    return paper(over(a, np.array(P["cloud"][2]) * 0.85, np.clip((yy - 604) / 84, 0, 1) * 0.96))


def asleep(a):
    """The stars in the big whale, and the light along its back."""
    return quiet(a, 105, 0.40, 0, 470)
