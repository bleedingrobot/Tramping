"""An angel above the clouds, seen from behind, with light breaking around it."""

from worlds.lib import *

LOOKS = {
    "dawn": dict(
        sky=((70, 86, 140), (226, 150, 140), (255, 222, 168)),
        cl=((255, 236, 214), (214, 138, 140)),
        light=(255, 240, 204),
        w=((255, 250, 240), (226, 176, 160)),
        robe=((255, 246, 232), (190, 128, 128)),
        base=(74, 44, 70),
        stars=0,
    ),
    "day": dict(
        sky=((36, 92, 160), (104, 168, 214), (214, 234, 236)),
        cl=((255, 255, 250), (150, 186, 212)),
        light=(255, 252, 226),
        w=((255, 255, 252), (174, 198, 222)),
        robe=((255, 255, 250), (140, 166, 196)),
        base=(24, 62, 100),
        stars=0,
    ),
    "dusk": dict(
        sky=((48, 24, 76), (188, 70, 92), (255, 168, 96)),
        cl=((255, 196, 140), (150, 62, 92)),
        light=(255, 222, 150),
        w=((255, 236, 206), (206, 120, 110)),
        robe=((255, 226, 196), (160, 76, 92)),
        base=(50, 20, 50),
        stars=60,
    ),
    "night": dict(
        sky=((4, 8, 28), (20, 38, 92), (84, 112, 176)),
        cl=((128, 150, 206), (38, 50, 104)),
        light=(190, 214, 255),
        w=((244, 248, 255), (104, 128, 190)),
        robe=((232, 240, 255), (70, 90, 150)),
        base=(8, 12, 34),
        stars=500,
    ),
}


def draw(k):
    P = LOOKS[k]
    cx, cy = 466, 262
    D = np.hypot(xx - cx, yy - cy)
    A = np.arctan2(yy - cy, xx - cx)
    a = grad([0, 0.5, 1], P["sky"], yy / 620)
    a = stars(a, P["stars"], 4, 0.7, 210)
    ray = np.interp((A / (2 * np.pi) + 0.5) * 720, np.arange(721), np.clip(blur(np.random.default_rng(3).standard_normal(721), 3.2) * 2.6 + 0.35, 0, 1))
    a = a + (ray * np.exp(-D / 330) * 0.55 + np.exp(-((D / 150) ** 2)) * 0.75 + np.exp(-D / 260) * 0.3)[..., None] * (np.array(P["light"]) - a).clip(0)
    for i, (y0, sd, sc) in enumerate(((500, 41, 80), (570, 42, 110), (640, 43, 150))):
        n = fbm(sd, sc, sc * 0.35)
        t = y0 + 34 * n
        r = np.random.default_rng(sd)
        M = np.zeros((S, S))
        for _ in range(46):
            x = r.uniform(-30, S + 30)
            q = r.uniform(26, 72) * (1 + 0.25 * i)
            yb = y0 + 14 + r.uniform(-16, 18) + 0.00016 * -((x - 466) ** 2) * (-1 if i < 2 else 0)
            M = np.maximum(M, np.clip((q - np.hypot(xx - x, (yy - yb - q * 0.35) * 1.25)) / 7, 0, 1))
        M = np.maximum(M, np.clip((yy - y0 - 34) / 10, 0, 1))
        sh = np.clip((yy - y0 + 70) / 170, 0, 1)[..., None]
        c = np.array(P["cl"][0]) * (1 - sh) + np.array(P["cl"][1]) * sh
        c = c * (1 - 0.2 * i) + np.array(P["base"]) * 0.2 * i
        c = c * (1 + 0.05 * fbm(sd + 5, 30, 20))[..., None]
        m = blur(M, 1.5)[..., None]
        a = a * (1 - m) + c * m
    I, d = canvas(a)

    def feather(b, an, L, W, c0, c1):
        u = np.array((math.cos(an), math.sin(an)))
        n = np.array((-u[1], u[0]))
        t = np.linspace(0, 1, 18)
        w = W * np.sin(np.pi * np.clip(t * 0.86 + 0.1, 0, 1)) ** 0.6 * (1 - t**5)
        bend = n * (10 * (t**2))[:, None] * L / 150
        mid = np.array(b) + u * (t * L)[:, None] + bend * (-1 if u[0] < 0 else 1) * 0.9
        p = np.vstack([mid + n * w[:, None] / 2, (mid - n * w[:, None] / 2)[::-1]])
        d.polygon([tuple(q * K) for q in p], fill=c0)
        d.line([tuple(q * K) for q in p[:18]], fill=c1, width=K)
        d.line([tuple(q * K) for q in mid[:-2]], fill=c1, width=max(1, K - 1))

    hi, lo = np.array(P["w"][0]), np.array(P["w"][1])
    mix = lambda t: tuple(int(v) for v in hi * (1 - t) + lo * t)
    for s in (-1, 1):
        arm = spline([(cx + s * 12, 292), (cx + s * 62, 214), (cx + s * 142, 142), (cx + s * 236, 120), (cx + s * 300, 150)], 30)
        N = len(arm)
        for row, (cnt, L0, L1, W, sh) in enumerate(((21, 150, 250, 30, 0.62), (20, 100, 150, 26, 0.36), (19, 58, 82, 22, 0.14), (17, 30, 40, 17, 0.0))):
            for j in range(cnt):
                f = j / (cnt - 1)
                b = arm[int((0.10 + 0.90 * f) * (N - 1))] + np.array((0, 4 + row * -1))
                deg = np.interp(f, [0, 0.35, 0.75, 1], [78, 74, 52, 14])
                an = math.radians(deg) if s > 0 else math.pi - math.radians(deg)
                feather(b, an, L0 + (L1 - L0) * f**1.1 * (1 if f < 0.9 else 0.93), W, mix(sh + 0.18 * (j % 2) * 0.5 + 0.12 * (1 - f)), mix(min(1, sh + 0.5)))
        tube(d, [tuple(p) for p in arm[::18]], [16, 20, 18, 14, 8], mix(0))
    # the figure, seen from behind, in a long robe
    r0, r1 = map(lambda q: np.array(q, float), P["robe"])
    rb = lambda t: tuple(int(v) for v in r0 * (1 - t) + r1 * t)
    d.polygon(
        [
            (x * K, y * K)
            for x, y in spline(
                [
                    (cx - 15, 262),
                    (cx - 25, 282),
                    (cx - 22, 330),
                    (cx - 28, 400),
                    (cx - 46, 480),
                    (cx - 64, 566),
                    (cx - 26, 586),
                    (cx + 8, 574),
                    (cx + 40, 592),
                    (cx + 66, 560),
                    (cx + 44, 478),
                    (cx + 27, 400),
                    (cx + 22, 330),
                    (cx + 25, 282),
                    (cx + 15, 262),
                ]
            )
        ],
        fill=rb(0.35),
    )
    for i, (x0, x1, y1) in enumerate(((-12, -44, 570), (-5, -20, 580), (3, 6, 574), (9, 28, 584), (14, 50, 566))):
        L = spline([(cx + x0, 310), (cx + x0 * 1.2, 400), (cx + x1, y1)])
        d.line([tuple(q * K) for q in L], fill=rb(0.8 if i % 2 else 0.05), width=5 * K if i % 2 == 0 else 3 * K)
    for s in (-1, 1):
        tube(d, [(cx + s * 20, 282), (cx + s * 40, 330), (cx + s * 58, 372)], [17, 15, 9], rb(0.2 if s < 0 else 0.5))
    tube(d, [(cx, 270), (cx, 250)], [16, 14], rb(0.5))
    hair = tuple(int(v) for v in np.array(P["base"]) * 0.9 + np.array((40, 24, 14)))
    d.ellipse([(cx - 16) * K, (214) * K, (cx + 16) * K, (254) * K], fill=hair)
    d.polygon([((cx + p) * K, y * K) for p, y in ((-16, 234), (-19, 272), (-8, 290), (0, 284), (9, 292), (19, 270), (16, 234))], fill=hair)
    a = back(I)
    hr = np.hypot((xx - cx) / 46, (yy - 196) / 13)
    h = np.exp(-(((hr - 1) / 0.10) ** 2))
    a = a + h[..., None] * np.array((255, 236, 170)) * 0.95 + blur(h, 9)[..., None] * np.array((255, 214, 130)) * 0.9
    g = np.clip((yy - 600) / 100, 0, 1)
    a = over(a, P["base"], g * 0.95)
    return paper(a)


def asleep(a):
    """The feathers and the halo."""
    return quiet(a, 150, 0.34, 0, 600)
