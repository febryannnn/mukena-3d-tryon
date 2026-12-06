"""Bangun mannequin + mukena DUA POTONG dari model Sketchfab (CC-BY, Bui Hi) lalu ekspor .glb.

Jalankan (tanpa membuka Blender):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python-exit-code 1 \
      --python scripts/build_model.py -- [folder_preview]

Node di .glb:
  mannequin         badan (tangan turun di sisi badan), tinggi 1,70 m, kaki di z = 0
  mukena_telekung   kerudung menyatu dengan jubah A-line: bukaan wajah, lipit di hem, hem sekitar lutut
  mukena_rok        rok A-line terpisah, dari pinggang sampai lantai
  mukena_renda      renda bergigi + dua garis di hem telekung, tali kerudung di belakang kepala
Material kain `mat_kain` (telekung + rok) memakai satu tekstur gambar yang bisa diganti
(`public/textures/floral-pink.png` disediakan sebagai motif alternatif).
Satuan meter; di Blender Z ke atas, saat ekspor Y ke atas. Tanpa Draco.
"""
import json
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "assets-src/mannequin/scene.gltf")
OUT = os.path.join(ROOT, "public/models/mukena.glb")
OUT_BORDIR = os.path.join(ROOT, "public/models/mukena-bordir.glb")
TEX_DIR = os.path.join(ROOT, "public/textures")
WORK = os.path.join(ROOT, "generated-assets/mukena")
PREVIEW = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else None

BODY = {"1", "2", "4", "12", "13", "14", "15"}  # kepala, badan, kaki, mata
ARMS = {"3"}
ARM_ANGLE = math.radians(2)  # tangan turun di sisi badan, sedikit menjauh dari pinggul
HEIGHT = 1.70                # tinggi mannequin (m)

# ---------- 1. Impor dan turunkan tangan ----------
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")


def aim(pb, target):
    mw = arm.matrix_world
    h, t = mw @ pb.head, mw @ pb.tail
    q = (t - h).normalized().rotation_difference(target)
    R = Matrix.Translation(h) @ q.to_matrix().to_4x4() @ Matrix.Translation(-h)
    pb.matrix = mw.inverted() @ R @ mw @ pb.matrix
    bpy.context.view_layer.update()


for pb in list(arm.pose.bones):
    n = pb.name.lower()
    if "upperarm" in n and "twist" not in n:
        sgn = 1 if (arm.matrix_world @ pb.head).x > 0 else -1
        aim(pb, Vector((sgn * math.sin(ARM_ANGLE), 0, -math.cos(ARM_ANGLE))))

# ---------- 2. Bake pose, kaki di z = 0, tinggi 1,70 m ----------
dg = bpy.context.evaluated_depsgraph_get()
bm_body = bmesh.new()
arm_pts, body_pts = [], []
for o in bpy.data.objects:
    if o.type != "MESH" or o.name not in BODY | ARMS:
        continue
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    m.transform(o.matrix_world)
    bm_body.from_mesh(m)
    (arm_pts if o.name in ARMS else body_pts).append(np.array([v.co[:] for v in m.vertices]))
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
for l in list(bm_body.loops.layers.uv):
    bm_body.loops.layers.uv.remove(l)
bmesh.ops.remove_doubles(bm_body, verts=bm_body.verts, dist=0.0005)
arm_pts = np.vstack(arm_pts)
body_pts = np.vstack(body_pts)

z_min, z_max = float(body_pts[:, 2].min()), float(body_pts[:, 2].max())
S = HEIGHT / (z_max - z_min)
bmesh.ops.transform(bm_body, matrix=Matrix.Diagonal((S, S, S, 1.0)) @ Matrix.Translation((0, 0, -z_min)), verts=bm_body.verts)
for P_ in (arm_pts, body_pts):
    P_[:, 2] -= z_min
    P_ *= S
print("SKALA mannequin", round(S, 4), "tinggi", round(float(body_pts[:, 2].max()), 3))


# ---------- 3. Tekstur dan material ----------
def np_to_image(name, arr, path=None):
    h, w = arr.shape[:2]
    rgba = np.ones((h, w, 4), dtype=np.float32)
    rgba[..., :3] = arr
    img = bpy.data.images.new(name, w, h)
    img.pixels.foreach_set(rgba[::-1].ravel())  # Blender mulai dari kiri-bawah
    if path:
        os.makedirs(os.path.dirname(path), exist_ok=True)
        img.filepath_raw = path
        img.file_format = "PNG"
        img.save()
    img.pack()
    return img


def make_weave_texture(size=512, base=(0.82, 0.83, 0.87), seed=3):
    """Kain polos abu dengan tenunan halus (tiling mulus)."""
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    weave = 0.5 + 0.5 * np.sin(xx * 2 * math.pi / 4) * np.sin(yy * 2 * math.pi / 4)
    noise = rng.normal(0, 1, (size, size)).astype(np.float32)
    k = np.ones(3) / 3
    noise = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 1, mode="wrap"), k, mode="valid"), 1, noise)
    img = np.empty((size, size, 3), dtype=np.float32)
    shade = 1.0 + 0.035 * (weave - 0.5) + 0.05 * noise
    for c in range(3):
        img[..., c] = np.clip(base[c] * shade, 0, 1)
    return img


def make_floral_texture(size=1024, seed=7):
    """Motif bunga pink (alternatif untuk fitur ganti motif)."""
    rng = np.random.default_rng(seed)
    img = np.empty((size, size, 3), dtype=np.float32)
    img[:] = (0.96, 0.90, 0.93)
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    pinks = [(0.86, 0.55, 0.70), (0.92, 0.66, 0.78), (0.80, 0.45, 0.62), (0.95, 0.74, 0.83)]

    def blob(cx, cy, R, color, petals):
        ph = rng.uniform(0, 6.28)
        r = int(R * 1.5) + 2
        for ox in (-size, 0, size):
            for oy in (-size, 0, size):
                x0, x1 = int(cx + ox - r), int(cx + ox + r)
                y0, y1 = int(cy + oy - r), int(cy + oy + r)
                if x1 < 0 or y1 < 0 or x0 >= size or y0 >= size:
                    continue
                xs, ys = max(x0, 0), max(y0, 0)
                xe, ye = min(x1, size), min(y1, size)
                dx = xx[ys:ye, xs:xe] - (cx + ox)
                dy = yy[ys:ye, xs:xe] - (cy + oy)
                d = np.hypot(dx, dy)
                th = np.arctan2(dy, dx)
                edge = R * (0.62 + 0.38 * np.abs(np.cos(petals / 2 * (th + ph))))
                region = img[ys:ye, xs:xe]
                region[d < edge] = color
                region[d < R * 0.22] = (0.99, 0.88, 0.92)

    for _ in range(430):
        blob(rng.uniform(0, size), rng.uniform(0, size), rng.uniform(7, 15), pinks[rng.integers(4)], 5)
    for _ in range(1100):
        blob(rng.uniform(0, size), rng.uniform(0, size), rng.uniform(3, 7), pinks[rng.integers(4)], 5)
    return img


def make_lace_texture(size=256):
    """Renda krem dengan lubang bulat kecil dan pinggiran bergigi."""
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32)
    img = np.empty((size, size, 3), dtype=np.float32)
    img[:] = (0.97, 0.96, 0.93)
    cell = size / 4
    d = np.hypot((xx % cell) - cell / 2, (yy % cell) - cell / 2)
    img[d < cell * 0.17] = (0.70, 0.68, 0.64)
    ring = np.abs(d - cell * 0.34) < cell * 0.05
    img[ring] = (1.0, 1.0, 0.98)
    return img


img_kain = np_to_image("kain_abu", make_weave_texture(), os.path.join(TEX_DIR, "kain-abu.png"))
np_to_image("floral_pink", make_floral_texture(), os.path.join(TEX_DIR, "floral-pink.png"))
img_renda = np_to_image("renda_krem", make_lace_texture(), os.path.join(TEX_DIR, "renda-krem.png"))


def new_material(name, rgb, rough, metal=0.0, image=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    mat.diffuse_color = (*rgb, 1)
    if image:
        tn = nt.nodes.new("ShaderNodeTexImage")
        tn.image = image
        tn.extension = "REPEAT"
        nt.links.new(tn.outputs["Color"], bsdf.inputs["Base Color"])
    return mat


mat_skin = new_material("mat_mannequin", (0.86, 0.74, 0.64), 0.55)
mat_kain = new_material("mat_kain", (1, 1, 1), 0.7, image=img_kain)
mat_renda = new_material("mat_renda", (1, 1, 1), 0.8, image=img_renda)


def make_bordir_texture(w=512, tile=(0.10, 0.138)):
    """Bordir berlubang (cutwork) satu ubin: 2 scallop di bawah, bunga dan daun berlubang, garis jahit di atas.
    RGBA: putih (diwarnai di web), alfa 0 = lubang. Baris pertama array = atas gambar."""
    h = int(round(w * tile[1] / tile[0]))
    W_, H_ = tile
    xs = (np.arange(w) + 0.5) / w * W_
    ys = H_ - (np.arange(h) + 0.5) / h * H_  # y = 0 di bawah
    X, Y = np.meshgrid(xs, ys)
    alpha = np.ones((h, w), np.float32)
    shade = np.ones((h, w), np.float32)

    def ell(cx, cy, a, b, rot):
        out = np.full((h, w), 9.0, np.float32)
        for ox in (-W_, 0.0, W_):
            dx, dy = X - cx - ox, Y - cy
            c, s_ = math.cos(rot), math.sin(rot)
            u, v = dx * c + dy * s_, -dx * s_ + dy * c
            out = np.minimum(out, (u / a) ** 2 + (v / b) ** 2)
        return out

    def hole(f, ring=1.7):
        alpha[f < 1] = 0
        shade[(f >= 1) & (f < ring)] = np.minimum(shade[(f >= 1) & (f < ring)], 0.80)

    r = 0.025
    edge = np.full((h, w), 9.0, np.float32)
    for cx in (0.025, 0.075):
        dx = np.abs(X - cx)
        e = np.where(dx < r, r - np.sqrt(np.maximum(r * r - dx ** 2, 0)) + 0.002, 9)
        edge = np.minimum(edge, e)
        hole(ell(cx, 0.017, 0.0042, 0.0042, 0))                       # lubang kecil di tiap scallop
        for k in range(5):                                            # bunga 5 kelopak berlubang
            a_ = k * 2 * math.pi / 5 + math.pi / 2
            hole(ell(cx + 0.0105 * math.cos(a_), 0.056 + 0.0105 * math.sin(a_), 0.0085, 0.0042, a_))
        shade[ell(cx, 0.056, 0.0032, 0.0032, 0) < 1] = 0.86          # putik
    for cx in (0.0, 0.05):                                            # daun di antara scallop
        hole(ell(cx - 0.007, 0.042, 0.010, 0.0038, math.radians(55)))
        hole(ell(cx + 0.007, 0.042, 0.010, 0.0038, math.radians(125)))
    for k in range(8):                                                # deretan lubang kecil di atas
        hole(ell(0.00625 + k * 0.0125, 0.098, 0.0028, 0.0028, 0), ring=2.2)
        hole(ell(0.0125 * k, 0.083, 0.0060, 0.0024, math.radians(30 if k % 2 else -30)))
    alpha[Y < edge] = 0                                               # tepi bawah bergelombang
    shade[(Y >= edge) & (Y < edge + 0.0022)] = 0.78
    for y0 in (0.112, 0.128):                                         # garis jahit
        shade[np.abs(Y - y0) < 0.0007] = 0.78
    rng = np.random.default_rng(5)
    shade *= 1 + 0.03 * rng.normal(0, 1, shade.shape).astype(np.float32)
    rgba = np.ones((h, w, 4), np.float32)
    rgba[..., :3] = np.clip(shade, 0, 1)[..., None]
    rgba[..., 3] = alpha
    return rgba


def np_to_image_rgba(name, arr, path):
    h, w = arr.shape[:2]
    img = bpy.data.images.new(name, w, h, alpha=True)
    img.pixels.foreach_set(arr[::-1].ravel())
    img.alpha_mode = "STRAIGHT"
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    img.pack()
    return img


img_bordir = np_to_image_rgba("bordir", make_bordir_texture(), os.path.join(TEX_DIR, "bordir.png"))
mat_bordir = new_material("mat_bordir", (1, 1, 1), 0.6, image=img_bordir)
_nt = mat_bordir.node_tree
_tex = next(n for n in _nt.nodes if n.type == "TEX_IMAGE")
_bsdf = next(n for n in _nt.nodes if n.type == "BSDF_PRINCIPLED")
_rnd = _nt.nodes.new("ShaderNodeMath")
_rnd.operation = "ROUND"  # alfa dibulatkan: ekspor glTF sebagai MASK (lubang tegas)
_nt.links.new(_tex.outputs["Alpha"], _rnd.inputs[0])
_nt.links.new(_rnd.outputs[0], _bsdf.inputs["Alpha"])


def finish_object(name, bmx, mat, solidify=0.0, smooth=True):
    me = bpy.data.meshes.new(name)
    bmx.to_mesh(me)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if solidify:
        mod = ob.modifiers.new("solid", "SOLIDIFY")
        mod.thickness = solidify
        mod.offset = 1
        me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        ob.modifiers.remove(mod)
        ob.data = me2
        me2.materials.clear()
        me2.materials.append(mat)
        me2.name = name
    for p in ob.data.polygons:
        p.use_smooth = smooth
    return ob


mannequin = finish_object("mannequin", bm_body, mat_skin)
bm_body.free()

# ---------- 4. Profil badan per ketinggian ----------
ZS = np.arange(0.0, 1.745, 0.01)


def smooth(a, w=9):
    k = np.ones(w) / w
    return np.convolve(np.pad(a, w // 2, mode="edge"), k, mode="valid")


def window(pts, z, w):
    z = min(z, float(pts[:, 2].max()) - w)
    sel = pts[np.abs(pts[:, 2] - z) < w]
    return sel if len(sel) else pts[np.abs(pts[:, 2] - z) < 4 * w]


AX = np.zeros_like(ZS); CY = np.zeros_like(ZS); BY = np.zeros_like(ZS)
ARM_X = np.zeros_like(ZS); ARM_Y0 = np.zeros_like(ZS); ARM_Y1 = np.zeros_like(ZS)
arm_zmin = float(arm_pts[:, 2].min())
for i, z in enumerate(ZS):
    sel = window(body_pts, z, 0.02)
    AX[i] = np.abs(sel[:, 0]).max()
    CY[i] = (sel[:, 1].max() + sel[:, 1].min()) / 2
    BY[i] = (sel[:, 1].max() - sel[:, 1].min()) / 2
    asel = arm_pts[np.abs(arm_pts[:, 2] - z) < 0.02]
    if len(asel) and z > arm_zmin:
        ARM_X[i] = np.abs(asel[:, 0]).max()
        ARM_Y0[i], ARM_Y1[i] = asel[:, 1].min(), asel[:, 1].max()
    else:
        ARM_Y0[i], ARM_Y1[i] = CY[i], CY[i]
AX, CY, BY, ARM_X = smooth(AX), smooth(CY, 41), smooth(BY), smooth(ARM_X, 5)
body_ax = lambda z: float(np.interp(z, ZS, AX))
body_cy = lambda z: float(np.interp(z, ZS, CY))
body_by = lambda z: float(np.interp(z, ZS, BY))


def interp_pts(z, pts):
    zz, aa, bb = zip(*pts)
    return float(np.interp(z, zz, aa)), float(np.interp(z, zz, bb))


# ---------- 5. Parameter bentuk ----------
Z_HEAD_TOP = float(body_pts[:, 2].max())
Z_CHIN = 1.495                    # ujung bawah dagu (diukur dari mesh mannequin)
Z_HEM_T = 0.53                    # hem telekung (sekitar lutut)
Z_WAIST = 1.02                    # pinggang rok
HOOD_TOP = Z_HEAD_TOP + 0.010     # puncak kerudung
HOOD_DOME0 = HOOD_TOP - 0.115
HOLE = (Z_CHIN + 0.077, 0.080, 0.064)  # pusat z, setengah tinggi, setengah lebar bukaan wajah
N_THETA = 384
PLEATS = 48                       # jumlah lipit di hem
BACK_SHIFT = 0.055                # jubah jatuh sedikit ke belakang di bawah


def centre_y(z, shift=BACK_SHIFT, top=1.3, span=0.7):
    return body_cy(z) + shift * float(np.clip((top - z) / span, 0, 1))


# rok (dibuat dulu karena telekung harus melebihinya)
ROK_PTS = [(0.0, 0.33, 0.36), (0.3, 0.29, 0.31), (0.6, 0.255, 0.22), (0.9, 0.23, 0.19), (Z_WAIST, 0.22, 0.18)]
rok_A = np.array([interp_pts(z, ROK_PTS)[0] for z in ZS])
rok_B = np.array([interp_pts(z, ROK_PTS)[1] for z in ZS])
rok_A = np.maximum(smooth(rok_A, 5), np.maximum(AX + 0.022, np.where(ARM_X > 0, ARM_X + 0.014, 0)))
rok_B = np.maximum(smooth(rok_B, 5), BY + 0.04)
rok_Af = lambda z: float(np.interp(z, ZS, rok_A))
rok_Bf = lambda z: float(np.interp(z, ZS, rok_B))

# telekung: tenda dari kepala ke hem, lebih lebar dari bahu + tangan + rok
TEL_PTS = [  # (z, setengah lebar x, setengah tebal y): dekat badan, melebar pelan ke hem, miring ke kepala
    (Z_HEM_T, 0.355, 0.255), (0.80, 0.31, 0.225), (1.05, 0.27, 0.195), (1.25, 0.245, 0.175), (1.35, 0.235, 0.165),
    (1.42, 0.222, 0.158), (1.46, 0.205, 0.152), (1.50, 0.178, 0.145), (1.54, 0.150, 0.135), (1.58, 0.124, 0.127),
    (1.62, 0.106, 0.120), (1.66, 0.092, 0.113), (HOOD_TOP, 0.086, 0.110),
]
tel_A = np.array([interp_pts(z, TEL_PTS)[0] for z in ZS])
tel_B = np.array([interp_pts(z, TEL_PTS)[1] for z in ZS])
req_A = np.maximum(AX + 0.02, ARM_X + np.where(ZS > 1.38, 0.018, 0.024))  # di pundak kain boleh bertumpu dekat bahu
req_A = np.where(ZS > 1.48, AX + 0.011, req_A)
req_A = np.maximum(req_A, np.where((ZS < Z_WAIST + 0.02), rok_A + 0.03, 0))
cy_arr = np.array([centre_y(z) for z in ZS])
req_B = np.maximum(BY + 0.024, np.maximum(cy_arr - ARM_Y0, ARM_Y1 - cy_arr) + 0.03)
req_B = np.where(ZS > 1.48, BY + 0.011, req_B)
req_B = np.maximum(req_B, np.where((ZS < Z_WAIST + 0.02), rok_B + 0.03, 0))
tel_A = np.maximum(smooth(np.maximum(tel_A, req_A), 9), req_A)
tel_B = np.maximum(smooth(np.maximum(tel_B, req_B), 11), req_B)
# pastikan setiap titik badan dan lengan ada di dalam oval kain: yang ditambah hanya kedalaman
# depan-belakang (B), supaya siluet dari depan (A) tetap miring dari kepala ke bahu
_pts = np.vstack([body_pts, arm_pts])
_bneed = np.zeros_like(ZS)
for i, z in enumerate(ZS):
    if z > 1.48:
        continue
    sel = _pts[np.abs(_pts[:, 2] - z) < 0.01]
    if len(sel):
        q = np.clip(np.abs(sel[:, 0]) / tel_A[i], 0, 0.95)
        _bneed[i] = (np.abs(sel[:, 1] - cy_arr[i]) / np.sqrt(1 - q * q)).max() * 1.10
tel_B = np.maximum(tel_B, smooth(np.maximum(tel_B, _bneed), 9))
tel_B = np.maximum(tel_B, _bneed)
tel_Af = lambda z: float(np.interp(z, ZS, tel_A))
tel_Bf = lambda z: float(np.interp(z, ZS, tel_B))


# ---------- 6. Permukaan ----------
Z_TIE = Z_CHIN + 0.035


def back_w(th):
    """0 di depan (-Y), 1 di belakang (+Y)."""
    return float(np.clip((math.sin(th) + 0.1) / 0.9, 0, 1))


def tie_z(th):
    return Z_TIE - 0.075 * back_w(th)  # tali turun ke tengkuk di belakang


HD_Z = np.arange(1.38, 1.665, 0.01)
HD_N = 96
_hd = None


def head_table():
    """Jarak sumbu -> permukaan kepala per (z, sudut), dihaluskan. NaN bila tak kena."""
    global _hd
    if _hd is not None:
        return _hd
    T = np.full((len(HD_Z), HD_N), np.nan)
    for a, z in enumerate(HD_Z):
        c = Vector((0, body_cy(z), z))
        for b in range(HD_N):
            th = 2 * math.pi * b / HD_N
            hit = head_bvh.ray_cast(c, Vector((math.cos(th), math.sin(th), 0)), 0.5)
            if hit[0] is not None:
                T[a, b] = hit[3]
    T = np.where(np.isnan(T), np.nanmedian(T), T)
    for _ in range(10):  # haluskan kuat: hidung/alis/telinga tidak ikut membentuk kain
        T = (np.roll(T, 1, 1) + 2 * T + np.roll(T, -1, 1)) / 4
        T = np.vstack([T[:1], (T[:-2] + 2 * T[1:-1] + T[2:]) / 4, T[-1:]])
    _hd = T
    return T


def head_dist(z, th):
    z = max(z, 1.50)  # di bawah dagu, kain jatuh dari garis dagu (bukan menempel ke leher)
    T = head_table()
    fz = float(np.clip((z - HD_Z[0]) / 0.01, 0, len(HD_Z) - 1.001))
    fb = (th % (2 * math.pi)) / (2 * math.pi) * HD_N
    a0, b0 = int(fz), int(fb) % HD_N
    ta, tb = fz - a0, fb - int(fb)
    b1 = (b0 + 1) % HD_N
    return float((T[a0, b0] * (1 - tb) + T[a0, b1] * tb) * (1 - ta) + (T[a0 + 1, b0] * (1 - tb) + T[a0 + 1, b1] * tb) * ta)


def telekung_point(z, th, extra=0.0):
    """Titik di permukaan luar telekung: z, sudut th (0 = +x, -pi/2 = depan -Y)."""
    scale = 1.0
    low = float(np.clip((1.30 - z) / 1.30, 0, 1))
    amp = 0.014 + 0.06 * low ** 1.2
    if z >= HOOD_DOME0:
        s_ = min(1.0, (z - HOOD_DOME0) / (HOOD_TOP - HOOD_DOME0))
        scale = math.sqrt(max(0.0, 1 - s_ * s_))
        amp *= scale
    f = 1 + amp * (0.55 * math.sin(5 * th + 1.0 + 1.5 * z) + 0.3 * math.sin(9 * th + 2 * z) + 0.25 * math.sin(15 * th - 3 * z))
    # kain jatuh: lipatan besar bergelombang pelan dari bahu ke hem
    drape = float(np.clip((1.50 - z) / 0.5, 0, 1)) * float(np.clip((z - 0.55) / 0.4, 0, 1)) ** 0.3
    f += 0.03 * drape * (math.sin(3 * th + 0.8 + 1.2 * z) + 0.6 * math.sin(7 * th - 0.5 - 2.0 * z))
    deep = float(np.clip((1.35 - z) / 0.5, 0, 1)) ** 1.3  # lipatan vertikal dalam, makin dalam ke bawah
    f += 0.05 * deep * (0.5 + 0.5 * math.sin(9 * th + 0.6 + 0.8 * z)) * (0.6 + 0.4 * math.sin(2 * th))
    # lipit (pleat) beraturan di ujung bawah
    ramp = float(np.clip((Z_HEM_T + 0.12 - z) / 0.12, 0, 1)) ** 1.5
    f += 0.026 * ramp * (0.35 * math.sin(PLEATS * th) + 0.65 * math.sin(PLEATS * th + 0.5 * math.sin(7 * th)) )
    # tali kerudung: kain mengerut di belakang kepala + kerutan di atasnya
    w = back_w(th)
    dz_ = z - tie_z(th)
    f *= 1 - 0.07 * w * math.exp(-(dz_ / 0.022) ** 2)
    if 0 < dz_ < 0.14:
        f += 0.012 * w * math.sin(30 * th) * math.sin(math.pi * dz_ / 0.14)
    # hem bergelombang
    # hem: naik di samping (kain tertahan lengan), turun di depan dan belakang, sedikit bergelombang
    wave = (0.075 * math.cos(th) ** 2 - 0.025 + 0.010 * math.sin(5 * th + 1.3) - 0.02 * back_w(th)) * float(np.clip((0.95 - z) / 0.4, 0, 1))
    cy = centre_y(z)
    x = tel_Af(z) * scale * f * math.cos(th)
    y = cy + tel_Bf(z) * scale * f * math.sin(th)
    if z > 1.40:  # kerudung hijab menempel ke dahi, pipi, dan bawah dagu (kontur kepala dihaluskan)
        sec = float(np.clip(1 - abs(((th + math.pi / 2 + math.pi) % (2 * math.pi)) - math.pi) / 1.1, 0, 1))
        z0 = 1.55 - 0.13 * sec
        t_ = float(np.clip((z - z0) / 0.06, 0, 1)); w_ = t_ * t_ * (3 - 2 * t_)
        hy = body_cy(z)
        dx, dy = x, y - hy
        r_cur = math.hypot(dx, dy)
        r_tgt = head_dist(z, math.atan2(dy, dx)) + 0.018
        if r_cur > r_tgt and r_cur > 1e-6:
            k = (r_cur + (r_tgt - r_cur) * w_) / r_cur
            x, y = dx * k, hy + dy * k
    if extra:
        n = math.hypot(x, y - cy) or 1.0
        x += extra * x / n
        y += extra * (y - cy) / n
    return Vector((x, y, z + wave))


def rok_point(z, th):
    amp = 0.006 + 0.03 * float(np.clip((0.95 - z) / 0.95, 0, 1))
    f = 1 + amp * (0.5 * math.sin(7 * th + 0.7 + 2.0 * z) + 0.3 * math.sin(13 * th + 3 * z) + 0.2 * math.sin(21 * th - 2 * z))
    cy = centre_y(z, shift=0.03, top=0.9, span=0.9)
    return Vector((rok_Af(z) * f * math.cos(th), cy + rok_Bf(z) * f * math.sin(th), z))


# ---------- 6b. Kepala mannequin sebagai BVH (dipakai head_table) ----------
from mathutils.bvhtree import BVHTree
_hv = [v.co.copy() for v in mannequin.data.vertices]
_tris = [tuple(p.vertices) for p in mannequin.data.polygons
         if all(_hv[i].z > 1.30 and abs(_hv[i].x) < 0.13 for i in p.vertices)]
head_bvh = BVHTree.FromPolygons(_hv, _tris)

# ---------- 7. Membangun mesh ----------
THETA0 = math.pi / 2  # kolom pertama tiap cincin = tengah belakang, tempat jahitan UV


def build_tube(zs, pointfn, n_theta=N_THETA, dome=False, hole=None, cen_y=None):
    """Tabung dari cincin titik (bawah ke atas). Tiap titik diberi label ring/kolom untuk UV."""
    bmx = bmesh.new()
    l_ring = bmx.verts.layers.int.new("ring")
    l_col = bmx.verts.layers.int.new("col")
    rings = []
    for j, z in enumerate(zs):
        ring = []
        for i in range(n_theta):
            v = bmx.verts.new(pointfn(z, THETA0 + 2 * math.pi * i / n_theta))
            v[l_ring], v[l_col] = j, i
            ring.append(v)
        rings.append(ring)
    for j in range(len(zs) - 1):
        for i in range(n_theta):
            i2 = (i + 1) % n_theta
            try:
                bmx.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
            except ValueError:
                continue
    if dome:
        bmesh.ops.remove_doubles(bmx, verts=bmx.verts, dist=0.0003)
    if hole:  # bukaan wajah di depan (-Y), oval
        hz, hh, hw = hole
        kill = []
        for f in bmx.faces:
            c = f.calc_center_median()
            if c.y < cen_y(c.z) and (c.x / hw) ** 2 + ((c.z - hz) / hh) ** 2 < 1:
                kill.append(f)
        bmesh.ops.delete(bmx, geom=kill, context="FACES")
        rim = set()
        for v in bmx.verts:  # tepi bukaan diproyeksikan ke oval
            if v.co.y < cen_y(v.co.z) and any(e.is_boundary for e in v.link_edges):
                r = math.hypot(v.co.x / hw, (v.co.z - hz) / hh)
                if 0.4 < r < 1.8:
                    v.co.x /= r
                    v.co.z = hz + (v.co.z - hz) / r
                    rim.add(v)
        for _ in range(3):  # haluskan tepi
            new = {}
            for v in rim:
                nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary and e.other_vert(v) in rim]
                if len(nb) == 2:
                    new[v] = (nb[0].co + nb[1].co + 2 * v.co) / 4
            for v, c in new.items():
                v.co = c
    bmesh.ops.recalc_face_normals(bmx, faces=bmx.faces)
    return bmx


def zgrid(spec):
    out = []
    for a, b, d in spec:
        out.extend(np.arange(a, b, d).tolist())
    out.append(spec[-1][1])
    return np.array(out)


def make_object(name, bmx, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    bmx.to_mesh(me)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = smooth
    return ob


def unwrap_metric(ob, n_theta, z_up):
    """Bentangkan kain seperti pola jahit (ABF), jahitan di tengah belakang.
    Hasil: UV per-loop dalam meter, depan tegak lurus ke atas, pulau mulai di (0, 0)."""
    me = ob.data
    cv = np.array([d.value for d in me.attributes["col"].data])
    rv = np.array([d.value for d in me.attributes["ring"].data])
    for e in me.edges:
        a, b = e.vertices
        e.use_seam = bool(cv[a] == 0 and cv[b] == 0)
    me.uv_layers.new(name="UVMap")
    bpy.context.view_layer.update()
    for o in bpy.context.scene.objects:
        if o is not None:
            o.select_set(False)
    bpy.context.view_layer.objects.active = ob
    ob.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    methods = [i.identifier for i in bpy.ops.uv.unwrap.get_rna_type().properties["method"].enum_items]
    bpy.ops.uv.unwrap(method="ANGLE_BASED" if "ANGLE_BASED" in methods else methods[0], margin=0.0)
    bpy.ops.object.mode_set(mode="OBJECT")
    me = ob.data
    nl = len(me.loops)
    uv = np.zeros(nl * 2)
    me.uv_layers["UVMap"].data.foreach_get("uv", uv)
    uv = uv.reshape(-1, 2)
    lv = np.zeros(nl, dtype=np.int64)
    me.loops.foreach_get("vertex_index", lv)
    # skala ke meter: luas 3D / luas UV
    a3 = sum(p.area for p in me.polygons)
    auv = 0.0
    for p in me.polygons:
        q = uv[p.loop_start:p.loop_start + p.loop_total]
        auv += 0.5 * abs(np.dot(q[:, 0], np.roll(q[:, 1], -1)) - np.dot(q[:, 1], np.roll(q[:, 0], -1)))
    uv = uv * math.sqrt(a3 / auv)
    vuv = {}
    for k, vi in enumerate(lv):
        vuv.setdefault(int(vi), uv[k])
    def vid(ring, col):
        return int(np.where((rv == ring) & (cv == col))[0][0])
    front = n_theta // 2  # THETA0 + pi = depan (-Y)
    p0 = vuv[vid(0, front)]
    p1 = vuv[vid(z_up, front)]
    ang = math.pi / 2 - math.atan2(p1[1] - p0[1], p1[0] - p0[0])
    R = np.array([[math.cos(ang), -math.sin(ang)], [math.sin(ang), math.cos(ang)]])
    uv = uv @ R.T
    vuv = {k: R @ v for k, v in vuv.items()}
    if vuv[vid(0, front + 1)][0] < vuv[vid(0, front)][0]:  # +x harus ke kanan dilihat dari depan
        uv[:, 0] *= -1
        vuv = {k: np.array([-v[0], v[1]]) for k, v in vuv.items()}
    lo = uv.min(0)
    uv -= lo
    hem = [vuv[vid(0, c)] - lo for c in range(n_theta)]
    return uv, uv.max(0), hem


def solidify(ob, t, mat):
    mod = ob.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = t
    mod.offset = 1
    me2 = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    ob.modifiers.remove(mod)
    old = ob.data
    ob.data = me2
    bpy.data.meshes.remove(old)
    me2.name = ob.name
    me2.materials.clear()
    me2.materials.append(mat)


# --- telekung dan rok
zs_tel = zgrid([(Z_HEM_T, Z_HEM_T + 0.14, 0.006), (Z_HEM_T + 0.14, 1.36, 0.02), (1.36, HOOD_TOP, 0.008)])
tel_ob = make_object("mukena_telekung",
                     build_tube(zs_tel, telekung_point, dome=True, hole=HOLE, cen_y=centre_y), mat_kain)
zs_rok = zgrid([(0.004, 0.30, 0.02), (0.30, Z_WAIST, 0.025)])
N_ROK = 320
rok_ob = make_object("mukena_rok", build_tube(zs_rok, rok_point, n_theta=N_ROK), mat_kain)

uv_tel, size_tel, hem_tel = unwrap_metric(tel_ob, N_THETA, int(np.argmin(np.abs(zs_tel - 1.0))))
uv_rok, size_rok, _ = unwrap_metric(rok_ob, N_ROK, int(np.argmin(np.abs(zs_rok - 0.6))))
TEX_M = np.maximum(size_tel, size_rok) + 0.04  # ukuran kain di tekstur (meter): satu tekstur untuk semua bagian
for ob, uv in ((tel_ob, uv_tel), (rok_ob, uv_rok)):
    ob.data.uv_layers["UVMap"].data.foreach_set("uv", ((uv + 0.02) / TEX_M).ravel())
    for a in ("ring", "col"):
        ob.data.attributes.remove(ob.data.attributes[a])
    solidify(ob, 0.003, mat_kain)
    for p in ob.data.polygons:
        p.use_smooth = True
with open(os.path.join(TEX_DIR, "uv_info.json"), "w") as fh:
    json.dump({"tex_w_m": float(TEX_M[0]), "tex_h_m": float(TEX_M[1]),
               "telekung_m": [float(x) for x in size_tel], "rok_m": [float(x) for x in size_rok],
               "tel_hem": [[float((h[0] + 0.02) / TEX_M[0]), float((h[1] + 0.02) / TEX_M[1])] for h in hem_tel]}, fh)
print("UV kain", "tekstur", TEX_M.round(3), "m; telekung", size_tel.round(3), "rok", size_rok.round(3))

# --- renda, garis hem, tali kerudung (tiga node, material mat_renda), bordir (file terpisah)
OFF = 0.0058  # di luar permukaan kain (tebal kain 3 mm)


def new_bm():
    b = bmesh.new()
    return b, b.loops.layers.uv.new("UVMap")


def add_band(bm, uvl, z_top, z_bot_fn, rows, width_u, offset=OFF, n=N_THETA):
    """Pita melingkar dari z_top ke z_bot(th), mengikuti permukaan telekung."""
    rr = []
    for r in range(rows + 1):
        ring = []
        for i in range(n):
            th = 2 * math.pi * i / n
            z = z_top + (z_bot_fn(th) - z_top) * r / rows
            ring.append(bm.verts.new(telekung_point(z, th, extra=offset)))
        rr.append(ring)
    for r in range(rows):
        for i in range(n):
            i2 = (i + 1) % n
            f = bm.faces.new((rr[r][i], rr[r][i2], rr[r + 1][i2], rr[r + 1][i]))
            u0, u1 = i / n * width_u, (i + 1) / n * width_u
            v0, v1 = r / rows, (r + 1) / rows
            for loop, uv in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uvl].uv = uv


SCALLOP = 64
renda_bm, uvl = new_bm()
add_band(renda_bm, uvl, Z_HEM_T + 0.050, lambda th: Z_HEM_T - 0.016 * abs(math.sin(SCALLOP * th / 2)) ** 1.6 + 0.002, 4, 55, n=768)
renda_ob = finish_object("mukena_renda", renda_bm, mat_renda, solidify=0.0015)
garis_bm, uvl = new_bm()
add_band(garis_bm, uvl, Z_HEM_T + 0.085, lambda th: Z_HEM_T + 0.077, 1, 48, offset=OFF - 0.0015)
add_band(garis_bm, uvl, Z_HEM_T + 0.110, lambda th: Z_HEM_T + 0.102, 1, 48, offset=OFF - 0.0015)
garis_ob = finish_object("mukena_garis", garis_bm, mat_renda, solidify=0.0015)

# tali kerudung: setengah cincin di belakang kepala, ujungnya menyusup ke kain
tali_bm, uvl = new_bm()
th0, th1 = -math.pi / 2 + 1.05, 3 * math.pi / 2 - 1.05
n_path, n_side, r_cord = 120, 8, 0.0055
rings_c = []
for k in range(n_path + 1):
    th = th0 + (th1 - th0) * k / n_path
    ends = min(k, n_path - k) / (0.12 * n_path)
    c = telekung_point(tie_z(th), th, extra=-0.003 + 0.0088 * min(1.0, ends))
    radial = (c - Vector((0, centre_y(c.z), c.z))).normalized()
    rings_c.append([tali_bm.verts.new(c + radial * (r_cord * math.cos(2 * math.pi * s_ / n_side))
                                      + Vector((0, 0, r_cord * math.sin(2 * math.pi * s_ / n_side))))
                    for s_ in range(n_side)])
for k in range(n_path):
    for s_ in range(n_side):
        s2 = (s_ + 1) % n_side
        f = tali_bm.faces.new((rings_c[k][s_], rings_c[k][s2], rings_c[k + 1][s2], rings_c[k + 1][s_]))
        for loop in f.loops:
            loop[uvl].uv = (0.5, 0.5)
bmesh.ops.recalc_face_normals(tali_bm, faces=tali_bm.faces)
tali_ob = finish_object("mukena_tali", tali_bm, mat_renda)
for b_ in (renda_bm, garis_bm, tali_bm):
    b_.free()


# bordir berlubang: pita lebar di hem + pita kerut di sekeliling wajah
def front_point(x, z, extra=0.0):
    """Titik pada permukaan depan telekung dengan koordinat x dan z tertentu."""
    lo, hi = -math.pi + 0.03, -0.03
    for _ in range(28):
        mid = 0.5 * (lo + hi)
        if telekung_point(z, mid).x < x:
            lo = mid
        else:
            hi = mid
    return telekung_point(z, 0.5 * (lo + hi), extra=extra)


def grid_faces(bm, uvl, P, U, V):
    """Sambung grid titik P[baris][kolom] (kolom melingkar) dengan UV U[baris][kolom+1], V[baris]."""
    vv = [[bm.verts.new(p) for p in row] for row in P]
    n = len(P[0])
    for r in range(len(P) - 1):
        for i in range(n):
            i2 = (i + 1) % n
            f = bm.faces.new((vv[r][i], vv[r][i2], vv[r + 1][i2], vv[r + 1][i]))
            for loop, uv in zip(f.loops, ((U[r][i], V[r]), (U[r][i + 1], V[r]), (U[r + 1][i + 1], V[r + 1]), (U[r + 1][i], V[r + 1]))):
                loop[uvl].uv = uv


def arc_u(row, tile):
    s = [0.0]
    for i in range(len(row)):
        s.append(s[-1] + (row[(i + 1) % len(row)] - row[i]).length)
    return [x / tile for x in s]


BORDIR_TILE = (0.10, 0.138)  # satu ubin tekstur bordir: 2 scallop, tinggi pita 13,8 cm
bordir_bm, uvl = new_bm()
NB, ROWS_B = 768, 6
z_top_b, z_bot_b = Z_HEM_T + 0.098, Z_HEM_T - 0.040
P = [[telekung_point(z_top_b + (z_bot_b - z_top_b) * r / ROWS_B, THETA0 + 2 * math.pi * i / NB, extra=OFF + 0.0005)
      for i in range(NB)] for r in range(ROWS_B + 1)]
u_mid = arc_u(P[ROWS_B // 2], BORDIR_TILE[0])
grid_faces(bordir_bm, uvl, P, [u_mid] * (ROWS_B + 1), [1 - r / ROWS_B for r in range(ROWS_B + 1)])
hz, hh, hw = HOLE
SC = [1.0, 1.09, 1.18, 1.27, 1.36]
NF = 200
P = []
for k, sc in enumerate(SC):
    t = k / (len(SC) - 1)
    P.append([front_point(hw * sc * math.cos(2 * math.pi * i / NF), hz + hh * sc * math.sin(2 * math.pi * i / NF),
                          extra=0.0035 + math.sin(math.pi * t) * 0.0028 * (0.5 + 0.5 * math.sin(56 * 2 * math.pi * i / NF)))
              for i in range(NF)])
u_in = arc_u(P[0], BORDIR_TILE[0] / 2)
grid_faces(bordir_bm, uvl, P, [u_in] * len(SC), [0.45 * (1 - k / (len(SC) - 1)) for k in range(len(SC))])
bmesh.ops.recalc_face_normals(bordir_bm, faces=bordir_bm.faces)
bordir_ob = finish_object("mukena_bordir", bordir_bm, mat_bordir)
bordir_bm.free()

# ---------- 8. Pratinjau (opsional) dan simpan .blend ----------
os.makedirs(WORK, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, "mukena.blend"))

if PREVIEW:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x, sc.render.resolution_y = 700, 1000
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    for name, pos, tgt in (("depan", (0, -3.5, 0.95), 0.85), ("serong", (2.5, -2.5, 1.1), 0.85), ("belakang", (-1.9, 3.0, 1.1), 0.85),
                           ("samping", (3.5, 0, 0.95), 0.85), ("wajah", (0.6, -1.5, 1.6), 1.5), ("bawah", (1.6, -1.8, 0.1), 0.6), ("hem", (1.3, -1.1, 0.7), 0.55)):
        cam.location = pos
        cam.rotation_euler = (Vector((0, 0, tgt)) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(PREVIEW, f"preview_{name}.png")
        bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam)

# ---------- 9. Ekspor: model utama, lalu bordir sebagai file terpisah (dimuat web bila dipilih) ----------
os.makedirs(os.path.dirname(OUT), exist_ok=True)


def export(path, objs):
    for o in bpy.data.objects:
        o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=False, export_yup=True)


main_objs = [o for o in bpy.data.objects if o.type == "MESH" and o is not bordir_ob]
export(OUT, main_objs)
export(OUT_BORDIR, [bordir_ob])
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"}
print("TRIANGLES", tri)
print("DONE", OUT, os.path.getsize(OUT) / 1e6, "MB;", OUT_BORDIR, os.path.getsize(OUT_BORDIR) / 1e6, "MB")
