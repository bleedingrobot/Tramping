"""A black hole. Light is followed back from the eye, round the hole, to the glowing disc and the stars behind."""

from worlds.lib import *

LOOKS = {
    # how much of the traced red, green and blue goes into each colour
    "dawn": ((1, 0, 0), (0, 0.55, 0), (0.5, 0, 0.55)),
    "day": ((1, 0, 0), (0, 1, 0), (0, 0, 1)),
    "dusk": ((1.08, 0, 0), (0, 0.66, 0), (0, 0, 0.62)),
    "night": ((0, 0, 0.75), (0, 0.9, 0), (1.1, 0, 0)),
}


def trace(N=700, tilt=81, dist=24.0, fov=0.50, cy=0.345, roll=-14):
    # light bent round a black hole (radius 1), followed back from the eye
    yy_, xx_ = np.mgrid[0:N, 0:N]
    u = (xx_ / N - 0.5) * fov * 2
    v = -(yy_ / N - cy) * fov * 2
    r = math.radians(roll)
    u, v = u * math.cos(r) - v * math.sin(r), u * math.sin(r) + v * math.cos(r)
    t = math.radians(90 - tilt)
    cam = np.array((0, -dist * math.cos(t), dist * math.sin(t)))
    f = -cam / dist
    right = np.array((1, 0, 0.0))
    up = np.cross(right, f)
    d = f + u[..., None] * right + v[..., None] * up
    d /= np.linalg.norm(d, axis=-1, keepdims=True)
    p = np.broadcast_to(cam, d.shape).reshape(-1, 3).copy()
    d = d.reshape(-1, 3).copy()
    h2 = (np.cross(p, d) ** 2).sum(-1)
    sky = np.zeros((N * N, 3))
    esc = np.zeros(N * N, bool)
    out = np.zeros((N * N, 3))
    alpha = np.ones(N * N)
    idx = np.arange(N * N)
    tex = noise(260, 1800, 1.1, 90, 3) * 0.6 + noise(260, 1800, 3, 30, 4) * 0.5
    for i in range(620):
        r = np.sqrt((p**2).sum(-1))
        st = np.clip(0.10 * (r - 0.6), 0.02, 0.6)[:, None]
        a = lambda q: -1.5 * h2[:, None] * q / ((q**2).sum(-1) ** 2.5)[:, None]
        k1 = a(p)
        pm = p + d * st / 2
        vm = d + k1 * st / 2
        k2 = a(pm)
        pn = p + vm * st
        dn = d + k2 * st
        c = p[:, 2] * pn[:, 2] < 0
        if c.any():
            s = (p[c, 2] / (p[c, 2] - pn[c, 2]))[:, None]
            q = p[c] + (pn[c] - p[c]) * s
            R = np.hypot(q[:, 0], q[:, 1])
            on = (R > 2.7) & (R < 11.5)
            if on.any():
                j = idx[c][on]
                R = R[on]
                q = q[on]
                vv = dn[c][on]
                vv = vv / np.linalg.norm(vv, axis=-1, keepdims=True)
                ph = np.arctan2(q[:, 1], q[:, 0])
                x = (R - 2.7) / 8.8
                n = map_coordinates(tex, [x * 259, ((ph + 5.0 / R**0.5 * 1.5) / (2 * np.pi) % 1) * 1799], order=1, mode="wrap")
                be = 0.62 / np.sqrt(R - 1) * 1.15
                los = (-np.sin(ph) * vv[:, 0] + np.cos(ph) * vv[:, 1]) * -1
                dop = (1 / (1 - be * los)) * np.sqrt(1 - 1 / R)
                b = np.clip(x / 0.03, 0, 1) * (1 - x) ** 1.7 * (R / 2.7) ** -1.0 * np.clip(1 + 0.55 * n, 0.08, 2.6) * dop**2.6 * 1.5
                T = np.clip((R / 2.7) ** -0.6 * dop * 0.95, 0, 1.5)
                col = np.stack([np.interp(T, [0.2, 0.45, 0.7, 1, 1.4], C) for C in ((110, 214, 255, 255, 214), (26, 88, 170, 228, 232), (20, 24, 70, 178, 255))], -1)
                out[j] += alpha[j][:, None] * col * b[:, None]
                alpha[j] *= np.clip(1 - b * 1.1, 0.12, 1)
        p, d = pn, dn
        r = np.sqrt((p**2).sum(-1))
        gone = r < 1.02
        far = r > dist + 3
        if far.any():
            j = idx[far]
            w = d[far]
            w = w / np.linalg.norm(w, axis=-1, keepdims=True)
            sky[j] = w
            esc[j] = True
        keep = ~(gone | far)
        p, d, h2, idx = p[keep], d[keep], h2[keep], idx[keep]
        if not len(idx):
            break
    return out, alpha, sky, esc


def light():
    N = 700
    o, al, w, esc = trace(N)
    # a few real-looking stars and a faint nebula, seen through the bent light
    lon = np.arctan2(w[:, 0], w[:, 1])
    lat = np.arcsin(w[:, 2].clip(-1, 1))
    g = fbm(3, 90, 50)
    nb = map_coordinates(g, [(lat * 380) % S, (lon * 380) % S], order=1, mode="wrap")
    nb2 = map_coordinates(fbm(8, 70, 70), [(lat * 380) % S, (lon * 380) % S], order=1, mode="wrap")
    back = np.clip(nb * 0.5 + 0.35, 0, 1)[:, None] ** 2 * np.array((30, 26, 64)) + np.clip(nb2 * 0.6, 0, 1)[:, None] ** 2 * np.array((54, 18, 40))
    st = np.zeros((S, S))
    r = np.random.default_rng(2)
    for _ in range(900):
        st[r.integers(0, S), r.integers(0, S)] = r.power(0.35)
    st = blur(st, 0.8) * 5
    back += map_coordinates(st, [(lat * 760) % S, (lon * 760) % S], order=1, mode="wrap")[:, None] * np.array((210, 220, 255))
    im = (o + back * esc[:, None] * al[:, None]).reshape(N, N, 3)
    im = arr(pic(im).resize((S, S), Image.LANCZOS)) * 0.5 + np.stack([np.asarray(Image.fromarray(im[..., j].astype(np.float32)).resize((S, S), Image.LANCZOS)) for j in range(3)], -1) * 0.5
    gl = sum(np.stack([blur(im[..., j], s) for j in range(3)], -1) * k for s, k in ((6, 0.25), (24, 0.28), (70, 0.3)))
    im = im + gl
    im = 255 * (1 - np.exp(-im / 150))
    return im


SEEN = []


def draw(k):
    if not SEEN:
        SEEN.append(light())  # slow, and the same for every look
    a = SEEN[0] @ np.array(LOOKS[k], float).T
    return a * (1 - 0.75 * np.clip((yy - 590) / 110, 0, 1))[..., None]


def asleep(a):
    """The brightest of the ring."""
    return quiet(a, 110, 0.38, 0, 612)
