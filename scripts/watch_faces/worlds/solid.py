"""Solid shapes, lit by one light: each is a function that says how far any point is from the surface."""

from worlds.lib import *

length = lambda q: np.linalg.norm(q, axis=1)
unit = lambda v: np.array(v, float) / np.linalg.norm(v)


def ball(p, c, r):
    return length(p - np.array(c)) - r


def egg(p, c, r):
    """A ball stretched by a different amount each way."""
    q = (p - np.array(c)) / np.array(r)
    return (length(q) - 1) * min(r)


def block(p, c, b, r=0.03):
    q = np.abs(p - np.array(c)) - (np.array(b) - r)
    return length(np.maximum(q, 0)) + np.minimum(q.max(1), 0) - r


def rod(p, a, b, ra, rb=None):
    """A rounded rod from a to b that may taper."""
    a, b = np.array(a, float), np.array(b, float)
    t = np.clip((p - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1)
    return length(p - a - t[:, None] * (b - a)) - (ra + ((ra if rb is None else rb) - ra) * t)


def drum(p, a, b, r, edge=0.02):
    """A flat-ended cylinder from a to b."""
    a, b = np.array(a, float), np.array(b, float)
    n = (b - a) / np.linalg.norm(b - a)
    q = p - (a + b) / 2
    h = q @ n
    w = np.stack([length(q - h[:, None] * n) - r + edge, np.abs(h) - np.linalg.norm(b - a) / 2 + edge], 1)
    return length(np.maximum(w, 0)) + np.minimum(w.max(1), 0) - edge


def soft(a, b, k):
    """Two shapes melted together."""
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b * (1 - h) + a * h - k * h * (1 - h)


def trace(shape, eye, target, light, zoom=0.45, at=(466, 300), roll=0.0, bottom=S, reach=30.0, steps=90):
    """What a camera sees of a shape: where it covers the picture, and for each of those points its place, its slope, the
    way it is seen, how well the light reaches it and how open it is."""
    eye, target = np.array(eye, float), np.array(target, float)
    f = unit(target - eye)
    r = unit(np.cross(f, (math.sin(roll), math.cos(roll), 0)))
    u = np.cross(r, f)
    px, py = np.meshgrid(np.arange(S), np.arange(bottom))
    d = f + ((px - at[0]) / 466 * zoom)[..., None] * r - ((py - at[1]) / 466 * zoom)[..., None] * u
    d = (d / np.linalg.norm(d, axis=-1, keepdims=True)).reshape(-1, 3)
    far = np.full(len(d), 0.5)
    act = np.arange(len(d))
    hit = np.zeros(len(d), bool)
    for _ in range(steps):
        q = shape(eye + d[act] * far[act][:, None])
        far[act] += q * 0.92
        on = q < 0.004
        hit[act[on]] = True
        act = act[~on & (far[act] < reach)]
        if not len(act):
            break
    j = np.where(hit)[0]
    p = eye + d[j] * far[j][:, None]
    e = np.eye(3) * 0.005
    n = np.stack([shape(p + e[i]) - shape(p - e[i]) for i in range(3)], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    light = unit(light)
    shade, t = np.ones(len(j)), np.full(len(j), 0.06)
    for _ in range(20):
        q = shape(p + n * 0.02 + light * t[:, None])
        shade = np.minimum(shade, np.clip(q * 12 / t, 0, 1))
        t += np.clip(q, 0.04, 0.5)
    lit = np.clip(n @ light, 0, 1) * shade
    near = np.clip(shape(p + n * 0.15) / 0.15, 0, 1)
    rim = np.clip(1 + (n * d[j]).sum(1), 0, 1)
    return dict(j=j, p=p, n=n, d=d[j], lit=lit, open=near, rim=rim, shape=(bottom, S))


def lay(a, t, colour):
    """Puts a traced shape with these colours over a picture, with smooth edges. Also returns its cover."""
    h, w = t["shape"]
    cover = np.zeros(h * w)
    cover[t["j"]] = 1
    cover = cover.reshape(h, w)
    c = np.zeros((h * w, 3))
    c[t["j"]] = colour.clip(0, 255)
    c = c.reshape(h, w, 3)
    weight = blur(cover, 0.7)
    c = np.stack([blur(c[..., i], 0.7) for i in range(3)], -1) / (weight[..., None] + 1e-6)
    m = np.zeros((S, S))
    m[:h] = np.clip((weight - 0.25) / 0.5, 0, 1)
    full = np.zeros((S, S, 3))
    full[:h] = c
    return a * (1 - m[..., None]) + full * m[..., None], m


def spread(t, v):
    """Values at the traced points, as a picture."""
    h, w = t["shape"]
    o = np.zeros(h * w)
    o[t["j"]] = v
    full = np.zeros((S, S))
    full[:h] = o.reshape(h, w)
    return full
