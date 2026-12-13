"""Tekstur mukena dari motif asli toko (references/motif/*.jpeg).

Jalankan dari akar proyek:
    python3 scripts/make_motifs.py

Baca  : lib/motifs.config.json  (daftar motif, warna, dan ukuran kain)
        references/motif/<source>   (foto motif kain dari toko)
Tulis : public/textures/motif/<motif>-<warna>-telekung.webp   pola datar telekung (2048 px = 2,5 m)
        public/textures/motif/<motif>-<warna>-rok.webp        kain rok (2 x 2 ubin motif)
        public/textures/motif/<motif>-<warna>-kain.webp       kain kecil (manset dan pouch), bila diminta
        public/textures/motif/shape-<bentuk>.webp             topeng alfa tepi bergelombang, satu per bentuk

Tiap motif dibuat bersambung (seamless) dulu, lalu diulang sesuai ukuran kain sungguhan.
Lembar kainnya sengaja polos tanpa jahitan, supaya satu motif bisa dipakai di semua bentuk/pose.
Yang khas per bentuk hanya potongan tepi bergelombang, dan itu dibuat sekali sebagai topeng alfa
dengan bentuk hem dari scripts/pattern.py, jadi tekstur dan jaring kain tidak pernah bergeser.
Hanya butuh numpy dan Pillow.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pattern import HALF, HOLE, LENGTHS

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = os.path.join(ROOT, "references/motif")
OUT_DIR = os.path.join(ROOT, "public/textures/motif")
CONFIG = os.path.join(ROOT, "lib/motifs.config.json")

TEL_PX = 2048                 # tekstur telekung: pola datar 2,5 m x 2,5 m
TEL_PPM = TEL_PX / (2 * HALF)
ROK_PPM = 1200                # kerapatan tekstur rok (piksel per meter)
KAIN_PX, KAIN_M = 512, 0.465  # kain kecil (manset dan pouch)
WEBP = dict(format="WEBP", quality=76, method=5)

# matriks sRGB <-> XYZ (D65) untuk hitungan Lab
_M = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]], np.float32)
_MI = np.linalg.inv(_M).astype(np.float32)
_WP = np.array([0.95047, 1.0, 1.08883], np.float32)


# ---------------- warna ----------------
def rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32)


def to_lab(a):
    """RGB 0-255 -> Lab berskala 0-255 (L x 2,55; a dan b digeser 128), sama seperti Lab 8-bit."""
    c = np.asarray(a, np.float32) / 255
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    t = (lin @ _M.T) / _WP
    f = np.where(t > (6 / 29) ** 3, np.cbrt(t), t / (3 * (6 / 29) ** 2) + 4 / 29)
    return np.stack([(116 * f[..., 1] - 16) * 2.55, 500 * (f[..., 0] - f[..., 1]) + 128,
                     200 * (f[..., 1] - f[..., 2]) + 128], -1)


def from_lab(a):
    L, A, B = a[..., 0] / 2.55, a[..., 1] - 128, a[..., 2] - 128
    fy = (L + 16) / 116
    f = np.stack([fy + A / 500, fy, fy - B / 200], -1)
    t = np.where(f > 6 / 29, f ** 3, 3 * (6 / 29) ** 2 * (f - 4 / 29)) * _WP
    lin = np.clip(t @ _MI.T, 0, 1)
    c = np.where(lin <= 0.0031308, lin * 12.92, 1.055 * lin ** (1 / 2.4) - 0.055)
    return np.clip(c * 255 + 0.5, 0, 255).astype(np.uint8)


def lab_of(hexstr):
    return to_lab(rgb(hexstr).reshape(1, 1, 3))[0, 0]


def ground_lab(lab):
    """Warna dasar kain = warna yang paling sering muncul (motif selalu lebih jarang)."""
    q = (lab.reshape(-1, 3) // 3).astype(np.int32)
    u, c = np.unique(q, axis=0, return_counts=True)
    return u[c.argmax()].astype(np.float32) * 3 + 1.5


def motif_alpha(lab, bg):
    """0 di kain polos, 1 di motif."""
    return np.clip((np.linalg.norm(lab - bg, axis=2) - 5) / 16, 0, 1)[..., None]


def _lift_dark(lab, ground):
    """Di atas dasar yang gelap, motif aslinya dicerahkan supaya tetap terbaca."""
    out = lab.copy()
    if ground[0] < 115:
        out[..., 0] = np.clip(out[..., 0] + 28, 0, 255)
    return out


def recolor(img, ground, flower):
    """Ganti warna dasar dan warna bunga; daun dibiarkan hijau supaya motif tetap hidup."""
    lab = to_lab(img)
    bg = ground_lab(lab)
    a = motif_alpha(lab, bg)
    chroma = np.hypot(lab[..., 1] - 128, lab[..., 2] - 128)
    hue = np.degrees(np.arctan2(lab[..., 2] - 128, lab[..., 1] - 128)) % 360
    leaf = ((hue > 75) & (hue < 170) & (chroma > 6))[..., None]

    g, f = lab_of(ground), lab_of(flower)
    base = g + (lab - bg) * np.array([0.6, 0.2, 0.2], np.float32)
    petal = np.empty_like(lab)
    petal[..., 0] = np.clip(f[0] + (lab[..., 0] - np.median(lab[..., 0][a[..., 0] > 0.6])) * 0.8, 0, 255)
    petal[..., 1], petal[..., 2] = f[1], f[2]
    return from_lab(base * (1 - a) + np.where(leaf, _lift_dark(lab, g), petal) * a)


def reground(img, ground):
    """Ganti warna dasarnya saja; bunga tetap warna aslinya."""
    lab = to_lab(img)
    bg = ground_lab(lab)
    a = motif_alpha(lab, bg)
    g = lab_of(ground)
    base = g + (lab - bg) * np.array([0.6, 0.2, 0.2], np.float32)
    return from_lab(base * (1 - a) + _lift_dark(lab, g) * a)


def plain(ground, size, seed=3):
    """Kain polos bertenun halus, bersambung di keempat sisinya."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    weave = np.sin(xx * math.tau / 4) * np.sin(yy * math.tau / 4)
    n = rng.normal(0, 1, (size, size)).astype(np.float32)
    pad = np.pad(n, 8, mode="wrap")
    blur = np.asarray(Image.fromarray(((pad - pad.min()) / np.ptp(pad) * 255).astype(np.uint8))
                      .filter(ImageFilter.GaussianBlur(1.2)), np.float32)[8:-8, 8:-8]
    grain = (blur - blur.mean()) / (blur.std() + 1e-6)
    shade = 1 + 0.030 * weave + 0.035 * grain
    return np.clip(rgb(ground)[None, None] * shade[..., None], 0, 255).astype(np.uint8)


# ---------------- motif bersambung ----------------
def flatten(img, blur=0.22, denoise=0.6):
    """Ratakan cahaya foto kain (sudut foto selalu lebih gelap) dan buang derau kamera.

    Tanpa ini, pencahayaan yang tidak rata ikut terulang dan kain tampak belang-belang."""
    lab = to_lab(np.asarray(Image.fromarray(img).filter(ImageFilter.GaussianBlur(denoise))))
    L = lab[..., 0]
    big = np.asarray(Image.fromarray(np.clip(L, 0, 255).astype(np.uint8))
                     .filter(ImageFilter.GaussianBlur(blur * min(img.shape[:2]))), np.float32)
    lab[..., 0] = np.clip(L - big + big.mean(), 0, 255)
    return from_lab(lab)


def seamless(img, overlap=0.14):
    """Potong ubin yang bisa diulang tanpa garis sambung, dengan membaurkan tepi yang bertemu."""
    a = np.asarray(img, np.float32)
    h, w = a.shape[:2]
    ov = int(round(min(h, w) * overlap))
    nw, nh = w - ov, h - ov
    fx = np.linspace(0, 1, ov, dtype=np.float32)[None, :, None]
    t = a[:, :nw].copy()
    t[:, :ov] = a[:, :ov] * fx + a[:, nw:nw + ov] * (1 - fx)
    fy = np.linspace(0, 1, ov, dtype=np.float32)[:, None, None]
    o = t[:nh].copy()
    o[:ov] = t[:ov] * fy + t[nh:nh + ov] * (1 - fy)
    return np.clip(o, 0, 255).astype(np.uint8)


def resize(a, w, h):
    return np.asarray(Image.fromarray(a).resize((w, h), Image.LANCZOS))


def tiled(tile, tile_m, width_px, height_px, px_per_m):
    """Ulang satu ubin motif sampai menutupi kain seukuran yang diminta."""
    side = max(8, int(round(tile_m * px_per_m)))
    unit = resize(tile, side, side)
    return np.tile(unit, (height_px // side + 2, width_px // side + 2, 1))[:height_px, :width_px]


# ---------------- pola datar telekung ----------------
def polar_grid():
    a = (np.arange(TEL_PX) + 0.5) / TEL_PPM - HALF
    x, y = np.meshgrid(a, -a)          # baris atas gambar = y positif (belakang), sama seperti pattern.py
    return x, y, np.hypot(x, y), np.arctan2(x, -y)


def hem_of(shape, th):
    f, s, b = LENGTHS[shape]
    c = np.cos(th)
    return s + (f - b) / 2 * c + ((f + b) / 2 - s) * c * c


def scallop(mask, dist, along, pitch=0.034, amp=0.013):
    """Tepi bergelombang: alfa dipotong mengikuti gelombang kecil di sepanjang tepi."""
    wave = amp * (1 - np.abs(np.sin(along / pitch * math.pi)))
    mask[(dist >= 0) & (dist < wave)] = 0


def shape_mask(shape):
    """Topeng alfa satu bentuk mukena: putih = kain, hitam = terpotong. Putih = 255 di ketiga kanal
    karena three.js membaca alphaMap dari kanal hijau."""
    x, y, r, th = polar_grid()
    hem = hem_of(shape, th)
    mask = np.full((TEL_PX, TEL_PX), 255, np.uint8)
    scallop(mask, hem - r, th)
    if shape == "pita":
        front = (y < 0) & (r > 0.40)                        # belahan depan, dibuka mulai r = 0,40
        scallop(mask, np.where(front, np.abs(x), 9.0), r)
    return Image.fromarray(np.dstack([mask] * 3), "RGB")


# ---------------- pembuatan ----------------
def main():
    cfg = json.load(open(CONFIG))
    os.makedirs(OUT_DIR, exist_ok=True)
    tile_px = cfg["tile_px"]
    made = 0

    # topeng tepi, satu per bentuk yang tepinya dipotong; dipakai semua motif dan warna
    for sh in cfg["shapes"]:
        if not sh.get("cut"):
            continue
        name = f"shape-{sh['id']}.webp"
        shape_mask(sh["id"]).save(os.path.join(OUT_DIR, name), **WEBP)
        made += 1
        print(f"{name:28s} topeng tepi {os.path.getsize(os.path.join(OUT_DIR, name)) / 1024:6.0f} KB")

    for m in cfg["motifs"]:
        base = None
        if m["kind"] == "print":
            src = np.asarray(Image.open(os.path.join(SRC_DIR, m["source"])).convert("RGB"))
            base = resize(seamless(flatten(src)), tile_px, tile_px)

        for c in m["colours"]:
            mode = c["mode"]
            if mode == "keep":
                tile = base
            elif mode == "recolor":
                tile = recolor(base, c["ground"], c["flower"])
            elif mode == "ground":
                tile = reground(base, c["ground"])
            else:
                tile = plain(c["ground"], tile_px)

            stem = f"{m['id']}-{c['id']}"
            parts = ["telekung", "rok"] + (["kain"] if m.get("kain") else [])

            # telekung: pola datar 2,5 m, sama untuk semua bentuk
            Image.fromarray(tiled(tile, m["motif_m"], TEL_PX, TEL_PX, TEL_PPM)) \
                .save(os.path.join(OUT_DIR, f"{stem}-telekung.webp"), **WEBP)
            # rok: tepat 2 x 2 ubin, jadi web bisa mengulangnya sesuai ukuran rok tiap bentuk
            side = max(8, int(round(m["motif_m"] * ROK_PPM)))
            Image.fromarray(np.tile(resize(tile, side, side), (2, 2, 1))) \
                .save(os.path.join(OUT_DIR, f"{stem}-rok.webp"), **WEBP)
            if m.get("kain"):
                Image.fromarray(tiled(tile, m["motif_m"], KAIN_PX, KAIN_PX, KAIN_PX / KAIN_M)) \
                    .save(os.path.join(OUT_DIR, f"{stem}-kain.webp"), **WEBP)

            made += len(parts)
            kb = sum(os.path.getsize(os.path.join(OUT_DIR, f"{stem}-{p}.webp")) for p in parts) / 1024
            print(f"{stem:28s} {len(parts)} berkas {kb:6.0f} KB")

    print(f"\n{made} berkas → {os.path.relpath(OUT_DIR, ROOT)}")


if __name__ == "__main__":
    main()
