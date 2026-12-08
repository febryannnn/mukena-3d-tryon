"""Tekstur dua mukena wanita (motif ditiru secara prosedural dari foto rujukan, bukan menyalin fotonya).

Motif telekung dilukis memakai posisi 3D tiap piksel (cape.grid), jadi ukuran dan letaknya di
badan sama dengan di foto dan tidak melar.

Jalankan: python3 scripts/mukena_textures.py   → generated-assets/mukena/human/*.png
"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cape import grid

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "generated-assets/mukena/human")
W, H = 2048, 1024
GREY = "#7e869e"


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


# ---------------------------------------------------------------- cap motif (RGBA)

def canvas(s):
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    return im, ImageDraw.Draw(im)


def stamp_flower(seed, s=256):
    """Bunga besar berkelopak halus (seperti matahari) pada batik."""
    rnd = random.Random(seed)
    im, d = canvas(s)
    c = s / 2
    tan, deep = rnd.choice([("#c4a47e", "#7a4a30"), ("#b58f6c", "#6d3c25"), ("#a87c5c", "#653320")])

    def petal(a, r0, r1, half, color):
        mid = (r0 + r1) * 0.55
        pt = lambda r, off: (c + math.cos(a) * r - math.sin(a) * off, c + math.sin(a) * r + math.cos(a) * off)
        d.polygon([pt(r0, 0), pt(mid, half), pt(r1, 0), pt(mid, -half)], fill=color)
        d.line([pt(r0, 0), pt(r1 * 0.92, 0)], fill=(*rgb(deep), 255), width=2)

    n = rnd.choice([16, 18])
    for i in range(n):
        petal(i * math.tau / n + math.pi / n, s * 0.12, s * 0.40, s * 0.028, (*rgb(deep), 255))
    for i in range(n):
        petal(i * math.tau / n, s * 0.10, s * 0.49, s * 0.042, (*rgb(tan), 255))
    d.ellipse([c - s * 0.13, c - s * 0.13, c + s * 0.13, c + s * 0.13], fill=(*rgb(deep), 255))
    for i in range(10):
        a = i * math.tau / 10
        petal(a, 0, s * 0.11, s * 0.022, (*rgb(tan), 255))
    d.ellipse([c - s * 0.03, c - s * 0.03, c + s * 0.03, c + s * 0.03], fill=(*rgb(deep), 255))
    return im


def stamp_blob(seed, s=128):
    """Tutul macan: inti emas-cokelat dikelilingi bercak gelap tak beraturan."""
    rnd = random.Random(seed)
    im, d = canvas(s)
    c = s / 2

    def blob(cx, cy, r, color, sq=1.0):
        n, rot = 10, rnd.uniform(0, math.tau)
        pts = []
        for i in range(n):
            a = i * math.tau / n
            rr = r * rnd.uniform(0.6, 1.2)
            x, y = math.cos(a) * rr, math.sin(a) * rr * sq
            pts.append((cx + x * math.cos(rot) - y * math.sin(rot), cy + x * math.sin(rot) + y * math.cos(rot)))
        d.polygon(pts, fill=(*rgb(color), 255))

    blob(c, c, s * 0.24, rnd.choice(["#a8621f", "#8c4a18", "#bd7a2a", "#7a3a14"]), 0.8)
    start = rnd.uniform(0, math.tau)
    for k in range(rnd.randint(2, 4)):
        a = start + k * math.tau / 4 + rnd.uniform(-0.3, 0.3)
        blob(c + math.cos(a) * s * 0.29, c + math.sin(a) * s * 0.29, s * 0.17, "#180b06", 0.55)
    return im.filter(ImageFilter.GaussianBlur(0.6))


def stamp_leaf(seed, s=256, colors=("#c0842c", "#d29b45", "#94541a", "#a86c28")):
    """Daun/bulu keemasan memanjang berurat."""
    rnd = random.Random(seed)
    im, d = canvas(s)
    c = s / 2
    col = rgb(rnd.choice(colors))
    bend = rnd.uniform(-0.08, 0.08)
    edge = []
    for side in (1, -1):
        pts = []
        for k in range(21):
            t = k / 20
            w = math.sin(math.pi * t ** 0.75) * 0.13 * side
            pts.append((c + (w + bend * math.sin(math.pi * t)) * s, s * (0.97 - 0.94 * t)))
        edge += pts if side == 1 else pts[::-1]
    d.polygon(edge, fill=(*col, 255))
    dark = (*rgb("#4a2410"), 255)
    mid = [(c + bend * math.sin(math.pi * k / 20) * s, s * (0.97 - 0.94 * k / 20)) for k in range(21)]
    d.line(mid, fill=dark, width=4)
    for k in range(3, 18, 2):
        x, y = mid[k]
        for side in (1, -1):
            d.line([(x, y), (x + side * s * 0.09, y - s * 0.08)], fill=dark, width=2)
    return im


def stamp_bow(seed, s=192, color="#f4f3f1"):
    """Pita kecil putih: dua simpul membulat dan dua ekor."""
    im, d = canvas(s * 2)
    c, u = s, s * 2
    col = (*rgb(color), 255)
    hole = (0, 0, 0, 0)
    for side in (-1, 1):
        P = lambda pts: [(c + side * x * u, c + y * u) for x, y in pts]
        d.polygon(P([(0.02, -0.04), (0.14, -0.15), (0.27, -0.21), (0.38, -0.20), (0.44, -0.12), (0.43, -0.01),
                     (0.37, 0.08), (0.27, 0.09), (0.15, 0.05), (0.02, 0.03)]), fill=col)
        d.polygon(P([(0.13, -0.045), (0.24, -0.11), (0.33, -0.11), (0.34, -0.065), (0.25, -0.03)]), fill=hole)
        d.polygon(P([(0.01, 0.02), (0.10, 0.04), (0.25, 0.36), (0.17, 0.32), (0.13, 0.40), (0.00, 0.08)]), fill=col)
    d.ellipse([c - u * 0.075, c - u * 0.085, c + u * 0.075, c + u * 0.07], fill=col)
    return im.resize((s, s), Image.LANCZOS)


def medallion(kind, s=64, ground="#45200f"):
    """Isi lis: rosette krem atau kisi belah ketupat, di atas cokelat tua."""
    u = s * 4
    im = Image.new("RGB", (u, u), rgb(ground))
    d = ImageDraw.Draw(im)
    c = u / 2
    cream, tan = rgb("#d6c6a6"), rgb("#a9855c")
    if kind == 0:
        for i in range(12):
            a = i * math.tau / 12
            x, y = c + math.cos(a) * u * 0.26, c + math.sin(a) * u * 0.26
            d.ellipse([x - u * 0.09, y - u * 0.09, x + u * 0.09, y + u * 0.09], fill=cream)
        d.ellipse([c - u * 0.22, c - u * 0.22, c + u * 0.22, c + u * 0.22], fill=cream)
        d.ellipse([c - u * 0.14, c - u * 0.14, c + u * 0.14, c + u * 0.14], fill=rgb(ground))
        d.ellipse([c - u * 0.07, c - u * 0.07, c + u * 0.07, c + u * 0.07], fill=cream)
    else:
        for dx, dy in ((0, -1), (1, 0), (0, 1), (-1, 0)):
            x, y = c + dx * u * 0.23, c + dy * u * 0.23
            d.regular_polygon((x, y, u * 0.19), 4, fill=cream)
            d.regular_polygon((x, y, u * 0.07), 4, fill=rgb(ground))
        d.regular_polygon((c, c, u * 0.08), 4, fill=tan)
    for x in (0.1, 0.9):
        for y in (0.1, 0.9):
            d.ellipse([u * x - u * 0.045, u * y - u * 0.045, u * x + u * 0.045, u * y + u * 0.045], fill=tan)
    return np.array(im.resize((s, s), Image.LANCZOS))


TILES = None


def tiles():
    global TILES
    if TILES is None:
        TILES = np.stack([medallion(0), medallion(1)])
    return TILES


def tile_fill(img, mask, along, across, pitch):
    """Isi `mask` dengan medali bergantian; across 0..1 melintang kolom."""
    n = np.floor(along[mask] / pitch).astype(int)
    u = (np.mod(along[mask], pitch) / pitch * 63).astype(int)
    v = (np.clip(across[mask], 0, 0.999) * 64).astype(int)
    img[mask] = tiles()[n % 2, v, u]


# ---------------------------------------------------------------- permukaan telekung

class Surface:
    def __init__(self, variant):
        g = grid(variant, W - 1, H - 1).transpose(1, 0, 2)          # (baris = s, kolom = theta, xyz)
        self.P = g
        down = np.gradient(g, axis=0)
        right = np.gradient(g, axis=1)
        self.area = np.linalg.norm(np.cross(right, down), axis=2)
        down /= np.linalg.norm(down, axis=2, keepdims=True) + 1e-12
        right -= down * (right * down).sum(axis=2, keepdims=True)
        right /= np.linalg.norm(right, axis=2, keepdims=True) + 1e-12
        self.D, self.R = down, right
        self.theta = np.tile((180 + 360 * np.arange(W) / (W - 1)) % 360, (H, 1))
        self.signed = np.where(self.theta > 180, self.theta - 360, self.theta)
        self.s = np.tile(np.linspace(0, 1, H)[:, None], (1, W))
        step = np.linalg.norm(np.diff(g, axis=0), axis=2)
        self.run = np.vstack([np.zeros((1, W)), np.cumsum(step, axis=0)])
        # kotak ruang 8 cm supaya motif hanya memeriksa piksel di sekitarnya
        self.cell = 0.08
        key = np.floor(g.reshape(-1, 3) / self.cell).astype(int) + 100
        code = key[:, 0] * 160000 + key[:, 1] * 400 + key[:, 2]
        self.order = np.argsort(code, kind="stable")
        self.codes = code[self.order]

    def near(self, c, radius):
        lo = np.floor((c - radius) / self.cell).astype(int) + 100
        hi = np.floor((c + radius) / self.cell).astype(int) + 100
        out = []
        for i in range(lo[0], hi[0] + 1):
            for j in range(lo[1], hi[1] + 1):
                a = np.searchsorted(self.codes, i * 160000 + j * 400 + lo[2], "left")
                b = np.searchsorted(self.codes, i * 160000 + j * 400 + hi[2], "right")
                out.append(self.order[a:b])
        return np.concatenate(out) if out else np.zeros(0, int)

    def stamp(self, img, index, stamp, size, angle=0.0, mask=None, opacity=1.0):
        """Tempel `stamp` (RGBA) di titik permukaan `index`, mengikuti bidang singgungnya."""
        P, R, D = self.P.reshape(-1, 3), self.R.reshape(-1, 3), self.D.reshape(-1, 3)
        c, r, d = P[index], R[index], D[index]
        ids = self.near(c, size * 0.75)
        if mask is not None:
            ids = ids[mask.reshape(-1)[ids]]
        if not len(ids):
            return
        rel = P[ids] - c
        a, b = rel @ r, rel @ d
        depth = rel @ np.cross(r, d)
        ca, sa = math.cos(angle), math.sin(angle)
        u = (a * ca + b * sa) / size + 0.5
        v = (-a * sa + b * ca) / size + 0.5
        ok = (u >= 0) & (u < 0.999) & (v >= 0) & (v < 0.999) & (np.abs(depth) < size * 0.45)
        ids, u, v = ids[ok], u[ok], v[ok]
        src = np.asarray(stamp)
        px = src[(v * src.shape[0]).astype(int), (u * src.shape[1]).astype(int)]
        alpha = px[:, 3:4].astype(float) / 255 * opacity
        flat = img.reshape(-1, img.shape[-1])
        flat[ids, :3] = (flat[ids, :3] * (1 - alpha) + px[:, :3] * alpha).astype(np.uint8)

    def scatter(self, rnd, spacing, mask, limit=4000):
        """Titik acak berjarak minimal `spacing` di dalam mask, merata menurut luas permukaan."""
        w = (self.area * mask).reshape(-1)
        cum = np.cumsum(w)
        if cum[-1] <= 0:
            return []
        gen = np.random.default_rng(rnd.randrange(1 << 30))
        cand = np.searchsorted(cum, gen.random(30000) * cum[-1])
        P = self.P.reshape(-1, 3)
        kept, pts = [], np.zeros((0, 3))
        for i in cand:
            if len(kept) >= limit:
                break
            if not len(pts) or np.min(((pts - P[i]) ** 2).sum(axis=1)) > spacing ** 2:
                kept.append(i)
                pts = np.vstack([pts, P[i]])
        return kept

    def front_index(self, x, z):
        """Piksel pada permukaan depan di posisi (x, z) seperti terlihat di foto."""
        front = np.abs(self.signed) <= 100
        d = (self.P[..., 0] - x) ** 2 + (self.P[..., 2] - z) ** 2 + np.where(front, 0, 9)
        return int(np.argmin(d))

    def edge_distance(self, line, select):
        """Jarak ke garis 3D `line` dan posisi menyusurinya, untuk piksel dalam `select`."""
        acc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))]
        t = np.arange(0, acc[-1], 0.004)
        pts = np.stack([np.interp(t, acc, line[:, k]) for k in range(3)], axis=1).astype(np.float32)
        ids = np.flatnonzero(select.reshape(-1))
        P = self.P.reshape(-1, 3)[ids].astype(np.float32)
        dist = np.full(self.s.size, 9.0, np.float32)
        along = np.zeros(self.s.size, np.float32)
        sq = (pts ** 2).sum(axis=1)
        for k in range(0, len(ids), 20000):
            q = P[k:k + 20000]
            d2 = (q ** 2).sum(axis=1)[:, None] + sq[None, :] - 2 * q @ pts.T
            j = np.argmin(d2, axis=1)
            dist[ids[k:k + 20000]] = np.sqrt(np.maximum(d2[np.arange(len(q)), j], 0))
            along[ids[k:k + 20000]] = t[j]
        return dist.reshape(self.s.shape), along.reshape(self.s.shape)


def speckle(img, rnd, colors, count, size):
    im = Image.fromarray(img)
    d = ImageDraw.Draw(im)
    for _ in range(count):
        x, y = rnd.uniform(0, img.shape[1]), rnd.uniform(0, img.shape[0])
        d.ellipse([x, y, x + rnd.uniform(*size), y + rnd.uniform(*size)], fill=rgb(rnd.choice(colors)))
    img[:] = np.array(im)


def batik_telekung():
    rnd = random.Random(5)
    S = Surface("batik")
    P = S.P
    x, y, z = P[..., 0], P[..., 1], P[..., 2]
    img = np.zeros((H, W, 3), np.uint8)
    img[:] = rgb("#571f0e")
    speckle(img, rnd, ["#4d1b0c", "#5f2410", "#541e0d"], 14000, (3, 10))

    # sayap dan bagian bawah belakang penuh tutul; dada tengah polos
    wob = 0.025 * np.sin(z * 31) + 0.018 * np.sin(z * 67 + x * 23)
    half = np.interp(z, [0.55, 0.75, 0.95, 1.08, 1.2, 1.4], [0.30, 0.25, 0.21, 0.19, 0.24, 0.5])
    wings = ((np.abs(x - 0.02) > half + wob) & (z < 1.16)) | ((y > 0.04) & (z < 0.95 + wob))
    img[wings] = rgb("#5c2410")
    for i in S.scatter(rnd, 0.037, wings):
        S.stamp(img, i, stamp_blob(rnd.randrange(999)), rnd.uniform(0.05, 0.072), rnd.uniform(0, 6.3), wings)
    leaves = [stamp_leaf(k) for k in range(8)]
    for i in S.scatter(rnd, 0.095, wings):
        S.stamp(img, i, rnd.choice(leaves), rnd.uniform(0.07, 0.11), rnd.uniform(-1.9, -0.6) if S.P.reshape(-1, 3)[i, 0] < 0 else rnd.uniform(0.6, 1.9), wings, 0.82)

    # sulur tipis di bagian polos
    vines = [stamp_leaf(k, colors=("#7d3f22", "#8a4a2a")) for k in range(20, 24)]
    for i in S.scatter(rnd, 0.075, ~wings):
        S.stamp(img, i, rnd.choice(vines), rnd.uniform(0.045, 0.085), rnd.uniform(0, 6.3), ~wings, 0.75)

    # bunga besar, letaknya ditiru dari foto
    flowers = [(-0.128, 1.343, 0.105, 1.0), (-0.145, 1.145, 0.135, 1.0), (-0.178, 0.905, 0.14, 1.0),
               (-0.120, 0.690, 0.105, 0.9), (-0.055, 0.640, 0.075, 0.7), (-0.062, 0.830, 0.095, 0.55),
               (0.170, 0.800, 0.12, 0.8), (0.150, 0.640, 0.095, 0.9), (0.185, 1.010, 0.085, 0.5)]
    for k, (fx, fz, size, op) in enumerate(flowers):
        S.stamp(img, S.front_index(fx, fz), stamp_flower(k), size, rnd.uniform(0, 1), None, op)
    behind = (y > 0.03) & (z > 0.9)
    for i in S.scatter(rnd, 0.17, behind):
        S.stamp(img, i, stamp_flower(rnd.randrange(99)), rnd.uniform(0.09, 0.13), rnd.uniform(0, 1))

    # lis bawah: emas, medali di atas cokelat tua, emas
    gold, dark = rgb("#c4861f"), rgb("#39170b")
    length = S.run[-1:, :]
    d, along = S.edge_distance(S.P[-1], (length - S.run) < 0.35)
    B = 0.074
    img[d < B] = dark
    tile_fill(img, (d >= 0.014) & (d < 0.060), along, (0.060 - d) / 0.046, 0.046)
    img[(d >= 0.003) & (d < 0.013)] = gold
    img[(d >= 0.061) & (d < B)] = gold

    # lis wajah
    d, along = S.edge_distance(S.P[0], S.run < 0.12)
    img[d < 0.040] = dark
    tile_fill(img, (d >= 0.010) & (d < 0.031), along, (d - 0.010) / 0.021, 0.021)
    img[(d >= 0.002) & (d < 0.009)] = gold
    img[(d >= 0.032) & (d < 0.040)] = gold

    # jalur depan: dua kolom medali diapit tiga garis emas
    centre = int(np.argmin(np.abs(S.signed[0])))
    front = (np.abs(S.signed) < 75) & (S.run > 0.028)
    d, along = S.edge_distance(S.P[:, centre], front)
    width = np.interp(along, [0.0, 0.12, 0.45, 1.0], [0.078, 0.088, 0.112, 0.128])
    side = np.where(S.signed >= 0, 1.0, -1.0)
    t = (d * side) / width + 0.5
    band = front & (t >= 0) & (t <= 1)
    img[band] = dark
    for a, b in ((0.025, 0.105), (0.445, 0.555), (0.895, 0.975)):
        img[band & (t >= a) & (t < b)] = gold
    for a, b in ((0.115, 0.435), (0.565, 0.885)):
        tile_fill(img, band & (t >= a) & (t < b), along, (t - a) / (b - a), 0.040)
    return Image.fromarray(img)


def ribbon_telekung():
    rnd = random.Random(3)
    S = Surface("pita")
    img = np.zeros((H, W, 4), np.uint8)
    img[..., :3] = rgb(GREY)
    img[..., 3] = 255
    bow = stamp_bow(0)
    for i in S.scatter(rnd, 0.087, S.run > 0.06):
        S.stamp(img, i, bow, rnd.uniform(0.048, 0.054), rnd.uniform(-0.28, 0.28))
    shade, light = rgb("#666e86"), rgb("#969db3")
    # jahitan tengah depan dan serutan di belakang kepala
    centre = int(np.argmin(np.abs(S.signed[0])))
    d, _ = S.edge_distance(S.P[:, centre], (np.abs(S.signed) < 20) & (S.run > 0.05))
    img[d < 0.0018, :3] = shade
    back = (np.abs(S.signed) > 105) & (np.abs(S.s - 0.105) < 0.004)
    img[back, :3] = shade
    # tepi bawah bergelombang
    d, along = S.edge_distance(S.P[-1], (S.run[-1:, :] - S.run) < 0.08)
    wave = 0.011 * (1 - np.abs(np.sin(along / 0.032 * math.pi)))
    img[..., 3][d < wave] = 0
    img[(d >= wave) & (d < wave + 0.004), :3] = light
    return Image.fromarray(img, "RGBA")


# ---------------------------------------------------------------- rok dan kain kecil

def paste_wrap(im, stamp, x, y, w, h, angle):
    s = stamp.resize((max(1, int(w)), max(1, int(h))), Image.LANCZOS).rotate(angle, resample=Image.BICUBIC, expand=True)
    for ox in (-im.width, 0, im.width):
        im.paste(s, (int(x + ox - s.width / 2), int(y - s.height / 2)), s)


def batik_skirt(w=1216, h=1024):
    """u = keliling (1,16 m), v = tinggi (0,98 m); baris bawah gambar = hem."""
    rnd = random.Random(11)
    ppm = h / 0.985
    Y = lambda t: h - t * ppm                       # tinggi dari lantai -> baris
    im = Image.new("RGB", (w, h), rgb("#5e250f"))
    d = ImageDraw.Draw(im)
    d.rectangle([0, Y(0.43), w, h], fill=rgb("#26110a"))
    d.rectangle([0, Y(0.23), w, h], fill=rgb("#120805"))
    # atas: tutul rapat
    t = 0.40
    row = 0
    while t < 1.0:
        n = int(w / (0.052 * ppm))
        for i in range(n):
            x = (i + 0.5 * (row % 2)) / n * w + rnd.uniform(-14, 14)
            size = rnd.uniform(0.055, 0.08) * ppm
            paste_wrap(im, stamp_blob(rnd.randrange(999)), x, Y(t) + rnd.uniform(-14, 14), size, size, rnd.uniform(0, 360))
        t += 0.044
        row += 1
    gold_leaves = [stamp_leaf(k) for k in range(8)]
    pale_leaves = [stamp_leaf(k, colors=("#8d663f", "#755032", "#9a744c")) for k in range(10, 18)]
    dim_leaves = [stamp_leaf(k, colors=("#6b3a1e", "#7a4a28", "#59301a")) for k in range(30, 36)]
    for _ in range(14):
        s = rnd.uniform(0.07, 0.11) * ppm
        paste_wrap(im, rnd.choice(gold_leaves), rnd.uniform(0, w), Y(rnd.uniform(0.42, 0.62)), s, s, rnd.uniform(-60, 60))
    # tengah: gelap, daun dan bulu
    for _ in range(170):
        s = rnd.uniform(0.05, 0.095) * ppm
        paste_wrap(im, rnd.choice(dim_leaves), rnd.uniform(0, w), Y(rnd.uniform(0.2, 0.42)), s, s, rnd.uniform(-75, 75))
    for _ in range(22):
        s = rnd.uniform(0.09, 0.14) * ppm
        paste_wrap(im, rnd.choice(pale_leaves), rnd.uniform(0, w), Y(rnd.uniform(0.17, 0.36)), s * 0.85, s, rnd.uniform(-40, 40))
    # bawah: loreng krem miring di atas hitam, berkelompok mengikuti aliran
    d = ImageDraw.Draw(im)
    step = 0.017 * ppm
    for row in range(11):
        for i in range(int(w / step)):
            x = (i + 0.5 * (row % 2)) * step + rnd.uniform(-4, 4)
            t = 0.058 + row * 0.0165 + rnd.uniform(-0.006, 0.006)
            if t > 0.17 + 0.05 * math.sin(x / w * math.tau * 4) + rnd.uniform(-0.02, 0.02):
                continue
            L = rnd.uniform(0.016, 0.034) * ppm
            lean = 0.75 * math.sin(x / w * math.tau * 6 + t * 25) + rnd.uniform(-0.15, 0.15)
            dx, dy = math.sin(lean) * L, math.cos(lean) * L
            wd = rnd.uniform(0.0022, 0.0042) * ppm
            col = rgb(rnd.choice(["#96765a", "#7f6048", "#aa8a6a", "#6d4e38"]))
            for ox in (-w, 0, w):
                d.polygon([(x + ox, Y(t)), (x + ox + dx * 0.5 + wd, Y(t) - dy * 0.5), (x + ox + dx, Y(t) - dy), (x + ox + dx * 0.5 - wd, Y(t) - dy * 0.5)], fill=col)
    accent = [stamp_leaf(k, colors=("#b98d5c", "#a5754a", "#8c5030")) for k in range(40, 46)]
    for _ in range(10):
        s = rnd.uniform(0.11, 0.17) * ppm
        paste_wrap(im, rnd.choice(accent), rnd.uniform(0, w), Y(rnd.uniform(0.11, 0.2)), s * 0.7, s, rnd.uniform(-30, 30))
    img = np.array(im)
    yy, xx = np.mgrid[0:h, 0:w]
    t = (h - 1 - yy) / ppm
    along = xx / w * 1.16
    gold, dark = rgb("#c4861f"), rgb("#39170b")
    img[t < 0.062] = dark
    tile_fill(img, (t >= 0.012) & (t < 0.050), along, (0.050 - t) / 0.038, 1.16 / 30)
    img[(t >= 0.002) & (t < 0.011)] = gold
    img[(t >= 0.051) & (t < 0.062)] = gold
    return Image.fromarray(img)


def ribbons(w, h, ppm, seed=3):
    rnd = random.Random(seed)
    im = Image.new("RGB", (w, h), rgb(GREY))
    step_x, step_y = 0.11 * ppm, 0.08 * ppm
    stamp = stamp_bow(0)
    nx = max(1, round(w / step_x))
    ny = max(1, round(h / step_y))
    for j in range(ny):
        for i in range(nx):
            x = (i + 0.25 + 0.5 * (j % 2)) * (w / nx) + rnd.uniform(-5, 5)
            y = (j + 0.5) * (h / ny) + rnd.uniform(-5, 5)
            s = 0.051 * ppm
            paste_wrap(im, stamp, x, y, s, s, rnd.uniform(-16, 16))
    return im


def pouch_quilt(w=512, h=320):
    """Muka pouch (23 x 14 cm): pita dengan jahitan kapitonan belah ketupat."""
    ppm = w / 0.23
    im = ribbons(w, h, ppm, seed=8)
    d = ImageDraw.Draw(im)
    pitch = 0.042 * ppm
    k = -h
    while k < w + h:
        for slope in (1, -1):
            a = (k, 0) if slope == 1 else (k + h, 0)
            b = (k + h, h) if slope == 1 else (k, h)
            d.line([a, b], fill=rgb("#656d85"), width=4)
            d.line([(a[0] + 4, a[1]), (b[0] + 4, b[1])], fill=rgb("#959cb2"), width=2)
        k += pitch
    return im


def main():
    os.makedirs(OUT, exist_ok=True)
    batik_telekung().save(os.path.join(OUT, "batik_telekung.png"))
    batik_skirt().save(os.path.join(OUT, "batik_rok.png"))
    ribbon_telekung().save(os.path.join(OUT, "pita_telekung.png"))
    ribbons(1664, 1024, 1024 / 0.985).save(os.path.join(OUT, "pita_rok.png"))
    ribbons(512, 512, 1500).save(os.path.join(OUT, "pita_kain.png"))
    pouch_quilt().save(os.path.join(OUT, "pita_pouch.png"))
    print("tekstur →", OUT)


if __name__ == "__main__":
    main()
