"""A dragon's eye among its scales. The pupil opens as the light goes."""

from worlds.lib import *

LOOKS = {
    # the scales, dark to light and their shine, then the eye from the middle ring out, its glow, and half the pupil's width
    "dawn": (((40, 44, 66), (66, 72, 98), (112, 98, 110), (240, 226, 236)), (226, 176, 120), (150, 84, 96), (255, 236, 196), 50),
    "day": (((16, 52, 44), (26, 84, 66), (44, 104, 70), (190, 230, 190)), (244, 150, 26), (198, 74, 12), (255, 226, 110), 30),
    "dusk": (((64, 16, 18), (104, 28, 24), (140, 56, 30), (255, 206, 170)), (250, 176, 40), (206, 90, 10), (255, 240, 130), 52),
    "night": (((36, 20, 42), (62, 30, 58), (90, 40, 60), (240, 190, 210)), (96, 206, 190), (22, 110, 130), (214, 255, 220), 78),
}


def draw(k):
    skin, irisA, irisB, irisC, pw = LOOKS[k]
    cx, cy = 466, 318
    X = xx - cx
    Y = yy - cy
    W = 318.0
    yu = -172 * (1 - (X / W) ** 2).clip(0) ** 0.8
    yl = 128 * (1 - (X / W) ** 2).clip(0) ** 0.95
    yu = yu + X * -0.05
    yl = yl + X * -0.05
    eye = (np.abs(X) < W) & (Y > yu) & (Y < yl)
    d = edt(~eye)
    ins = edt(eye)
    # scales, in rows that wrap the eye
    th = np.arctan2(Y * 1.35, X)
    v = np.log1p((d + 8) / 70) * 5.2
    H = np.full((S, S), -1.0)
    ID = np.zeros((S, S))
    warp = 0.10 * noise(S, S, 40, 40, 2)
    v = v + warp * 0.5
    n = 30
    for k in range(-1, 14):
        u = (th / (2 * np.pi) + 0.5) * n + (k % 2) * 0.5 + warp * 0.25
        c = np.floor(u)
        fu = (u - c - 0.5) * 2
        fv = (v - k) / 1.75  # each scale hangs over the next row out
        m = (fv > 0) & (fv < 1)
        q = np.abs(fu) ** 2.4 + np.clip((fv - 0.35) / 0.65, 0, 1) ** 2.2
        on = m & (q < 1)
        h = (1 - q) ** 0.5 * (1.0 - 0.25 * fv) + 0.42 * np.exp(-((fu / 0.16) ** 2)) * (1 - fv)
        up = on & (H < 0)
        H[up] = h[up]
        ID[up] = (c + k * 57.3)[up]
    H[H < 0] = 0
    h = blur(H, 1.3)
    gy, gx = np.gradient(h)
    nz = 1 / np.sqrt(1 + (gx * 16) ** 2 + (gy * 16) ** 2)
    L = (-gx * 16 * -0.45 - gy * 16 * -0.75 + 0.55) * nz
    rnd = np.random.default_rng(5).random(4000)
    r = rnd[(ID.astype(int) % 4000)]
    base = np.stack([np.interp(r, [0, 0.5, 1], [skin[i][j] for i in range(3)]) for j in range(3)], -1)
    lit = np.clip(L, 0, 1.3)
    im = base * (0.16 + 1.05 * lit)[..., None] + np.array(skin[3]) * (np.clip(L - 0.72, 0, 1) ** 2 * 5)[..., None]
    im *= (0.35 + 0.65 * np.clip(H * 1.8, 0, 1))[..., None]
    im *= (1 + 0.10 * noise(S, S, 2, 2, 8))[..., None]
    im *= (1 - 0.62 * np.exp(-d / 13))[..., None]
    im += np.array(irisB) * (0.26 * np.exp(-d / 46) * (0.3 + lit))[..., None]
    # brow shade and edge falloff
    im *= (1 - 0.80 * np.clip((np.hypot(X * 0.95, Y) - 250) / 250, 0, 1))[..., None]
    im *= (1 - 0.86 * np.clip((yy - 545) / 110, 0, 1))[..., None]
    # eyeball
    R = np.hypot(X, Y * 1.0)
    A = np.arctan2(Y, X)
    r0 = 205

    def polar(seed, na, sr):
        g = noise(400, 1440, sr, na, seed)
        return map_coordinates(g, [np.clip(R / r0 * 380, 0, 399), (A / (2 * np.pi) + 0.5) * 1439], order=1, mode="wrap")

    f = polar(3, 1.6, 26) * 0.5 + polar(4, 4, 10) * 0.35 + polar(5, 12, 30) * 0.3
    q = np.clip(R / r0, 0, 1)
    col = np.stack([np.interp(q, [0, 0.28, 0.55, 0.85, 1], [irisC[j], irisC[j], irisA[j], irisB[j], irisB[j] * 0.25]) for j in range(3)], -1)
    col = col * (1 + 0.34 * f)[..., None] + np.array(irisC) * (np.clip(f - 1.0, 0, 2) * 0.35 * (1 - q))[..., None]
    white = np.array(irisB) * 0.16 + np.array((16, 12, 8))
    outside = np.clip((R - r0) / 10, 0, 1)[..., None]
    col = col * (1 - outside) + white * outside
    pup = np.clip((pw * (1 - (Y / 158) ** 2).clip(0) ** 0.75 - np.abs(X + 4 * np.sin(Y / 40))) / 3 + 0.5, 0, 1)
    halo = np.exp(-np.clip(np.abs(X) - pw * (1 - (Y / 158) ** 2).clip(0), 0, None) / 16)
    col = col + np.array(irisC) * (halo * 0.35)[..., None]
    col = col * (1 - pup[..., None]) + np.array((3, 3, 4)) * pup[..., None]
    sh = np.clip((Y - yu) / 95, 0, 1) ** 0.8
    col *= (0.18 + 0.82 * sh)[..., None] * (0.45 + 0.55 * np.clip(ins / 26, 0, 1))[..., None]
    g = np.exp(-(((X + 74) / 30) ** 2) - ((Y + 62) / 20) ** 2) * 1.0
    g = np.clip(g * 1.8 - 0.5, 0, 1)
    col = col * (1 - g[..., None] * 0.9) + np.array((255, 250, 238)) * (g * 0.9)[..., None]
    g = np.exp(-(((X - 70) / 70) ** 2) - ((Y - 74) / 10) ** 2) * 0.25
    col += np.array((255, 240, 210)) * g[..., None]
    e = np.clip(ins / 1.6, 0, 1)[..., None]
    im = im * (1 - e) + col * e
    wet = np.exp(-(((Y - yl + 5) / 3) ** 2)) * (np.abs(X) < W * 0.86) * 0.45
    im += np.array((255, 230, 190)) * wet[..., None]
    return im


def asleep(a):
    """The iris alone, glowing in the dark."""
    return quiet(a, 40, 0.34) * np.clip((206 - np.hypot(xx - 466, yy - 318)) / 16, 0, 1)[..., None]
