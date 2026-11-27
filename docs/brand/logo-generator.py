"""Generate ArtBid logo concepts as SVG paths: painterly brush strokes and a carved seal.

Brush strokes are polygons built along a smooth centreline with a pressure (width) profile and
slight edge noise, so they read as hand-painted but stay crisp vector paths at any size.
"""
import math
import random
import json
import sys

OUT = sys.argv[1]


def catmull(points, samples=60):
    """Smooth centreline through control points (Catmull-Rom)."""
    pts = [points[0]] + points + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for s in range(samples):
            t = s / samples
            t2, t3 = t * t, t * t * t
            x = 0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3)
            y = 0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3)
            out.append((x, y))
    out.append(points[-1])
    return out


def brush(points, profile, seed=1, rough=0.12, samples=40):
    """Filled brush stroke. profile(t) -> half width at t in [0, 1]."""
    rnd = random.Random(seed)
    line = catmull(points, samples)
    n = len(line)
    left, right = [], []
    # low-frequency edge wobble, like a loaded brush
    phase_l, phase_r = rnd.random() * 6.3, rnd.random() * 6.3
    for i, (x, y) in enumerate(line):
        a = line[max(i - 1, 0)]
        b = line[min(i + 1, n - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        d = math.hypot(dx, dy) or 1
        nx, ny = -dy / d, dx / d
        t = i / (n - 1)
        w = profile(t)
        wl = w * (1 + rough * math.sin(t * 9 + phase_l) * 0.6 + rough * (rnd.random() - 0.5) * 0.5)
        wr = w * (1 + rough * math.sin(t * 7 + phase_r) * 0.6 + rough * (rnd.random() - 0.5) * 0.5)
        left.append((x + nx * wl, y + ny * wl))
        right.append((x - nx * wr, y - ny * wr))
    poly = left + right[::-1]
    return 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in poly) + ' Z'


def taper(start, peak, end, peak_at=0.45, curve=1.0):
    def f(t):
        if t < peak_at:
            u = t / peak_at
            return start + (peak - start) * (math.sin(u * math.pi / 2) ** curve)
        u = (t - peak_at) / (1 - peak_at)
        return peak + (end - peak) * (u ** 1.6)
    return f


def rough_poly(points, seed, amp=0.35, step=1.2):
    """Polygon with chipped, stamped edges (for the seal)."""
    rnd = random.Random(seed)
    out = []
    for i in range(len(points)):
        x1, y1 = points[i]
        x2, y2 = points[(i + 1) % len(points)]
        L = math.hypot(x2 - x1, y2 - y1)
        k = max(2, int(L / step))
        nx, ny = -(y2 - y1) / L, (x2 - x1) / L
        for s in range(k):
            t = s / k
            j = (rnd.random() - 0.5) * 2 * amp
            out.append((x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j))
    return 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in out) + ' Z'


def rect(x, y, w, h):
    return [(x, y), (x + w, y), (x + w, y + h), (x, y + h)]


concepts = {}

# ---- A. Brush monogram: an "A" painted in two strokes, crossed by a gold signature swash
concepts['brush'] = {
    'paths': [
        {'role': 'ink', 'd': brush([(13, 55), (19, 39), (26, 22), (31.5, 9.5)], taper(1.2, 4.6, 1.0, 0.35), seed=3)},
        {'role': 'ink', 'd': brush([(31.5, 9.5), (37, 23), (43, 39), (50.5, 55)], taper(0.9, 3.9, 2.4, 0.6), seed=7)},
        {'role': 'gold', 'd': brush([(5, 41), (20, 37.5), (38, 35.5), (60, 31)], taper(0.6, 3.1, 0.35, 0.4), seed=11, rough=0.18)},
    ],
}

# ---- B. The hanging frame: four sketched sides that overshoot at the corners, a nail, one dab of paint
def side(a, b, seed, w=2.3):
    (x1, y1), (x2, y2) = a, b
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2
    bow = 0.5 if seed % 2 else -0.5
    nx, ny = -(y2 - y1), (x2 - x1)
    L = math.hypot(nx, ny) or 1
    mid = (mx + nx / L * bow, my + ny / L * bow)
    return brush([a, mid, b], taper(w * 0.55, w, w * 0.45, 0.4), seed=seed, rough=0.12, samples=24)

concepts['hanging'] = {
    'paths': [
        {'role': 'wire', 'd': 'M32 6.5 L20 19 M32 6.5 L44 19'},
        {'role': 'gold', 'd': side((14.5, 19.5), (50, 18.6), 41, 2.5)},   # top, overshooting both corners
        {'role': 'gold', 'd': side((47.6, 16.5), (48.4, 58.5), 42, 2.6)}, # right
        {'role': 'gold', 'd': side((50.5, 56.2), (13.8, 57.2), 43, 2.8)}, # bottom
        {'role': 'gold', 'd': side((16.2, 59.5), (16.8, 17.2), 44, 2.4)}, # left
        {'role': 'accent', 'd': brush([(24.5, 46), (29.5, 38), (35.5, 33.5), (40.5, 30.5)], taper(1.3, 4.3, 0.5, 0.35), seed=9, rough=0.22)},
        {'role': 'gold-dot', 'cx': 32, 'cy': 6.5, 'r': 2.4},
    ],
}

# ---- C. The artist's seal: a vermilion chop with "AB" carved out (seal-script letterforms)
seal_outer = rough_poly(rect(6, 6, 52, 52), seed=21, amp=0.55)
def rounded(x, y, w, h, r, k=5):
    pts = []
    for cx, cy, a0 in ((x + w - r, y + r, -90), (x + w - r, y + h - r, 0), (x + r, y + h - r, 90), (x + r, y + r, 180)):
        for i in range(k + 1):
            a = math.radians(a0 + 90 * i / k)
            pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return pts
A = [
    [(12.5, 51), (17.5, 51), (21.2, 17.5), (17.6, 14.8)],   # left leg, leaning in
    [(26.4, 51), (31.4, 51), (27.4, 14.8), (23.8, 17.5)],   # right leg
    [(16.8, 12.6), (28.2, 12.6), (28.6, 17.4), (16.4, 17.4)],  # cap
    [(17.6, 31.5), (27.2, 31.5), (27.6, 36), (17.2, 36)],   # crossbar
]
B = [
    rect(34.5, 12.6, 5, 38.6),
    rounded(36.5, 12.6, 13.8, 18.4, 6.2),
    rounded(36.5, 29.6, 15.2, 21.6, 7.2),
]
B_holes = [rounded(39.5, 17.1, 6.3, 9.4, 3.2), rounded(39.5, 34.1, 7.7, 12.6, 3.8)]
carved = [rough_poly(r, seed=31 + i, amp=0.26, step=0.9) for i, r in enumerate(A + B)]
holes = [rough_poly(r, seed=51 + i, amp=0.22, step=0.9) for i, r in enumerate(B_holes)]
concepts['seal'] = {
    'paths': [{'role': 'accent', 'd': seal_outer}] + [{'role': 'carve', 'd': d} for d in carved] + [{'role': 'accent', 'd': d} for d in holes],
}

json.dump(concepts, open(OUT, 'w'))
print('ok', {k: sum(len(p.get('d', '')) for p in v['paths']) for k, v in concepts.items()})
