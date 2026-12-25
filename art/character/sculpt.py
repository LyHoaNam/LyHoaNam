"""Small sculpting kit for build_character_v2.py.

Soft forms are signed distance fields (numpy) blended with smooth unions, meshed with
surface nets and projected back onto the field, so surfaces and normals are exact.
Coordinates are glTF: +X right, +Y up, +Z forward; `to_blender` converts at the end.
"""
import numpy as np

F = np.float32


def arr(p):
    return np.asarray(p, dtype=F)


def length(v):
    return np.sqrt((v * v).sum(-1))


def unit(v):
    v = np.asarray(v, dtype=np.float64)
    return v / np.maximum(np.sqrt((v * v).sum(-1, keepdims=True)), 1e-9)


def smin(a, b, k):
    h = np.clip(k - np.abs(a - b), 0, None) / k
    return np.minimum(a, b) - h * h * k * .25


def smax(a, b, k):
    return -smin(-a, -b, k)


def rotation(x=0, y=0, z=0):
    """Rotation matrix from degrees, applied X, then Y, then Z."""
    x, y, z = np.radians([x, y, z])
    rx = np.array([[1, 0, 0], [0, np.cos(x), -np.sin(x)], [0, np.sin(x), np.cos(x)]])
    ry = np.array([[np.cos(y), 0, np.sin(y)], [0, 1, 0], [-np.sin(y), 0, np.cos(y)]])
    rz = np.array([[np.cos(z), -np.sin(z), 0], [np.sin(z), np.cos(z), 0], [0, 0, 1]])
    return rz @ ry @ rx


def ellipsoid(p, center, radii, turn=None):
    q = p - arr(center)
    if turn is not None:
        q = q @ arr(turn)  # inverse rotation
    r = arr(radii)
    k0 = length(q / r)
    k1 = length(q / (r * r))
    return k0 * (k0 - 1) / np.maximum(k1, 1e-6)


def capsule(p, a, b, ra, rb=None):
    a, b = arr(a), arr(b)
    rb = ra if rb is None else rb
    ab = b - a
    t = np.clip(((p - a) @ ab) / (ab @ ab), 0, 1)
    return length(p - a - t[:, None] * ab) - (ra + (rb - ra) * t)


def chain(p, points, radii, k=.04):
    d = None
    for a, b, ra, rb in zip(points[:-1], points[1:], radii[:-1], radii[1:]):
        c = capsule(p, a, b, ra, rb)
        d = c if d is None else smin(d, c, k)
    return d


def rounded_box(p, center, half, r, turn=None):
    q = p - arr(center)
    if turn is not None:
        q = q @ arr(turn)
    q = np.abs(q) - arr(half) + r
    return length(np.maximum(q, 0)) + np.minimum(q.max(-1), 0) - r


def gradient(f, p, e=2e-3):
    g = np.empty(p.shape, F)
    for axis in range(3):
        o = np.zeros(3, F)
        o[axis] = e
        g[:, axis] = f(p + o) - f(p - o)
    return unit(g).astype(F)


def polygonize(f, low, high, step, project=3):
    """Surface nets over a box. Returns vertices, outward quads and field normals."""
    low, high = arr(low), arr(high)
    n = np.ceil((high - low) / step).astype(int) + 1
    axes = [low[i] + np.arange(n[i], dtype=F) * step for i in range(3)]
    # Coarse pass: only evaluate blocks near the surface.
    d = np.empty(n, F)
    for i in range(0, n[0], 16):
        x = axes[0][i:i + 16]
        g = np.stack(np.meshgrid(x, axes[1], axes[2], indexing='ij'), -1).reshape(-1, 3)
        d[i:i + 16] = f(g).reshape(len(x), n[1], n[2])
    inside = d < 0
    c = tuple(slice(0, m - 1) for m in n)
    total = np.zeros(n - 1, np.int8)
    for ox in (0, 1):
        for oy in (0, 1):
            for oz in (0, 1):
                total += inside[ox:n[0] - 1 + ox, oy:n[1] - 1 + oy, oz:n[2] - 1 + oz]
    active = (total > 0) & (total < 8)
    index = np.full(n - 1, -1, np.int64)
    cells = np.argwhere(active)
    index[active] = np.arange(len(cells))
    summed = np.zeros((len(cells), 3), np.float64)
    count = np.zeros(len(cells))
    corners = [(x, y, z) for x in (0, 1) for y in (0, 1) for z in (0, 1)]
    for a in corners:
        for axis in range(3):
            if a[axis]:
                continue
            b = list(a)
            b[axis] = 1
            da = d[cells[:, 0] + a[0], cells[:, 1] + a[1], cells[:, 2] + a[2]]
            db = d[cells[:, 0] + b[0], cells[:, 1] + b[1], cells[:, 2] + b[2]]
            hit = (da < 0) != (db < 0)
            t = da / np.where(hit, da - db, 1)
            point = np.tile(np.array(a, float), (len(cells), 1))
            point[:, axis] += t
            summed[hit] += point[hit]
            count[hit] += 1
    v = (low + (cells + summed / count[:, None]) * step).astype(F)
    faces = []
    for axis in range(3):
        u, w = (axis + 1) % 3, (axis + 2) % 3
        s0 = [slice(None)] * 3
        s1 = [slice(None)] * 3
        s0[axis], s1[axis] = slice(0, -1), slice(1, None)
        crossing = inside[tuple(s0)] != inside[tuple(s1)]
        edge = np.argwhere(crossing)
        edge = edge[(edge[:, u] > 0) & (edge[:, w] > 0) & (edge[:, u] < n[u] - 1) & (edge[:, w] < n[w] - 1)]
        def at(du, dw):
            q = edge.copy()
            q[:, u] -= du
            q[:, w] -= dw
            return index[q[:, 0], q[:, 1], q[:, 2]]
        quad = np.stack([at(1, 1), at(0, 1), at(0, 0), at(1, 0)], -1)
        flip = ~inside[edge[:, 0], edge[:, 1], edge[:, 2]]
        quad[flip] = quad[flip][:, ::-1]
        faces.append(quad)
    faces = np.concatenate(faces)
    for _ in range(project):
        g = gradient(f, v)
        v = v - g * np.clip(f(v), -step, step)[:, None] * .9
    return v, faces, gradient(f, v)


def catmull(points, n):
    """Centripetal-ish resample of a smooth path with natural ends. points: (k, m)."""
    p = np.asarray(points, float)
    p = np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    seg = len(p) - 3
    fine = []
    for t in np.linspace(0, seg, seg * 24 + 1):
        i = min(int(t), seg - 1)
        u = t - i
        a, b, c, d = p[i:i + 4]
        fine.append(.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3))
    fine = np.array(fine)
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(fine[:, :3], axis=0), axis=1))])
    want = np.linspace(0, s[-1], n)
    return np.stack([np.interp(want, s, fine[:, i]) for i in range(fine.shape[1])], -1)


def loft(rings, caps=True, closed=False):
    """Quads through a list of equal-length closed rings, optionally capped with a fan."""
    r = np.asarray(rings, float)
    m, n = r.shape[:2]
    v = r.reshape(-1, 3)
    faces = []
    last = m if closed else m - 1
    for j in range(last):
        k = (j + 1) % m
        for i in range(n):
            h = (i + 1) % n
            faces.append((j * n + i, j * n + h, k * n + h, k * n + i))
    if caps and not closed:
        v = np.vstack([v, r[0].mean(0), r[-1].mean(0)])
        a, b = len(v) - 2, len(v) - 1
        for i in range(n):
            h = (i + 1) % n
            faces.append((a, h, i))
            faces.append((b, (m - 1) * n + i, (m - 1) * n + h))
    return v, faces


def tube(points, radius, n=10, count=24, closed=False, flat=1.0, up=(0, 0, 1), ease=False):
    """Sweep with radius(t) and an optional flattening along `up`."""
    if closed:
        path = np.asarray(points, float)
    else:
        path = catmull(points, 160 if ease else count)
    place = np.linspace(0, 1, count)
    if ease:  # denser rings near rounded ends
        place = .5 - .5 * np.cos(np.pi * place)
        path = np.stack([np.interp(place, np.linspace(0, 1, 160), path[:, i]) for i in range(3)], -1)
    m = len(path)
    tangent = unit(np.roll(path, -1, 0) - np.roll(path, 1, 0)) if closed else unit(np.gradient(path, axis=0))
    rings = []
    for j in range(m):
        u = np.asarray(up(path[j]) if callable(up) else up, float)
        u = unit(u - tangent[j] * (u @ tangent[j]))
        s = np.cross(tangent[j], u)
        r = radius(j / max(m - 1, 1) if closed else place[j]) if callable(radius) else radius
        a = np.arange(n) * 2 * np.pi / n
        rings.append(path[j] + r * (np.cos(a)[:, None] * s + flat * np.sin(a)[:, None] * u))
    return loft(rings, caps=not closed, closed=closed)
