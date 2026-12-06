"""Tekstur warna dan motif kain + daftar pilihan untuk web, tanpa Blender.

Jalankan SETELAH scripts/build_model.py untuk semua pose (butuh public/textures/uv_info-<pose>.json):
    for P in base terentang setengah mengembang; do POSE=$P blender -b --python scripts/build_model.py; done
    python3 scripts/make_variants.py

Hasil:
  public/textures/<nama>.jpg|png   gambar kain ("{pose}" di nama = satu gambar per pose)
  public/textures/variants.json    daftar pilihan kain yang dibaca web (MukenaScene.tsx)
  public/models/poses.json         daftar pose yang dibaca web
  public/models/pose-<pose>.glb    tekstur bawaan diganti dengan pilihan kain pertama
  public/models/base_mukena.glb    = pose-base.glb (juga disalin ke mukena.glb)
  public/models/mukena-<id>.glb    salinan pose dasar per pilihan kain, untuk dibuka di Blender

Dua jenis tekstur:
  - "full": satu gambar menutupi seluruh pola kain yang dibentangkan (UV dalam meter, lihat uv_info.json).
    Dipakai bila motif bergantung posisi, misalnya border bunga yang mengikuti hem.
  - "tile": ubin kecil yang diulang; ukuran ubin dalam meter (tile_m). Web menghitung pengulangannya.
"""
import io
import json
import math
import os
import struct

import numpy as np
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEX_DIR = os.path.join(ROOT, "public/textures")
MODEL_DIR = os.path.join(ROOT, "public/models")
POSE_IDS = ["base", "terentang", "setengah", "mengembang"]
INFOS = {p: json.load(open(os.path.join(TEX_DIR, f"uv_info-{p}.json"))) for p in POSE_IDS
         if os.path.exists(os.path.join(TEX_DIR, f"uv_info-{p}.json"))}
INFO = INFOS["base"]
TEX_W_M, TEX_H_M = INFO["tex_w_m"], INFO["tex_h_m"]
PX_PER_M = 1300
FULL_W, FULL_H = round(TEX_W_M * PX_PER_M), round(TEX_H_M * PX_PER_M)
SS = 2  # supersampling saat menggambar motif


def srgb(hexstr):
    h = hexstr.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def lin(c):
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


# ---------------- pembuat gambar ----------------
def weave(base, size=512, seed=3, period=4, amp=0.05):
    """Kain polos dengan tenunan halus; ubin mulus."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    w = 0.5 + 0.5 * np.sin(xx * 2 * math.pi / period) * np.sin(yy * 2 * math.pi / period)
    noise = rng.normal(0, 1, (size, size)).astype(np.float32)
    k = np.ones(3) / 3
    noise = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 1, mode="wrap"), k, mode="valid"), 1, noise)
    shade = 1.0 + 0.035 * (w - 0.5) + amp * noise
    return np.stack([np.clip(base[c] * shade, 0, 1) for c in range(3)], -1)


def fabric_full(base, seed=1, amp=0.035):
    """Kain polos seukuran tekstur penuh (dasar untuk motif)."""
    tile = weave(base, size=512, seed=seed, period=5, amp=amp)
    reps = (math.ceil(FULL_H / 512), math.ceil(FULL_W / 512))
    return np.tile(tile, (reps[0], reps[1], 1))[:FULL_H, :FULL_W]


def floral(bg, colors, core, size=1024, seed=7, n_big=430, n_small=1100, r_big=(7, 15), r_small=(3, 7)):
    """Motif bunga kecil berulang (ubin mulus)."""
    rng = np.random.default_rng(seed)
    img = np.empty((size, size, 3), dtype=np.float32)
    img[:] = bg
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)

    def blob(cx, cy, R, color, petals):
        ph = rng.uniform(0, 6.28)
        r = int(R * 1.5) + 2
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                x0, x1 = int(cx + ox - r), int(cx + ox + r)
                y0, y1 = int(cy + oy - r), int(cy + oy + r)
                if x1 < 0 or y1 < 0 or x0 >= size or y0 >= size:
                    continue
                xs, ys, xe, ye = max(x0, 0), max(y0, 0), min(x1, size), min(y1, size)
                dx, dy = xx[ys:ye, xs:xe] - (cx + ox), yy[ys:ye, xs:xe] - (cy + oy)
                d, th = np.hypot(dx, dy), np.arctan2(dy, dx)
                edge = R * (0.62 + 0.38 * np.abs(np.cos(petals / 2 * (th + ph))))
                reg = img[ys:ye, xs:xe]
                reg[d < edge] = color
                reg[d < R * 0.22] = core

    for _ in range(n_big):
        blob(rng.uniform(0, size), rng.uniform(0, size), rng.uniform(*r_big), colors[rng.integers(len(colors))], 5)
    for _ in range(n_small):
        blob(rng.uniform(0, size), rng.uniform(0, size), rng.uniform(*r_small), colors[rng.integers(len(colors))], 5)
    return img


def poly_ellipse(cx, cy, rx, ry, rot, n=24):
    c, s = math.cos(rot), math.sin(rot)
    return [(cx + rx * math.cos(t) * c - ry * math.sin(t) * s, cy + rx * math.cos(t) * s + ry * math.sin(t) * c)
            for t in np.linspace(0, 2 * math.pi, n, endpoint=False)]


def bows(base_hex, bow_hex, shade_hex, seed=21):
    """Kain abu kebiruan dengan pita putih tersebar (motif seperti foto pertama)."""
    rng = np.random.default_rng(seed)
    base = (fabric_full(srgb(base_hex), seed=2) * 255).astype(np.uint8)
    W, H = FULL_W * SS, FULL_H * SS
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)
    white = tuple(int(c * 255) for c in srgb(bow_hex)) + (255,)
    gray = tuple(int(c * 255) for c in srgb(shade_hex)) + (255,)
    px = PX_PER_M * SS
    sx, sy = 0.072 * px, 0.082 * px
    for row in range(int(H / sy) + 2):
        for col in range(int(W / sx) + 2):
            cx = (col + (0.5 if row % 2 else 0)) * sx + rng.uniform(-0.008, 0.008) * px
            cy = row * sy + rng.uniform(-0.008, 0.008) * px
            w = rng.uniform(0.036, 0.044) * px
            a = math.radians(rng.uniform(-32, 32))
            ca, sa = math.cos(a), math.sin(a)

            def T(pts):
                return [(cx + x * ca - y * sa, cy + x * sa + y * ca) for x, y in pts]

            for sgn in (-1, 1):
                # tali pita menjuntai ke bawah
                x0, x1 = sgn * 0.04 * w, sgn * 0.21 * w
                y0, y1 = 0.02 * w, 0.42 * w
                tw = 0.045 * w
                d.polygon(T([(x0 - tw, y0), (x0 + tw, y0), (x1 + tw, y1), (x1 + sgn * 0.01 * w, y1 - 0.05 * w), (x1 - tw, y1)]), fill=white)
                # simpul kiri/kanan
                d.polygon(T(poly_ellipse(sgn * 0.27 * w, -0.04 * w, 0.25 * w, 0.17 * w, sgn * math.radians(-12))), fill=white)
                d.polygon(T(poly_ellipse(sgn * 0.30 * w, -0.04 * w, 0.11 * w, 0.055 * w, sgn * math.radians(-12))), fill=gray)
            d.polygon(T(poly_ellipse(0, 0, 0.075 * w, 0.085 * w, 0)), fill=white)
    lay = lay.resize((FULL_W, FULL_H), Image.LANCZOS)
    out = Image.alpha_composite(Image.fromarray(base, "RGB").convert("RGBA"), lay).convert("RGB")
    return out


def border_flowers(base_hex, info, seed=33):
    """Kain taupe dengan rumpun bunga kecil yang memadat di sepanjang hem (border), memudar ke atas."""
    rng = np.random.default_rng(seed)
    base = (fabric_full(srgb(base_hex), seed=4, amp=0.03) * 255).astype(np.uint8)
    W, H = FULL_W * SS, FULL_H * SS
    px = PX_PER_M * SS
    hem = np.array([[u * W, (1 - v) * H] for u, v in info["tel_hem"]])
    cxy = np.array([(0.02 + info["telekung_m"][0] / 2) / TEX_W_M * W, (1 - (0.02 + info["telekung_m"][1] * 0.6) / TEX_H_M) * H])
    tang = np.roll(hem, -1, 0) - np.roll(hem, 1, 0)
    tang[0], tang[-1] = hem[1] - hem[0], hem[-1] - hem[-2]
    nrm = np.stack([tang[:, 1], -tang[:, 0]], 1)
    nrm /= np.linalg.norm(nrm, axis=1, keepdims=True)
    flip = np.sum(nrm * (cxy - hem), 1) < 0
    nrm[flip] *= -1
    seg = np.linalg.norm(np.diff(hem, axis=0), axis=1)
    cum = np.concatenate([[0], np.cumsum(seg)])
    palette = [srgb(h) for h in ("#5f5052", "#7c6a6c", "#9a8483", "#b29c98", "#d8d1c6", "#e8e3da", "#6e6660")]
    leafc = srgb("#6d6a5c")
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(lay)

    def at(t):
        i = min(np.searchsorted(cum, t) - 1, len(hem) - 2)
        i = max(i, 0)
        f = (t - cum[i]) / max(seg[i], 1e-6)
        return hem[i] + f * (hem[i + 1] - hem[i]), nrm[i]

    def flower(x, y, r, col, alpha):
        c8 = tuple(int(c * 255) for c in col) + (alpha,)
        ph = rng.uniform(0, 2 * math.pi)
        for k in range(5):
            a = ph + k * 2 * math.pi / 5
            d.polygon(poly_ellipse(x + 0.55 * r * math.cos(a), y + 0.55 * r * math.sin(a), 0.55 * r, 0.33 * r, a, n=12), fill=c8)
        cc = (0.92, 0.88, 0.8) if sum(col) < 1.8 else (0.55, 0.46, 0.45)
        d.ellipse([x - 0.2 * r, y - 0.2 * r, x + 0.2 * r, y + 0.2 * r], fill=tuple(int(c * 255) for c in cc) + (alpha,))

    for _ in range(int(cum[-1] / px * 150)):          # rumpun bunga
        p, n = at(rng.uniform(0, cum[-1]))
        depth = (0.015 + 0.42 * rng.beta(1.3, 1.9)) * px
        c = p + n * depth
        rad = rng.uniform(0.022, 0.06) * px
        fade = max(0.25, 1 - depth / (0.47 * px))
        for _ in range(int(rng.integers(8, 26))):
            q = c + rng.normal(0, rad / 2, 2)
            if rng.random() < 0.25:
                a = rng.uniform(0, 2 * math.pi)
                L = rng.uniform(0.008, 0.014) * px
                d.polygon(poly_ellipse(q[0], q[1], L, L * 0.32, a, n=10), fill=tuple(int(v * 255) for v in leafc) + (int(170 * fade),))
            flower(q[0], q[1], rng.uniform(0.004, 0.0095) * px, palette[rng.integers(len(palette))], int(rng.uniform(150, 255) * fade))
    for _ in range(int(cum[-1] / px * 160)):          # bunga lepas di atas border, makin jarang
        p, n = at(rng.uniform(0, cum[-1]))
        depth = (0.35 + 0.3 * rng.random() ** 1.8) * px
        q = p + n * depth + rng.normal(0, 0.02 * px, 2)
        flower(q[0], q[1], rng.uniform(0.003, 0.007) * px, palette[rng.integers(len(palette))], int(rng.uniform(70, 160)))
    lay = lay.resize((FULL_W, FULL_H), Image.LANCZOS)
    return Image.alpha_composite(Image.fromarray(base, "RGB").convert("RGBA"), lay).convert("RGB")


def tulle_lace(w=512, tile=(0.10, 0.138), seed=9):
    """Renda tulle bermotif bunga (seperti foto renda sage): tepi bawah 4 scallop, jaring belah ketupat,
    bunga dan daun padat, tali di atas. RGBA putih (diwarnai di web), alfa 0 = tembus."""
    rng = np.random.default_rng(seed)
    W_, H_ = tile
    h = int(round(w * H_ / W_))
    S = 2
    px = w * S / W_
    A = Image.new("L", (w * S, h * S), 0)
    Sh = Image.new("L", (w * S, h * S), 235)
    da, ds = ImageDraw.Draw(A), ImageDraw.Draw(Sh)

    def P(x, y):  # meter (y = 0 di bawah) -> piksel
        return (x * px, (H_ - y) * px)

    # jaring belah ketupat
    step = 0.0045
    for k in range(-40, 80):
        x0 = k * step
        da.line([P(x0, 0), P(x0 + H_, H_)], fill=255, width=5)
        da.line([P(x0, 0), P(x0 - H_, H_)], fill=255, width=5)
    # potong di luar pita: bawah bergelombang (4 scallop), atas di 0,136
    r = 0.0125
    cut = Image.new("L", A.size, 0)
    dc = ImageDraw.Draw(cut)
    dc.rectangle([P(0, 0.136)[0] - 10, P(0, 0.136)[1], w * S + 10, h * S], fill=255)
    for k in range(-1, 6):
        cx = r + k * 2 * r
        dc.ellipse([P(cx - r, r + 0.002 + r)[0], P(0, r + 0.002 + r)[1], P(cx + r, 0)[0], P(0, 0.002)[1]], fill=255)
    dc.rectangle([0, P(0, 0.136)[1], w * S, P(0, r + 0.002)[1]], fill=255)
    A = Image.composite(A, Image.new("L", A.size, 0), cut)
    da = ImageDraw.Draw(A)
    # tali tepi scallop dan tali atas (padat)
    for k in range(-1, 6):
        cx = r + k * 2 * r
        bb = [P(cx - r, 0)[0], P(0, 2 * r + 0.002)[1], P(cx + r, 0)[0], P(0, 0.002)[1]]
        da.arc(bb, 0, 180, fill=255, width=int(0.0028 * px))
        ds.arc(bb, 0, 180, fill=200, width=int(0.0012 * px))
    da.rectangle([0, P(0, 0.136)[1], w * S, P(0, 0.128)[1]], fill=255)
    ds.line([P(0, 0.132), P(W_, 0.132)], fill=190, width=3)

    def flower(cx, cy, rad, petals=6):
        for ox in (-W_, 0, W_):
            ph = rng.uniform(0, math.pi)
            for k in range(petals):
                a = ph + k * 2 * math.pi / petals
                pts = poly_ellipse(*P(cx + ox + 0.55 * rad * math.cos(a), cy + 0.55 * rad * math.sin(a)),
                                   0.5 * rad * px, 0.3 * rad * px, -a, n=14)
                da.polygon(pts, fill=255)
                ds.polygon(pts, fill=235, outline=170)
            c = P(cx + ox, cy)
            da.ellipse([c[0] - 0.22 * rad * px, c[1] - 0.22 * rad * px, c[0] + 0.22 * rad * px, c[1] + 0.22 * rad * px], fill=255)
            ds.ellipse([c[0] - 0.22 * rad * px, c[1] - 0.22 * rad * px, c[0] + 0.22 * rad * px, c[1] + 0.22 * rad * px], fill=205)

    def leaf(cx, cy, L, a):
        for ox in (-W_, 0, W_):
            pts = poly_ellipse(*P(cx + ox, cy), L * px, 0.35 * L * px, -a, n=12)
            da.polygon(pts, fill=255)
            ds.polygon(pts, fill=225, outline=165)

    for k in range(4):                                   # bunga kecil di tiap scallop
        flower(r + k * 2 * r, 0.014, 0.0055, 5)
    for x0, y0, rad in ((0.025, 0.045, 0.013), (0.075, 0.045, 0.013), (0.0, 0.088, 0.011), (0.05, 0.088, 0.011)):
        flower(x0, y0, rad)                              # bunga besar bersusun
        for k in range(3):
            a = rng.uniform(0, 2 * math.pi)
            leaf(x0 + 1.6 * rad * math.cos(a), y0 + 1.6 * rad * math.sin(a), 0.006, a)
    for _ in range(14):                                  # bunga kecil pengisi
        flower(rng.uniform(0, W_), rng.uniform(0.03, 0.118), rng.uniform(0.003, 0.0055), 5)
    A = A.resize((w, h), Image.LANCZOS)
    Sh = Sh.resize((w, h), Image.LANCZOS)
    out = Image.merge("RGBA", (Sh, Sh, Sh, A))
    return out


# ---------------- peta normal dan roughness kain (prosedural, ubin mulus) ----------------
def periodic_noise(size, beta, seed, aniso=1.0):
    """Derau mulus yang bisa diulang (tileable): derau putih difilter di ranah frekuensi, spektrum 1/f^beta.
    aniso > 1: frekuensi vertikal diredam, hasilnya garis memanjang vertikal (searah benang lusi)."""
    rng = np.random.default_rng(seed)
    F = np.fft.rfft2(rng.normal(0, 1, (size, size)))
    fy = np.fft.fftfreq(size)[:, None]
    fx = np.fft.rfftfreq(size)[None, :]
    f = np.sqrt(fx ** 2 + (aniso * fy) ** 2)
    f[0, 0] = 1
    F = F / f ** beta
    F[0, 0] = 0
    n = np.fft.irfft2(F, s=(size, size))
    return (n - n.mean()) / (n.std() + 1e-9)


def height_to_normal(gx, gy):
    """gx, gy = turunan tinggi per piksel (x ke kanan, y ke ATAS gambar). Hasil: normal OpenGL (hijau = atas) 0..1."""
    nx, ny, nz = -gx, -gy, np.ones_like(gx)
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    return np.stack([nx / n, ny / n, nz / n], -1) * 0.5 + 0.5


def grad(h):
    """Turunan periodik (ubin mulus). Baris array naik ke bawah, jadi y-atas = -d/dbaris."""
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / 2
    gy = -(np.roll(h, -1, 0) - np.roll(h, 1, 0)) / 2
    return gx, gy


def fabric_maps(kind, size=512):
    """Normal + roughness untuk satu ubin kain (size px = TILE_POLOS meter).
    satin : lusi panjang berkilau, kerutan halus, kilap bergaris searah benang
    cotton: tenun polos dan berbulu, kerutan halus, kusam"""
    yy, xx = np.mgrid[0:size, 0:size]
    if kind == "satin":
        p = 6
        warp = np.sin(np.pi * (xx % p) / p)                    # punggung benang lusi (vertikal), rapat
        bind = ((yy // (p * 5) + 2 * (xx // p)) % 5 == 0)       # titik ikat benang pakan
        h_w = warp * np.where(bind, 0.55, 1.0)
        s_w = 0.85
    else:
        p = 5
        cell = ((xx // p) + (yy // p)) % 2 == 0                 # tenun polos: selang-seling atas-bawah
        h_w = np.where(cell, np.sin(np.pi * (yy % p) / p), np.sin(np.pi * (xx % p) / p))
        s_w = 0.55
    creases = periodic_noise(size, 1.9, 101 if kind == "satin" else 202)             # kerutan 5-30 cm
    micro = periodic_noise(size, 0.8, 303)                                          # serat halus
    gxw, gyw = grad(h_w)
    gxc, gyc = grad(creases)
    gxm, gym = grad(micro)
    s_c = 5.0 if kind == "satin" else 3.2
    nrm = height_to_normal(s_w * gxw + s_c * gxc + 0.5 * gxm, s_w * gyw + s_c * gyc + 0.5 * gym)
    if kind == "satin":
        streak = periodic_noise(size, 1.2, 404, aniso=6.0)                          # kilap bergaris searah benang
        rough = 0.40 + 0.09 * streak + 0.07 * np.clip(creases, -2, 2) * np.abs(creases) * 0.5 + 0.03 * warp
        rough = np.clip(rough, 0.22, 0.72)
    else:
        rough = np.clip(0.88 + 0.05 * micro + 0.03 * creases, 0.7, 1.0)
    return nrm, np.repeat(rough[..., None], 3, -1)


def rgba_to_normal(path, out_path, strength=4.0, blur=2):
    """Normal dari alfa dan kegelapan jahitan sebuah gambar renda/bordir RGBA: tepi lubang menebal, jahitan menonjol."""
    im = Image.open(path).convert("RGBA")
    a = np.asarray(im, dtype=np.float32) / 255.0
    h = a[..., 3] * 0.8 + (a[..., 0] * a[..., 3]) * 0.4
    hb = np.asarray(Image.fromarray((h * 255).astype(np.uint8)).filter(__import__("PIL.ImageFilter", fromlist=["x"]).GaussianBlur(blur)), dtype=np.float32) / 255.0
    gx = (np.roll(hb, -1, 1) - np.roll(hb, 1, 1)) / 2
    gy = -(np.roll(hb, -1, 0) - np.roll(hb, 1, 0)) / 2
    nrm = height_to_normal(strength * gx * 8, strength * gy * 8)
    out = np.dstack([(nrm * 255 + 0.5).astype(np.uint8), (a[..., 3] * 255).astype(np.uint8)])
    Image.fromarray(out, "RGBA").save(out_path, optimize=True)


# ---------------- daftar pilihan ----------------
CREAM = "#f4efe2"
TILE_POLOS = 0.394   # 512 px per 39,4 cm
TILE_FLORAL = 0.63

VARIANTS = [
    dict(id="renda-sage", label="Renda sage", swatch="linear-gradient(135deg, #b9c2c1 50%, #8e9998 50%)",
         kain=dict(file="satin-sage.jpg", tile=TILE_POLOS, make=lambda: weave(srgb("#a9b3b2"), seed=12, amp=0.015)), rok="kain",
         rough=0.46, trim=dict(color="#a9b3b2", renda=False, garis=False, tali=False),
         bordir=dict(color="#a7b1b0", tex="/textures/renda-tulle.png")),
    dict(id="pita-abu", label="Pita abu", swatch="radial-gradient(circle, #ffffff 0 26%, #8a90a0 30%)",
         kain=dict(file="pita-abu.jpg", make=lambda: bows("#8b91a0", "#f7f7f8", "#cdd0d8")), rok="kain",
         rough=0.72, trim=dict(color="#8b91a0", renda=True, garis=False, tali=False), bordir=None),
    dict(id="border-taupe", label="Border bunga", swatch="linear-gradient(#a2988b 55%, #7c6a6c 55%)",
         kain=dict(file="border-taupe-{pose}.jpg", make=lambda info: border_flowers("#a2988b", info)),
         rok=dict(file="taupe.jpg", tile=TILE_POLOS, make=lambda: weave(srgb("#a2988b"), seed=6, amp=0.03)),
         rough=0.62, trim=dict(color="#a2988b", renda=False, garis=False, tali=False), bordir=None),
    dict(id="bordir-khaki", label="Bordir khaki", swatch="#8e897c",
         kain=dict(file="khaki.jpg", tile=TILE_POLOS, make=lambda: weave(srgb("#8e897c"), seed=8, amp=0.025)), rok="kain",
         rough=0.42, trim=dict(color="#8e897c", renda=False, garis=False, tali=False), bordir=dict(color="#9c9689", tex=None)),
    dict(id="abu", label="Abu", swatch="#b9bbc6",
         kain=dict(file="kain-abu.png", tile=TILE_POLOS, make=lambda: weave((0.82, 0.83, 0.87))), rok="kain",
         rough=0.7, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
    dict(id="hijau", label="Hijau", swatch="#1a6b73",
         kain=dict(file="hijau.png", tile=TILE_POLOS, make=lambda: weave((0.10, 0.42, 0.45))), rok="kain",
         rough=0.7, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
    dict(id="navy", label="Navy", swatch="#29386b",
         kain=dict(file="navy.png", tile=TILE_POLOS, make=lambda: weave((0.16, 0.22, 0.42))), rok="kain",
         rough=0.7, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
    dict(id="maroon", label="Maroon", swatch="#732433",
         kain=dict(file="maroon.png", tile=TILE_POLOS, make=lambda: weave((0.45, 0.14, 0.20))), rok="kain",
         rough=0.7, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
    dict(id="krem", label="Krem", swatch="#ede3cc",
         kain=dict(file="krem.png", tile=TILE_POLOS, make=lambda: weave((0.93, 0.89, 0.80))), rok="kain",
         rough=0.7, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
    dict(id="floral-pink", label="Bunga pink", swatch="radial-gradient(circle at 35% 35%, #d9709f 0 22%, #f5e6ee 24%)",
         kain=dict(file="floral-pink.png", tile=TILE_FLORAL, make=lambda: floral(
             (0.96, 0.90, 0.93), [(0.86, 0.55, 0.70), (0.92, 0.66, 0.78), (0.80, 0.45, 0.62), (0.95, 0.74, 0.83)],
             (0.99, 0.88, 0.92), n_big=110, n_small=300, r_big=(15, 30), r_small=(7, 14))), rok="kain",
         rough=0.75, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
    dict(id="floral-ungu", label="Bunga ungu", swatch="radial-gradient(circle at 35% 35%, #9d8ad1 0 22%, #f7f5fa 24%)",
         kain=dict(file="floral-ungu.png", tile=TILE_FLORAL, make=lambda: floral(
             (0.97, 0.96, 0.98), [(0.62, 0.55, 0.82), (0.74, 0.66, 0.90), (0.88, 0.60, 0.76), (0.80, 0.72, 0.93)],
             (0.99, 0.93, 0.80), seed=11, n_big=100, n_small=420, r_big=(12, 22), r_small=(6, 11))), rok="kain",
         rough=0.75, trim=dict(color=CREAM, renda=True, garis=True, tali=False), bordir=None),
]


def save_image(img, path):
    if not isinstance(img, Image.Image):
        img = Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    if path.endswith(".jpg"):
        img.save(path, quality=88, optimize=True, progressive=True)
    else:
        img.save(path, optimize=True)


# ---------------- baca/tulis GLB ----------------
def read_glb(path):
    b = open(path, "rb").read()
    jl = struct.unpack("<I", b[12:16])[0]
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl = struct.unpack("<I", b[off:off + 4])[0]
    binb = b[off + 8:off + 8 + bl]
    views = [bytes(binb[v.get("byteOffset", 0):v.get("byteOffset", 0) + v["byteLength"]]) for v in j["bufferViews"]]
    return j, views


def write_glb(path, j, views):
    blob = bytearray()
    for i, data in enumerate(views):
        while len(blob) % 4:
            blob.append(0)
        j["bufferViews"][i]["byteOffset"] = len(blob)
        j["bufferViews"][i]["byteLength"] = len(data)
        blob += data
    while len(blob) % 4:
        blob.append(0)
    j["buffers"][0]["byteLength"] = len(blob)
    js = json.dumps(j, separators=(",", ":")).encode()
    js += b" " * ((4 - len(js) % 4) % 4)
    out = struct.pack("<4sII", b"glTF", 2, 28 + len(js) + len(blob))
    out += struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(blob), b"BIN\x00") + bytes(blob)
    open(path, "wb").write(out)


def kain_image_index(j):
    mat = next(m for m in j["materials"] if m["name"] == "mat_kain")
    tex = j["textures"][mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
    return tex["source"], mat


def glb_with(j0, views0, v, data, mime):
    """Salinan GLB: tekstur kain diganti, trim disesuaikan, ubin diberi KHR_texture_transform."""
    j = json.loads(json.dumps(j0))
    views = list(views0)
    img_i, mat = kain_image_index(j)
    views[j["images"][img_i]["bufferView"]] = data
    j["images"][img_i]["mimeType"] = mime
    j["images"][img_i]["name"] = v["id"]
    info = mat["pbrMetallicRoughness"]["baseColorTexture"]
    info.pop("extensions", None)
    if v["kain"].get("tile"):
        t = v["kain"]["tile"]
        info.setdefault("extensions", {})["KHR_texture_transform"] = {"scale": [TEX_W_M / t, TEX_H_M / t]}
        used = j.setdefault("extensionsUsed", [])
        if "KHR_texture_transform" not in used:
            used.append("KHR_texture_transform")
    mat["pbrMetallicRoughness"]["roughnessFactor"] = v["rough"]
    renda = next(m for m in j["materials"] if m["name"] == "mat_renda")
    renda["pbrMetallicRoughness"]["baseColorFactor"] = lin(srgb(v["trim"]["color"])) + [1.0]
    hide = {n for n in ("renda", "garis", "tali") if not v["trim"][n]}
    keep = [i for i in j["scenes"][0]["nodes"] if j["nodes"][i]["name"].replace("mukena_", "") not in hide]
    j["scenes"][0]["nodes"] = keep
    return j, views


def main():
    os.makedirs(TEX_DIR, exist_ok=True)
    tulle_lace().save(os.path.join(TEX_DIR, "renda-tulle.png"), optimize=True)
    made = {}
    for v in VARIANTS:
        for part in ("kain", "rok"):
            spec = v[part]
            if spec == "kain":
                continue
            names = [(spec["file"].format(pose=p), INFOS[p]) for p in INFOS] if "{pose}" in spec["file"] else [(spec["file"], None)]
            for name, info in names:
                if name in made:
                    continue
                path = os.path.join(TEX_DIR, name)
                save_image(spec["make"](info) if info else spec["make"](), path)
                made[name] = path
                print(f"{name:24s} {os.path.getsize(path) / 1024:7.0f} KB")

    # daftar untuk web
    def part(spec):
        return {"src": f"/textures/{spec['file']}", "tile": spec.get("tile")}
    # peta normal + roughness: satu set per jenis kain (ubin 39,4 cm), dan normal renda/bordir
    fab = {}
    for kind in ("satin", "cotton"):
        n_, r_ = fabric_maps(kind)
        save_image(n_, os.path.join(TEX_DIR, f"fabric-{kind}-n.png"))
        save_image(r_, os.path.join(TEX_DIR, f"fabric-{kind}-r.png"))
        fab[kind] = {"normal": f"/textures/fabric-{kind}-n.png", "rough": f"/textures/fabric-{kind}-r.png", "tile": TILE_POLOS,
                     "scale": 0.28 if kind == "satin" else 0.4}
        print(f"fabric-{kind}: normal {os.path.getsize(os.path.join(TEX_DIR, f'fabric-{kind}-n.png')) / 1024:.0f} KB")
    if os.path.exists(os.path.join(TEX_DIR, "bordir.png")):
        rgba_to_normal(os.path.join(TEX_DIR, "bordir.png"), os.path.join(TEX_DIR, "bordir-n.png"))
    rgba_to_normal(os.path.join(TEX_DIR, "renda-tulle.png"), os.path.join(TEX_DIR, "renda-tulle-n.png"), blur=1)

    def bordir_cfg(b):
        if not b:
            return None
        return {**b, "normal": "/textures/renda-tulle-n.png" if b.get("tex") else "/textures/bordir-n.png"}
    out = {"tex_w_m": TEX_W_M, "tex_h_m": TEX_H_M, "default": VARIANTS[0]["id"], "variants": [
        {"id": v["id"], "label": v["label"], "swatch": v["swatch"], "kain": part(v["kain"]),
         "rok": part(v["kain"] if v["rok"] == "kain" else v["rok"]), "rough": v["rough"],
         "fabric": fab["satin" if v["rough"] < 0.5 else "cotton"],
         "trim": v["trim"], "bordir": bordir_cfg(v["bordir"])} for v in VARIANTS]}
    json.dump(out, open(os.path.join(TEX_DIR, "variants.json"), "w"), indent=1)
    json.dump({"default": "base", "poses": [
        {"id": p, "label": INFOS[p]["label"], "model": f"/models/pose-{p}.glb", "bordir": f"/models/pose-{p}-bordir.glb"}
        for p in INFOS]}, open(os.path.join(MODEL_DIR, "poses.json"), "w"), indent=1)

    def kain_data(v, pose):
        name = v["kain"]["file"].format(pose=pose)
        return open(made[name], "rb").read(), ("image/jpeg" if name.endswith(".jpg") else "image/png")

    # model tiap pose: tekstur bawaan = pilihan kain pertama, semua node tetap ada (web mengatur sisanya)
    v0 = VARIANTS[0]
    for p in INFOS:
        path = os.path.join(MODEL_DIR, f"pose-{p}.glb")
        j, views = read_glb(path)
        data, mime = kain_data(v0, p)
        img_i, mat = kain_image_index(j)
        views[j["images"][img_i]["bufferView"]] = data
        j["images"][img_i]["mimeType"] = mime
        j["images"][img_i]["name"] = v0["id"]
        info_ = mat["pbrMetallicRoughness"]["baseColorTexture"]
        info_.pop("extensions", None)
        if v0["kain"].get("tile"):
            t = v0["kain"]["tile"]
            info_.setdefault("extensions", {})["KHR_texture_transform"] = {"scale": [TEX_W_M / t, TEX_H_M / t]}
            if "KHR_texture_transform" not in j.setdefault("extensionsUsed", []):
                j["extensionsUsed"].append("KHR_texture_transform")
        write_glb(path, j, views)
        print(f"pose-{p}.glb {os.path.getsize(path) / 1e6:5.2f} MB")
    # base_mukena.glb TIDAK ditulis di sini: itu desain yang disetujui dan dikunci (read-only), lihat README
    for src, dst in (("pose-base.glb", "mukena.glb"), ("pose-base-bordir.glb", "mukena-bordir.glb")):
        with open(os.path.join(MODEL_DIR, src), "rb") as fi, open(os.path.join(MODEL_DIR, dst), "wb") as fo:
            fo.write(fi.read())

    # salinan pose dasar per pilihan kain (untuk Blender)
    j0, views0 = read_glb(os.path.join(MODEL_DIR, "pose-base.glb"))
    for v in VARIANTS:
        data, mime = kain_data(v, "base")
        j, views = glb_with(j0, views0, v, data, mime)
        write_glb(os.path.join(MODEL_DIR, f"mukena-{v['id']}.glb"), j, views)
    print("salinan per kain:", len(VARIANTS), "file mukena-<id>.glb")


if __name__ == "__main__":
    main()
