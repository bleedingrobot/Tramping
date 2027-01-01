"""The view from a pilot's seat: a ringed planet through the window, and the time on the ship's own panel."""

from worlds.lib import *

LOOKS = {  # the clouds of space, the planet's light and dark sides, the lights of the panel and the metal
    "dawn": dict(space=((24, 10, 40), (170, 70, 130)), planet=((255, 210, 200), (190, 90, 130), (40, 16, 50)), glow=(255, 150, 190), warm=(255, 210, 130), metal=(74, 56, 84)),
    "day": dict(space=((4, 18, 34), (30, 120, 130)), planet=((244, 250, 220), (90, 180, 170), (8, 40, 54)), glow=(110, 250, 210), warm=(255, 220, 120), metal=(52, 72, 78)),
    "dusk": dict(space=((26, 8, 24), (170, 60, 50)), planet=((255, 220, 150), (226, 104, 60), (50, 14, 30)), glow=(255, 160, 70), warm=(255, 90, 80), metal=(78, 52, 54)),
    "night": dict(space=((4, 6, 22), (40, 60, 150)), planet=((220, 240, 255), (80, 130, 210), (8, 14, 44)), glow=(90, 200, 255), warm=(255, 170, 90), metal=(46, 56, 78)),
}


def panel_top(x):
    """Where the panel begins, for a place across the picture: a low hood, higher in the middle."""
    u = np.abs(x - 466)
    return 566 + 26 * np.clip((u - 190) / 90, 0, 1) + 0.00022 * u**2


def draw(k):
    P = LOOKS[k]
    glow, warm = np.array(P["glow"], float), np.array(P["warm"], float)
    a = np.zeros((S, S, 3)) + np.array(P["space"][0])
    n = np.clip(fbm(81, 140, 80) * 0.55 + 0.2, 0, 1) ** 1.5
    a += n[..., None] * np.array(P["space"][1]) * 1.1
    a *= (1 - 0.5 * np.clip(fbm(82, 60, 34) * 0.7, 0, 1))[..., None]
    a = stars(a, 900, 83, 0.7, 250)
    # the planet and its rings
    cx, cy, R, tilt = 540, 330, 172, math.radians(-24)
    u, v = (xx - cx) / R, (yy - cy) / R
    q = u * u + v * v
    z = np.sqrt(np.clip(1 - q, 0, 1))
    lat = -u * math.sin(tilt) + v * math.cos(tilt)
    bands = np.sin(lat * 15 + 0.5 * fbm(84, 60, 12) + 1.3 * z) * 0.5 + 0.5
    lit = np.clip(u * -0.62 + v * -0.45 + z * 0.55, 0, 1)
    tone = np.clip(lit * (0.72 + 0.36 * bands), 0, 1)
    world = grad([0, 0.45, 1], (P["planet"][2], P["planet"][1], P["planet"][0]), tone)
    s, t = u * math.cos(tilt) + v * math.sin(tilt), lat / 0.24
    rr = np.hypot(s, t)
    grooves = np.interp(rr * 200, np.arange(600), blur(np.random.default_rng(85).random(600), 1.4))
    ring = np.clip((rr - 1.3) / 0.03, 0, 1) * np.clip((2.06 - rr) / 0.04, 0, 1) * np.clip((grooves - 0.3) * 2.2, 0.12, 1)
    ring *= 1 - 0.85 * np.exp(-(((rr - 1.74) / 0.03) ** 2))
    shadow = 1 - 0.8 * np.clip((1.02 - np.hypot(t * 0.24 * 0.9 - 0.0, (s - 0.0))) * 20, 0, 1) * (lat < 0)
    light = np.array(P["planet"][0]) * 0.92 * shadow[..., None]
    a = over(a, light, ring * 0.85 * (lat < 0))
    m = np.clip((1 - np.sqrt(q)) * R, 0, 1)
    a += (np.exp(-np.clip(np.sqrt(q) - 1, 0, None) * 16) * (q > 1) * np.clip(0.6 - u * 0.5 - v * 0.4, 0, 1) * 0.4)[..., None] * np.array(P["planet"][1])
    a = a * (1 - m[..., None]) + world * m[..., None]
    a = over(a, light, ring * 0.9 * (lat >= 0))
    for mx, my, mr in ((250, 190, 24), (306, 128, 9)):
        x, y = (xx - mx) / mr, (yy - my) / mr
        l = np.clip(x * -0.62 + y * -0.45 + np.sqrt(np.clip(1 - x * x - y * y, 0, 1)) * 0.55, 0, 1)
        a = over(a, l[..., None] * np.array(P["planet"][0]), np.clip((1 - np.hypot(x, y)) * mr, 0, 1))
    # marks on the glass: a ring closing on the planet, and a dotted way in
    d = np.hypot(xx - cx, yy - cy)
    an = np.degrees(np.arctan2(yy - cy, xx - cx)) % 90
    a += (np.exp(-(((d - 214) / 1.5) ** 2)) * ((an > 28) & (an < 62)) * 0.9)[..., None] * glow
    a += (np.exp(-(((d - 224) / 4.5) ** 2)) * ((an % 6) < 0.9) * ((an > 28) & (an < 62)) * 0.5)[..., None] * glow
    # the window's frame: bars that lean in, a thick rim, and light along one edge of each
    metal = np.array(P["metal"], float)
    frame = np.full((S, S), 1e3)
    for x0, y0, x1, y1, w in ((196, 640, 318, -20, 15), (736, 640, 614, -20, 15), (0, 300, 262, 262, 11), (932, 300, 670, 262, 11), (270, 70, 662, 70, 11)):
        b = np.array((x1 - x0, y1 - y0), float)
        L = np.linalg.norm(b)
        b /= L
        h = np.clip((xx - x0) * b[0] + (yy - y0) * b[1], 0, L)
        frame = np.minimum(frame, np.hypot(xx - x0 - h * b[0], yy - y0 - h * b[1]) - w)
    frame = np.minimum(frame, 428 - np.hypot(xx - 466, yy - 466))
    hood = panel_top(np.arange(S))[None]
    body = np.clip(0.5 - frame, 0, 1)
    gy, gx = np.gradient(blur(np.clip(-frame, 0, 14), 1.4))
    shine = np.clip(0.42 + (gx * 0.55 + gy * -0.5) * -0.75, 0, 1.3)
    steel = metal * (0.30 + 1.0 * shine)[..., None] * (1 + 0.04 * noise(S, S, 1, 12, 86))[..., None]
    a = a * (1 - 0.35 * np.clip(1 - frame / 14, 0, 1))[..., None]
    a = a * (1 - body[..., None]) + steel * body[..., None]
    I, dr = canvas(a)
    for x, y in ((286, 150), (262, 282), (646, 150), (670, 282), (234, 432), (698, 432), (396, 70), (536, 70)):
        dr.ellipse([(x - 3) * K, (y - 3) * K, (x + 3) * K, (y + 3) * K], fill=tuple(int(v * 0.35) for v in metal))
    a = back(I)
    # the panel
    dep = yy - hood
    m = np.clip(dep + 0.5, 0, 1)
    face = metal * (0.20 + 0.55 * np.exp(-np.clip(dep, 0, None) / 7) + 0.10 * np.exp(-np.clip(dep, 0, None) / 60))[..., None]
    a = a * (1 - m[..., None]) + face * m[..., None]
    L = np.zeros((S, S, 3))
    I, W = canvas(L)
    box = (232, 618, 700, 892)
    W.rounded_rectangle([q * K for q in box], 30 * K, fill=(7, 9, 12), outline=tuple(int(v * 0.75) for v in glow), width=2 * K)
    r = np.random.default_rng(87)
    for side in (-1, 1):  # switches, bars and a small round radar on each side
        for i in range(5):
            x = 466 + side * (262 + i * 25)
            on = r.random() < 0.7
            c = glow if r.random() < 0.6 else warm
            W.rounded_rectangle([(x - 8) * K, 628 * K, (x + 8) * K, 640 * K], 3 * K, fill=tuple(int(v * (0.9 if on else 0.18)) for v in c))
        for i in range(7):
            x, h = 466 + side * (262 + i * 16), r.uniform(0.25, 1)
            for j in range(8):
                W.rectangle([(x - 5) * K, (712 - j * 7) * K, (x + 5) * K, (716 - j * 7) * K], fill=tuple(int(v * (0.8 if j / 8 < h else 0.10)) for v in (warm if j > 5 else glow)))
        x, y = 466 + side * 286, 772
        for q in (34, 22, 10):
            W.ellipse([(x - q) * K, (y - q) * K, (x + q) * K, (y + q) * K], outline=tuple(int(v * 0.5) for v in glow), width=int(1.4 * K))
        W.line([(x * K, y * K), ((x + 26) * K, (y - 21) * K)], fill=tuple(int(v) for v in glow), width=2 * K)
        W.ellipse([(x - 15) * K, (y + 6) * K, (x - 9) * K, (y + 12) * K], fill=tuple(int(v) for v in warm))
    for i in range(34):  # a row of small lights under the hood
        x = 246 + i * 13.2
        c = warm if r.random() < 0.2 else glow
        W.ellipse([(x - 1.8) * K, 598 * K, (x + 1.8) * K, 601.6 * K], fill=tuple(int(v * r.uniform(0.2, 1)) for v in c))
    L = back(I)
    inside = (xx > box[0]) & (xx < box[2]) & (yy > box[1]) & (yy < box[3])
    light = L * np.clip(L.max(-1, keepdims=True) / 60 - 0.3, 0, 1)
    a = np.where((inside & (L.max(-1) > 1))[..., None], L, np.maximum(a, L))
    a += sum(np.stack([blur(light[..., i], s_) for i in range(3)], -1) * w for s_, w in ((4, 0.5), (16, 0.7)))
    return paper(a)


def asleep(a):
    """The planet through the window, and the edge of the panel's screen."""
    near = np.clip(1.15 - np.hypot((xx - 540) / 380, (yy - 330) / 210) ** 6, 0, 1)
    return quiet(a, 100, 0.34, 90, 560, 20) * near[..., None]
