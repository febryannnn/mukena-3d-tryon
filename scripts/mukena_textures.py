"""Tekstur dua mukena wanita (motif ditiru secara prosedural dari foto rujukan, bukan menyalin fotonya).

Jalankan: python3 scripts/mukena_textures.py   → generated-assets/mukena/human/*.png
"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pattern import HALF, HOLE, LENGTHS

OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "generated-assets/mukena/human")
N = 2048
PPM = N / (2 * HALF)


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def grid():
    a = (np.arange(N) + 0.5) / PPM - HALF
    x, y = np.meshgrid(a, -a)  # baris atas gambar = y positif (belakang)
    r = np.hypot(x, y)
    th = np.arctan2(x, -y)
    return x, y, r, th


def hem_np(v, th):
    f, s, b = LENGTHS[v]
    c = np.cos(th)
    return s + (f - b) / 2 * c + ((f + b) / 2 - s) * c * c


def paste(img, mask, color):
    img[mask] = color


def daisy(d, cx, cy, R, petals, color, core, rot):
    for i in range(petals):
        a = rot + i * math.tau / petals
        tip = (cx + math.cos(a) * R, cy + math.sin(a) * R)
        w = math.pi / petals * 0.75
        p1 = (cx + math.cos(a - w) * R * 0.55, cy + math.sin(a - w) * R * 0.55)
        p2 = (cx + math.cos(a + w) * R * 0.55, cy + math.sin(a + w) * R * 0.55)
        d.polygon([(cx, cy), p1, tip, p2], fill=color)
        d.line([(cx, cy), tip], fill=core, width=2)
    d.ellipse([cx - R * 0.2, cy - R * 0.2, cx + R * 0.2, cy + R * 0.2], fill=core)
    d.ellipse([cx - R * 0.1, cy - R * 0.1, cx + R * 0.1, cy + R * 0.1], fill=color)


def blob(d, rnd, cx, cy, R, color):
    n = 11
    pts = [(cx + math.cos(i * math.tau / n) * R * rnd.uniform(0.45, 1.15), cy + math.sin(i * math.tau / n) * R * rnd.uniform(0.45, 1.15)) for i in range(n)]
    d.polygon(pts, fill=color)


def leopard(d, rnd, cx, cy, R):
    blob(d, rnd, cx, cy, R, rgb("#b9782b"))
    start = rnd.uniform(0, math.tau)
    for k in range(rnd.randint(3, 4)):
        a = start + k * math.tau / 4 + rnd.uniform(-0.2, 0.2)
        blob(d, rnd, cx + math.cos(a) * R * 1.0, cy + math.sin(a) * R * 1.0, R * 0.62, rgb("#24110a"))


def medallion(size):
    """Ubin tepi: bunga delapan kelopak dalam kotak, krem di atas cokelat."""
    s = size * 4
    im = Image.new("RGB", (s, s), rgb("#e9dcc3"))
    d = ImageDraw.Draw(im)
    c = s / 2
    d.rectangle([s * 0.05, s * 0.05, s * 0.95, s * 0.95], outline=rgb("#5a2a14"), width=s // 22)
    daisy(d, c, c, s * 0.36, 8, rgb("#6b2f17"), rgb("#c58a2e"), 0)
    for dx in (0.16, 0.84):
        for dy in (0.16, 0.84):
            d.regular_polygon((s * dx, s * dy, s * 0.07), 4, fill=rgb("#6b2f17"))
    return np.array(im.resize((size, size), Image.LANCZOS))


def trim(img, mask, along, across, width):
    """Pita bermedali: `along` = jarak menyusuri pita (m), `across` = jarak melintang 0..width (m)."""
    gold, dark = rgb("#c98a1e"), rgb("#2c1409")
    t = across / width
    paste(img, mask & (t < 0.07), dark)
    paste(img, mask & (t >= 0.07) & (t < 0.24), gold)
    paste(img, mask & (t >= 0.76) & (t < 0.93), gold)
    paste(img, mask & (t >= 0.93), dark)
    mid = mask & (t >= 0.24) & (t < 0.76)
    tile_m = width * 0.52
    tile = medallion(64)
    u = (np.mod(along[mid], tile_m) / tile_m * 63).astype(int)
    v = (np.clip((t[mid] - 0.24) / 0.52, 0, 0.999) * 64).astype(int)
    img[mid] = tile[v, u]


def batik_telekung():
    rnd = random.Random(5)
    base = Image.new("RGB", (N, N), rgb("#57220f"))
    d = ImageDraw.Draw(base)
    for _ in range(9000):
        x, y = rnd.uniform(0, N), rnd.uniform(0, N)
        d.ellipse([x, y, x + rnd.uniform(4, 16), y + rnd.uniform(4, 16)], fill=rgb(rnd.choice(["#4c1d0c", "#622914", "#521f0e"])))
    c = N / 2
    # tutul macan di lingkar luar
    for rr in np.arange(0.60, 1.18, 0.088):
        n = int(math.tau * rr / 0.09)
        for i in range(n):
            a = i * math.tau / n + rnd.uniform(-0.03, 0.03) + rr * 7
            r = (rr + rnd.uniform(-0.025, 0.025)) * PPM
            if rnd.random() < 0.82:
                leopard(d, rnd, c + math.sin(a) * r, c + math.cos(a) * r, rnd.uniform(0.018, 0.03) * PPM)
    # bunga besar di dada, punggung, dan lengan
    for rr, n, size in [(0.27, 6, 0.1), (0.48, 10, 0.125), (0.68, 9, 0.095)]:
        for i in range(n):
            a = i * math.tau / n + rr * 11 + rnd.uniform(-0.1, 0.1)
            r = (rr + rnd.uniform(-0.04, 0.04)) * PPM
            R = size * rnd.uniform(0.75, 1.1) * PPM
            col = rgb(rnd.choice(["#b2906c", "#9c7354", "#c0a67f", "#8d5c3c"]))
            daisy(d, c + math.sin(a) * r, c + math.cos(a) * r, R, rnd.choice([12, 14, 16]), col, rgb("#4a1f10"), rnd.uniform(0, 1))
    img = np.array(base)
    x, y, r, th = grid()
    H = hem_np("batik", th)
    W = 0.085
    trim(img, r > H - W, th * 1.0, r - (H - W), W)
    trim(img, (np.abs(x) < 0.046) & (y < 0) & (r > HOLE) & (r <= H - W), r, x + 0.046, 0.092)
    trim(img, r < HOLE + 0.04, th * (HOLE + 0.02), r - HOLE, 0.04)
    return Image.fromarray(img)


def batik_skirt(w=2048, h=1024):
    """u = keliling (1,6 m), v = tinggi (0,98 m); baris bawah gambar = hem."""
    rnd = random.Random(11)
    ppm = w / 1.6
    im = Image.new("RGB", (w, h), rgb("#5d2814"))
    d = ImageDraw.Draw(im)
    for yy in np.arange(0.0, 0.66, 0.075):
        for i in range(22):
            x = (i + (int(yy * 100) % 2) * 0.5) / 22 * w + rnd.uniform(-18, 18)
            y = yy * ppm + rnd.uniform(-22, 22)
            for ox in (-w, 0, w):
                leopard(d, random.Random(i * 97 + int(yy * 1000)), x + ox, y, 0.024 * ppm)
    # bagian bawah gelap dengan daun meruncing emas
    for k in range(80):                       # peralihan halus ke warna gelap
        t = k / 79
        y0 = h * (0.52 + 0.22 * t)
        shade = Image.new("L", (w, int(h * 0.22 / 80) + 2), int(255 * min(1, t * 1.1)))
        im.paste(rgb("#1b0d07"), (0, int(y0)), shade.point(lambda a: a if t > 0.35 else a // 3))
    d = ImageDraw.Draw(im)
    d.rectangle([0, h * 0.74, w, h], fill=rgb("#1b0d07"))
    for _ in range(520):
        x = rnd.uniform(0, w)
        base_y = rnd.uniform(h * 0.74, h * 1.02)
        L = rnd.uniform(0.05, 0.14) * ppm
        lean = rnd.uniform(-0.45, 0.45)
        col = rgb(rnd.choice(["#9c6428", "#7c4116", "#b9966a", "#4a1f0e", "#6a3418"]))
        for ox in (-w, 0, w):
            tip = (x + ox + lean * L, base_y - L)
            d.polygon([(x + ox - L * 0.04, base_y), (x + ox + lean * L * 0.35 - L * 0.045, base_y - L * 0.55), tip,
                       (x + ox + lean * L * 0.35 + L * 0.045, base_y - L * 0.5), (x + ox + L * 0.04, base_y)], fill=col)
    img = np.array(im)
    yy, xx = np.mgrid[0:h, 0:w]
    t = (h - 1 - yy) / ppm
    band = t < 0.06
    trim(img, band, xx / ppm, t, 0.06)
    return Image.fromarray(img)


def batik_lis(w=128, h=512):
    """Jalur depan: lebar = lebar pita (9,4 cm), tinggi = 4 kali lebar (tekstur diulang)."""
    ppm = w / 0.094
    yy, xx = np.mgrid[0:h, 0:w]
    img = np.zeros((h, w, 3), np.uint8)
    tile = 0.094 * 0.52
    # tinggi tekstur dibulatkan ke kelipatan ubin supaya sambungannya mulus
    along = yy / h * tile * 8
    trim(img, np.ones((h, w), bool), along, (xx + 0.5) / ppm, 0.094)
    return Image.fromarray(img)


def bow(size, color):
    s = size * 4
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = s / 2
    col = (*rgb(color), 255)
    for side in (-1, 1):
        d.polygon([(c, c - s * 0.03), (c + side * s * 0.38, c - s * 0.24), (c + side * s * 0.45, c - s * 0.05), (c + side * s * 0.34, c + s * 0.09), (c, c + s * 0.04)], fill=col)
        d.polygon([(c + side * s * 0.1, c - s * 0.03), (c + side * s * 0.33, c - s * 0.15), (c + side * s * 0.3, c - s * 0.01)], fill=(0, 0, 0, 0))
        d.polygon([(c, c), (c + side * s * 0.17, c + s * 0.38), (c + side * s * 0.23, c + s * 0.27), (c + side * s * 0.31, c + s * 0.32), (c + side * s * 0.1, c)], fill=col)
    d.ellipse([c - s * 0.07, c - s * 0.09, c + s * 0.07, c + s * 0.07], fill=col)
    return im.resize((size, size), Image.LANCZOS)


GREY = "#7d859f"


def ribbons(w, h, ppm, wrap=True):
    rnd = random.Random(3)
    im = Image.new("RGB", (w, h), rgb(GREY))
    step_x, step_y = 0.105 * ppm, 0.082 * ppm
    stamp = bow(int(0.056 * ppm), "#f6f4f2")
    nx = max(1, round(w / step_x))
    for j in range(int(h / step_y) + 1):
        for i in range(nx):
            x = (i + 0.5 * (j % 2)) * (w / nx) + rnd.uniform(-5, 5)
            y = j * step_y + rnd.uniform(-5, 5)
            s = stamp.rotate(rnd.uniform(-22, 22), resample=Image.BICUBIC)
            for ox in ((-w, 0, w) if wrap else (0,)):
                im.paste(s, (int(x + ox - s.width / 2), int(y - s.height / 2)), s)
    return im


def ribbon_telekung():
    img = np.dstack([np.array(ribbons(N, N, PPM, wrap=False)), np.full((N, N), 255, np.uint8)])
    x, y, r, th = grid()
    H = hem_np("pita", th)

    def scallop(dist, along):
        """Tepi bergelombang: potong alfa dan beri jahitan sewarna."""
        pitch, amp = 0.034, 0.013
        wave = amp * (1 - np.abs(np.sin(along / pitch * math.pi)))
        img[..., 3][(dist >= 0) & (dist < wave)] = 0
        line = (dist >= wave) & (dist < wave + 0.006)
        img[..., :3][line] = rgb("#a9afc2")

    scallop(H - r, th * 1.0)
    # belahan depan (dibuka di jaring kain mulai r = 0,4)
    front = (y < 0) & (r > 0.40)
    scallop(np.where(front, np.abs(x), 9.0), r)
    # lis di sekeliling wajah
    face = (r >= HOLE) & (r < HOLE + 0.018)
    img[..., :3][face] = rgb("#9aa1b6")
    img[..., :3][(r >= HOLE + 0.018) & (r < HOLE + 0.022)] = rgb("#767d94")
    return Image.fromarray(img, "RGBA")


def main():
    os.makedirs(OUT, exist_ok=True)
    batik_telekung().save(os.path.join(OUT, "batik_telekung.png"))
    batik_skirt().save(os.path.join(OUT, "batik_rok.png"))
    batik_lis().save(os.path.join(OUT, "batik_lis.png"))
    ribbon_telekung().save(os.path.join(OUT, "pita_telekung.png"))
    ribbons(2048, 1024, 2048 / 1.6).save(os.path.join(OUT, "pita_rok.png"))
    ribbons(512, 512, 1100).save(os.path.join(OUT, "pita_kain.png"))
    print("tekstur →", OUT)


if __name__ == "__main__":
    main()
