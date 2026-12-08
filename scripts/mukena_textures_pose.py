"""Tekstur tiga mukena pose baru (taupe bunga, rose berumbai, lavender pita), digambar prosedural.

Jalankan: python3 scripts/mukena_textures_pose.py   → generated-assets/mukena/human/*.png
"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import mukena_textures as mt
from pattern import HOLE

N, PPM, OUT = mt.N, mt.PPM, mt.OUT
rgb = mt.rgb
LAVENDER = "#97708f"


def mottled(w, h, base, spread, cell, seed):
    """Warna dasar dengan bintik halus, supaya kain tidak tampak seperti plastik."""
    rng = np.random.default_rng(seed)
    noise = Image.fromarray((rng.random((h // cell + 1, w // cell + 1)) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC)
    n = (np.asarray(noise, np.float32) / 255 - 0.5)[..., None]
    return Image.fromarray(np.clip(np.array(rgb(base), np.float32) + n * spread, 0, 255).astype(np.uint8))


def sprig(seed, s=96):
    """Gerombol bunga kecil lima kelopak dengan beberapa daun."""
    rnd = random.Random(seed)
    im = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    col = rgb(rnd.choice(["#776660", "#857074", "#93797d", "#6f605a", "#cdc7bf", "#a89290"]))
    for _ in range(rnd.randint(5, 9)):
        cx, cy, r = rnd.uniform(s * 0.2, s * 0.8), rnd.uniform(s * 0.2, s * 0.8), rnd.uniform(s * 0.06, s * 0.11)
        for k in range(5):
            a = k * math.tau / 5 + cx
            x, y = cx + math.cos(a) * r, cy + math.sin(a) * r
            d.ellipse([x - r * 0.62, y - r * 0.62, x + r * 0.62, y + r * 0.62], fill=(*col, 235))
    for _ in range(7):
        x, y, a = rnd.uniform(s * 0.1, s * 0.9), rnd.uniform(s * 0.1, s * 0.9), rnd.uniform(0, math.tau)
        d.line([(x, y), (x + math.cos(a) * s * 0.14, y + math.sin(a) * s * 0.14)], fill=(*rgb("#7b6b62"), 200), width=3)
    return im


def taupe():
    rnd = random.Random(21)
    im = mottled(N, N, "#968b80", 20, 3, 1)
    stamps = [sprig(k) for k in range(40)]
    c = N / 2
    for _ in range(5200):
        r = math.sqrt(rnd.uniform(0.40 ** 2, 1.22 ** 2))
        a = rnd.uniform(0, math.tau)
        edge = 0.60 + 0.07 * math.sin(a * 11) + 0.05 * math.sin(a * 23 + 1)     # batas atas bergerigi seperti rumpun
        if r < edge - 0.12 or (r < edge and rnd.random() > 0.2):
            continue
        s = int(rnd.uniform(0.028, 0.055) * PPM)
        st = rnd.choice(stamps).resize((s, s), Image.LANCZOS).rotate(rnd.uniform(0, 360), resample=Image.BICUBIC)
        im.paste(st, (int(c + math.sin(a) * r * PPM - s / 2), int(c + math.cos(a) * r * PPM - s / 2)), st)
    img = np.array(im)
    x, y, r, th = mt.grid()
    H = mt.hem_np("taupe", th)
    img[(r > H - 0.020) & (r < H - 0.016)] = rgb("#857a72")                      # jahitan tepi
    img[(np.abs(x) < 0.0022) & (y < 0) & (r > HOLE + 0.01)] = rgb("#8b8178")     # jahitan tengah depan
    return Image.fromarray(img)


def rose():
    img = np.array(mottled(N, N, "#c8939f", 9, 28, 2))
    x, y, r, th = mt.grid()
    H = mt.hem_np("rose", th)
    img[(r > H - 0.006)] = rgb("#b27d8a")
    img[(np.abs(x) < 0.002) & (y < 0) & (r > HOLE + 0.02)] = rgb("#b4818d")
    return Image.fromarray(img)


def lavender():
    mt.GREY = LAVENDER
    base = mt.ribbons(N, N, PPM, wrap=False)
    img = np.dstack([np.array(base), np.full((N, N), 255, np.uint8)])
    x, y, r, th = mt.grid()
    H = mt.hem_np("lavender", th)
    wave = 0.013 * (1 - np.abs(np.sin(th / 0.034 * math.pi)))
    img[..., 3][(H - r >= 0) & (H - r < wave)] = 0
    img[(H - r >= wave) & (H - r < wave + 0.006), :3] = rgb("#b395ae")
    img[(np.abs(x) < 0.0025) & (y < 0) & (r > HOLE), :3] = rgb("#7e5b78")
    img[(r >= HOLE) & (r < HOLE + 0.018), :3] = rgb("#a07b99")
    return Image.fromarray(img, "RGBA")


def main():
    os.makedirs(OUT, exist_ok=True)
    save = lambda im, n: im.save(os.path.join(OUT, n))
    save(taupe(), "taupe_telekung.png")
    save(mottled(1024, 1024, "#877c72", 12, 3, 3), "taupe_rok.png")
    save(rose(), "rose_telekung.png")
    save(mottled(1024, 1024, "#bd8895", 9, 28, 4), "rose_rok.png")
    save(lavender(), "lavender_telekung.png")
    mt.GREY = LAVENDER
    save(mt.ribbons(2048, 1024, 2048 / 1.6), "lavender_rok.png")
    print("tekstur →", OUT)


if __name__ == "__main__":
    main()
