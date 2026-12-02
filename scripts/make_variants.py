"""Buat varian warna dan motif dari public/models/mukena.glb tanpa menjalankan Blender.

Cara kerja: salin GLB, ganti gambar tekstur material `mat_kain` (telekung + rok) dengan gambar baru,
lalu susun ulang bagian biner. Bentuk model tidak berubah.

Jalankan:  python3 scripts/make_variants.py
Hasil:     public/models/mukena-<nama>.glb  dan  public/textures/<nama>.png
"""
import io
import json
import math
import os
import struct

import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "public/models/mukena.glb")
TEX_DIR = os.path.join(ROOT, "public/textures")
OUT_DIR = os.path.join(ROOT, "public/models")
TARGET_IMAGE = "kain-abu"  # nama gambar yang dipakai mat_kain di GLB sumber


def weave(base, size=512, seed=3):
    """Kain polos berwarna dengan tenunan halus; tiling mulus."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    w = 0.5 + 0.5 * np.sin(xx * 2 * math.pi / 4) * np.sin(yy * 2 * math.pi / 4)
    noise = rng.normal(0, 1, (size, size)).astype(np.float32)
    k = np.ones(3) / 3
    noise = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 1, mode="wrap"), k, mode="valid"), 1, noise)
    shade = 1.0 + 0.035 * (w - 0.5) + 0.05 * noise
    img = np.stack([np.clip(base[c] * shade, 0, 1) for c in range(3)], -1)
    return img


def floral(bg, colors, core, size=1024, seed=7, n_big=430, n_small=1100, r_big=(7, 15), r_small=(3, 7)):
    """Motif bunga kecil berulang (tiling mulus)."""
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


# nama -> (judul, fungsi pembuat gambar)
VARIANTS = {
    "hijau": ("Polos hijau teal", lambda: weave((0.10, 0.42, 0.45))),
    "navy": ("Polos biru navy", lambda: weave((0.16, 0.22, 0.42))),
    "maroon": ("Polos maroon", lambda: weave((0.45, 0.14, 0.20))),
    "krem": ("Polos krem", lambda: weave((0.93, 0.89, 0.80))),
    "floral-pink": ("Bunga pink", lambda: floral(
        (0.96, 0.90, 0.93), [(0.86, 0.55, 0.70), (0.92, 0.66, 0.78), (0.80, 0.45, 0.62), (0.95, 0.74, 0.83)], (0.99, 0.88, 0.92), n_big=110, n_small=300, r_big=(15, 30), r_small=(7, 14))),
    "floral-ungu": ("Bunga ungu kecil di dasar putih", lambda: floral(
        (0.97, 0.96, 0.98), [(0.62, 0.55, 0.82), (0.74, 0.66, 0.90), (0.88, 0.60, 0.76), (0.80, 0.72, 0.93)], (0.99, 0.93, 0.80),
        seed=11, n_big=100, n_small=420, r_big=(12, 22), r_small=(6, 11))),
}


def png_bytes(arr):
    im = Image.fromarray((np.clip(arr, 0, 1) * 255 + 0.5).astype(np.uint8), "RGB")
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def read_glb(path):
    b = open(path, "rb").read()
    magic, ver, _ = struct.unpack("<4sII", b[:12])
    assert magic == b"glTF" and ver == 2
    jl, jt = struct.unpack("<I4s", b[12:20])
    assert jt == b"JSON"
    j = json.loads(b[20:20 + jl])
    off = 20 + jl
    bl, bt = struct.unpack("<I4s", b[off:off + 8])
    assert bt == b"BIN\x00"
    return j, b[off + 8:off + 8 + bl]


def write_glb(path, j, views):
    """Susun ulang BIN dari daftar potongan (urut sesuai bufferViews) dan tulis GLB."""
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
    out = struct.pack("<4sII", b"glTF", 2, 12 + 8 + len(js) + 8 + len(blob))
    out += struct.pack("<I4s", len(js), b"JSON") + js + struct.pack("<I4s", len(blob), b"BIN\x00") + bytes(blob)
    open(path, "wb").write(out)


def main():
    j0, bin0 = read_glb(SRC)
    idx = next(i for i, im in enumerate(j0["images"]) if im.get("name") == TARGET_IMAGE)
    bv_idx = j0["images"][idx]["bufferView"]
    os.makedirs(TEX_DIR, exist_ok=True)
    for name, (title, make) in VARIANTS.items():
        png = png_bytes(make())
        open(os.path.join(TEX_DIR, f"{name}.png"), "wb").write(png)
        j = json.loads(json.dumps(j0))
        views = [bytes(bin0[bv["byteOffset"]:bv["byteOffset"] + bv["byteLength"]]) for bv in j0["bufferViews"]]
        views[bv_idx] = png
        j["images"][idx]["name"] = name
        out = os.path.join(OUT_DIR, f"mukena-{name}.glb")
        write_glb(out, j, views)
        print(f"{name:12s} {title:34s} tekstur {len(png) / 1024:6.0f} KB  GLB {os.path.getsize(out) / 1e6:5.2f} MB")


if __name__ == "__main__":
    main()
