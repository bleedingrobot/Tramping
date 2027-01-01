"""What the fantasy and sci-fi faces share: curves, tentacles, wings, the moon and starry skies. Pictures are S across."""

import math

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import distance_transform_edt as edt, gaussian_filter as blur, map_coordinates

import bake
from art import S, arr, fbm, noise, pic, xx, yy

K = 3


def spline(P, n=40):
    P = np.array(P, float)
    Q = np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    t = np.linspace(0, 1, n, endpoint=False)[:, None]
    o = []
    for i in range(1, len(Q) - 2):
        a, b, c, d = Q[i - 1 : i + 3]
        o.append(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3))
    return np.vstack(o + [P[-1:]])


def tube(d, P, W, fill, n=40, scale=K):
    L = spline(P, n)
    w = np.interp(np.linspace(0, 1, len(L)), np.linspace(0, 1, len(W)), W)
    g = np.gradient(L, axis=0)
    g /= np.linalg.norm(g, axis=1, keepdims=True) + 1e-9
    N = np.stack([-g[:, 1], g[:, 0]], 1)
    a = L + N * w[:, None] / 2
    b = L - N * w[:, None] / 2
    d.polygon([tuple(p * scale) for p in np.vstack([a, b[::-1]])], fill=fill)
    for i in range(0, len(L), 2):
        r = w[i] / 2 * scale
        x, y = L[i] * scale
        d.ellipse([x - r, y - r, x + r, y + r], fill=fill)
    return L, N, w


def quad(a, c, b, n=16):
    t = np.linspace(0, 1, n)[:, None]
    a, b, c = map(lambda q: np.array(q, float), (a, b, c))
    return (1 - t) ** 2 * a + 2 * t * (1 - t) * c + t * t * b


def wing(d, sh, el, wr, tips, root, fill, rib=None, scale=K, sag=0.33):
    wr_ = np.array(wr, float)
    E = [np.array(sh, float)]
    E += list(quad(sh, (np.array(sh) + np.array(el)) / 2 + np.array((0, -4)), el))
    E += list(quad(el, (np.array(el) + np.array(wr)) / 2, wr))
    E += list(quad(wr, (wr_ + np.array(tips[0])) / 2 + np.array((0, -16)), tips[0]))
    for a, b in zip(tips, list(tips[1:]) + [root]):
        m = (np.array(a) + np.array(b)) / 2
        E += list(quad(a, m + (wr_ - m) * sag, b))
    d.polygon([tuple(p * scale) for p in E], fill=fill)
    for p, q, w in ((sh, el, 13), (el, wr, 10)):
        tube(d, [p, (np.array(p) + np.array(q)) / 2, q], [w, w * 0.8, w * 0.7], fill)
    d.polygon([((wr_ + np.array(o)) * scale).tolist().__class__(((wr_ + np.array(o)) * scale).tolist()) and tuple((wr_ + np.array(o)) * scale) for o in ((-5, 2), (-3, -20), (5, 0))], fill=fill)
    if rib:
        for t in tips:
            L = quad(wr, (wr_ + np.array(t)) / 2 + np.array((0, -10)), t)
            d.line([tuple(p * scale) for p in L], fill=rib, width=int(2.2 * scale), joint="curve")


def moon(a, cx, cy, R, tint, bright=1.0):
    M = Image.open(bake.FONTS / "moon.jpg").convert("L")
    q = np.asarray(M)
    r = q > 14
    Y = np.where(r.sum(1) > 30)[0]
    X = np.where(r.sum(0) > 30)[0]
    m = np.asarray(M.crop((X[0], Y[0], X[-1], Y[-1])).rotate(180).resize((2 * R, 2 * R), Image.LANCZOS)).astype(float)
    f = np.zeros((S + 4 * R, S + 4 * R))
    f[cy + R : cy + 3 * R, cx + R : cx + 3 * R] = m
    f = f[2 * R : 2 * R + S, 2 * R : 2 * R + S]
    c = np.clip(R - 1 - np.hypot(xx - cx, yy - cy), 0, 1)[..., None]
    v = (np.clip((f - 18) / 150, 0, 1.0) ** 0.8)[..., None]
    T = np.array(tint, float)
    warm = tint[0] > tint[2] + 40
    l = (T * np.array((0.80, 0.50, 0.42) if warm else (0.45, 0.5, 0.58)) * (1 - v) + T * v) * bright
    return a * (1 - c) + l * c


def grad(stops, cols, v):
    return np.stack([np.interp(v, stops, [c[j] for c in cols]) for j in range(3)], -1)


def stars(a, n, seed, top=1.0, k=230):
    r = np.random.default_rng(seed)
    s = np.zeros((S, S))
    for _ in range(n):
        s[r.integers(0, int(S * top)), r.integers(0, S)] = r.power(0.3)
    return a + (blur(s, 0.75) * 4.2 * k)[..., None]


def canvas(a):
    I = pic(a).resize((S * K, S * K), Image.BICUBIC)
    return I, ImageDraw.Draw(I)


def back(I):
    return arr(I.resize((S, S), Image.LANCZOS))


def over(a, c, m):
    m = m[..., None]
    return a * (1 - m) + np.array(c, float) * m


def paper(a):
    """A very fine grain."""
    return a * (1 + 0.012 * noise(S, S, 1, 1, 4))[..., None]


def quiet(a, floor, gain, top=0, bottom=612, soft=40):
    """For the lowered wrist: only the brightest parts of a picture, dimmed, and nothing behind the time or at the rim."""
    l = a.max(-1, keepdims=True).clip(1)
    keep = ((l - floor) / (255 - floor)).clip(0, 1) * gain
    fade = np.clip((bottom - yy) / soft, 0, 1) * np.clip((yy - top) / soft, 0, 1) * np.clip((452 - np.hypot(xx - 466, yy - 466)) / 20, 0, 1)
    return a.clip(0, 255) * keep * fade[..., None]


def flip(P):
    """The same points on the other side of the middle."""
    return [(-x, y) for x, y in P]


def put(P, x, y, k=1.0, turn=0.0):
    """Points drawn around nothing, made k times as big, turned, and set down at x, y."""
    c, s = math.cos(turn) * k, math.sin(turn) * k
    return [(x + u * c - v * s, y + u * s + v * c) for u, v in P]


def outline(*parts):
    """One outline from curves. Each part is the points it goes smoothly through, and corners come where parts meet."""
    return [tuple(p) for part in parts for p in spline(part, 14)]


def fill(d, P, colour):
    d.polygon([(x * K, y * K) for x, y in P], fill=colour)


def mask(shapes):
    """The cover, from 0 to 1, of a drawing given as a function that draws in white."""
    I = Image.new("L", (S * K, S * K))
    shapes(ImageDraw.Draw(I))
    return np.asarray(I.resize((S, S), Image.LANCZOS)).astype(float) / 255
