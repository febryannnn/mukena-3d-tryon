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

HERE = os.path.dirname(os.path.abspath(__file__))  # percobaan siku: semua hasil ditulis ke folder ini saja
ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
SRC = os.path.join(ROOT, "assets-src/mannequin/scene.gltf")  # butuh scene.bin di folder yang sama (tidak ada di git, 62 MB)
# Pose dipilih lewat variabel lingkungan POSE (bawaan: base). Tiap pose: sudut tangan dari badan (derajat),
# condong tangan ke depan, bentuk hem, dan kekuatan lipatan.
#   oval  : hem oval (setengah lebar, setengah tebal, z depan, z samping)
#   wrist : hem membusur dari tengah depan (z) naik ke kedua pergelangan tangan (seperti tangan memegang kain)
#   flare : hem lebar bergelombang, seperti kain berputar
def V(out_deg, fwd=0.0):
    """Arah tulang: out_deg = sudut dari arah lurus ke bawah menuju samping luar, fwd < 0 = ke depan."""
    a_ = math.radians(out_deg)
    return (math.sin(a_), fwd, -math.cos(a_))


# arms: tiap sisi (L = kiri mannequin / +x, R = kanan / -x) -> (arah lengan atas, arah lengan bawah).
# x selalu ditulis positif = ke luar badan.
POSES = {
    "base": dict(label="Tangan di bawah", arms={"L": (V(2), V(2)), "R": (V(2), V(2))},
                 hem=("oval", 0.38, 0.24, 0.60, 0.66), folds=0.035),
    # foto renda sage: kedua tangan terentang ke samping dan agak ke depan, siku sedikit menekuk,
    # tangan kanan lebih tinggi dari tangan kiri
    # siku menekuk sekitar 30 derajat (sebelumnya 8-11, terlihat kaku): lengan bawah naik dan maju, pergelangan bergeser < 4 cm
    "terentang": dict(label="Terentang", arms={"L": (V(40, -0.15), V(60, -0.62)), "R": (V(50, -0.15), V(72, -0.62))},
                      hem=("wrist", 0.60), folds=0.04),
    # foto batik: lengan atas di sisi badan, siku ditekuk, lengan bawah ke depan-samping setinggi pinggang
    "setengah": dict(label="Setengah terentang", arms={"L": (V(14, 0.02), (0.55, -0.80, -0.22)), "R": (V(14, 0.02), (0.55, -0.80, -0.22))},
                     hem=("wrist", 0.58), folds=0.04),
    # foto pink: tangan sedikit membuka di bawah kain, kain mengembang lebar
    "mengembang": dict(label="Mengembang", arms={"L": (V(16), V(26, -0.15)), "R": (V(16), V(26, -0.15))},
                       hem=("flare", 0.60, 0.48, 0.58, 0.63), folds=0.07),
}
POSE = os.environ.get("POSE", "base")
PZ = POSES[POSE]
OUT = os.path.join(HERE, f"models/pose-{POSE}.glb")
OUT_BORDIR = os.path.join(HERE, f"models/pose-{POSE}-bordir.glb")
TEX_FIXED = np.array([2.8, 2.2])  # ukuran kain di tekstur (meter), sama untuk semua pose agar tekstur bisa dipakai bersama
TEX_DIR = os.path.join(HERE, "textures")
WORK = HERE
PREVIEW = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else None
if PREVIEW:
    PREVIEW = os.path.join(PREVIEW, POSE)

BODY = {"1", "2", "4", "12", "13", "14", "15"}  # kepala, badan, kaki, mata
ARMS = {"3"}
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


for stage in ("upperarm", "forearm"):  # lengan atas dulu, lalu lengan bawah (siku)
    for pb in list(arm.pose.bones):
        n = pb.name.lower()
        if stage in n and "twist" not in n and "share" not in n:
            side = "L" if (arm.matrix_world @ pb.head).x > 0 else "R"
            v_ = PZ["arms"][side][0 if stage == "upperarm" else 1]
            sx = 1 if side == "L" else -1
            aim(pb, Vector((sx * v_[0], v_[1], v_[2])).normalized())
WRIST_RAW = {}
for pb in arm.pose.bones:
    if "_hand_" in pb.name.lower():
        w_ = arm.matrix_world @ pb.head
        WRIST_RAW["L" if w_.x > 0 else "R"] = w_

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
WRISTS = {k: np.array([w_.x * S, w_.y * S, (w_.z - z_min) * S]) for k, w_ in WRIST_RAW.items()}
print("POSE", POSE, "pergelangan", {k: np.round(w_, 3).tolist() for k, w_ in WRISTS.items()})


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
Z_WAIST = 1.02                    # pinggang
ROK_TOP = 1.30                    # rok naik sampai bawah ketiak: sisi badan di bawah lengan tertutup kain
HOOD_TOP = Z_HEAD_TOP + 0.010     # puncak kerudung
HOOD_DOME0 = HOOD_TOP - 0.115
HOLE = (Z_CHIN + 0.077, 0.080, 0.064)  # pusat z, setengah tinggi, setengah lebar bukaan wajah
N_THETA = 384
PLEATS = 48                       # jumlah lipit di hem
BACK_SHIFT = 0.055                # jubah jatuh sedikit ke belakang di bawah


def centre_y(z, shift=BACK_SHIFT, top=1.3, span=0.7):
    return body_cy(z) + shift * float(np.clip((top - z) / span, 0, 1))


# rok (dibuat dulu karena telekung harus melebihinya)
ROK_PTS = [(0.0, 0.30, 0.33), (0.3, 0.275, 0.29), (0.6, 0.25, 0.22), (0.9, 0.225, 0.19), (Z_WAIST, 0.215, 0.175), (ROK_TOP, 0.19, 0.15)]
rok_A = np.array([interp_pts(z, ROK_PTS)[0] for z in ZS])
rok_B = np.array([interp_pts(z, ROK_PTS)[1] for z in ZS])
rok_A = np.maximum(smooth(rok_A, 5), AX + 0.022)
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
req_A = AX + 0.02
req_A = np.where(ZS > 1.48, AX + 0.011, req_A)
req_A = np.maximum(req_A, np.where((ZS < Z_WAIST + 0.02), rok_A + 0.03, 0))
cy_arr = np.array([centre_y(z) for z in ZS])
req_B = BY + 0.024
req_B = np.where(ZS > 1.48, BY + 0.011, req_B)
req_B = np.maximum(req_B, np.where((ZS < Z_WAIST + 0.02), rok_B + 0.03, 0))
tel_A = np.maximum(smooth(np.maximum(tel_A, req_A), 9), req_A)
tel_B = np.maximum(smooth(np.maximum(tel_B, req_B), 11), req_B)
# pastikan setiap titik badan dan lengan ada di dalam oval kain: yang ditambah hanya kedalaman
# depan-belakang (B), supaya siluet dari depan (A) tetap miring dari kepala ke bahu
_pts = body_pts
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


HD_Z = np.arange(1.38, 1.695, 0.01)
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
    for a in range(len(HD_Z)):  # baris dekat puncak kepala yang sebagian tak kena: isi dari baris di bawahnya
        bad = np.isnan(T[a])
        if bad.all():
            T[a] = T[a - 1] * 0.9 if a else np.nanmedian(T)
        elif bad.any():
            T[a, bad] = np.nanmin(T[a])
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
        r_tgt = head_dist(z, math.atan2(dy, dx)) + 0.013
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
    """Tabung dari cincin titik pada ketinggian zs (bawah ke atas)."""
    return build_grid([[pointfn(z, THETA0 + 2 * math.pi * i / n_theta) for i in range(n_theta)] for z in zs],
                      dome=dome, hole=hole, cen_y=cen_y)


def build_grid(ring_pts, dome=False, hole=None, cen_y=None):
    """Permukaan dari cincin-cincin titik (bawah ke atas), kolom 0 di tengah belakang.
    Tiap titik diberi label ring/kolom untuk UV."""
    n_theta = len(ring_pts[0])
    zs = ring_pts
    bmx = bmesh.new()
    l_ring = bmx.verts.layers.int.new("ring")
    l_col = bmx.verts.layers.int.new("col")
    rings = []
    for j, pts in enumerate(ring_pts):
        ring = []
        for i in range(n_theta):
            v = bmx.verts.new(Vector(pts[i]))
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


# --- lengan terentang sebagai kapsul: kain harus lewat di atas / di luar lengan
from mathutils.kdtree import KDTree


def arm_capsule(sgn):
    P = arm_pts[arm_pts[:, 0] * sgn > 0.10]
    m = P.mean(0)
    _, _, vt = np.linalg.svd(P - m, full_matrices=False)
    d = vt[0] if vt[0][0] * sgn > 0 else -vt[0]
    t = (P - m) @ d
    radial = np.linalg.norm((P - m) - np.outer(t, d), axis=1)
    edges = np.arange(t.min(), t.max() + 0.02, 0.02)
    rb = np.array([np.percentile(radial[(t >= a) & (t < a + 0.02)], 95) if np.any((t >= a) & (t < a + 0.02)) else 0.03
                   for a in edges])
    return dict(m=m, d=d, t0=float(t.min()), t1=float(t.max()), edges=edges, r=np.minimum(smooth(rb, 3), 0.055))


ARMS_C = [arm_capsule(1), arm_capsule(-1)]


def push_arms(p, margin=0.018):
    for c in ARMS_C:
        t = float((p - c["m"]) @ c["d"])
        tc = min(max(t, c["t0"]), c["t1"])  # di luar ujung: jarak ke ujung (ujung kapsul bulat)
        ax = c["m"] + c["d"] * tc
        off = p - ax
        dist = float(np.linalg.norm(off))
        r = float(np.interp(tc, c["edges"], c["r"])) + margin
        if dist < r:
            p = ax + (off / dist if dist > 1e-6 else np.array([0.0, 0.0, 1.0])) * r
    return p


# badan tanpa lengan (kepala, badan, kaki) sebagai BVH
_kd = KDTree(len(arm_pts))
for k_, q_ in enumerate(arm_pts):
    _kd.insert(q_, k_)
_kd.balance()
_mv = [v.co.copy() for v in mannequin.data.vertices]
_is_arm = [(_kd.find(v)[2] or 1.0) < 1e-3 for v in _mv]
body_bvh = BVHTree.FromPolygons(_mv, [tuple(p.vertices) for p in mannequin.data.polygons])  # badan + lengan


def push_body(p, margin=0.018):
    if p[2] > 1.50:
        return p
    c = np.array([0.0, body_cy(p[2]), p[2]])
    d = p - c
    d[2] = 0
    r = float(np.linalg.norm(d))
    if r < 1e-6:
        return p
    d /= r
    # sinar dari luar ke arah sumbu: kena permukaan TERLUAR (lengan bila ada di luar badan)
    far = 1.2
    hit = body_bvh.ray_cast(Vector(c + d * far), Vector(-d), far)
    if hit[0] is not None and r < far - hit[3] + margin:
        p = c + d * (far - hit[3] + margin)
    return p


def rok_centre(z):
    return centre_y(z, shift=0.03, top=0.9, span=0.9)


def push_rok(p, margin=0.025):
    z = p[2]
    if z > ROK_TOP + 0.01:
        return p
    A, B, cyr = rok_Af(z) + margin, rok_Bf(z) + margin, rok_centre(z)
    q = (p[0] / A) ** 2 + ((p[1] - cyr) / B) ** 2
    if q < 1:
        s_ = 1 / math.sqrt(q)
        p = np.array([p[0] * s_, cyr + (p[1] - cyr) * s_, z])
    return p


def push_all(p):
    return push_rok(push_body(p))


# --- telekung: bagian atas (kerudung + pundak) dari cincin, bagian bawah jubah lingkaran
Z_S = 1.50                        # batas: di atas ini kerudung, di bawahnya kain jatuh dari pundak ke hem
N_LOW = 46
# hem jubah menurut pose
CYH = body_cy(0.9)
HEM = PZ["hem"]
if HEM[0] == "wrist":
    ZF = HEM[1]
    YH = max(0.25, max(CYH - w_[1] for w_ in WRISTS.values()) + 0.05)  # tangan di depan: panel depan ikut maju
    WR, WRZ = {}, {}
    for side, w_ in WRISTS.items():
        xh = abs(float(w_[0])) + 0.02
        zhs = float(w_[2]) + 0.07                     # hem sedikit di atas pergelangan (kain menutup lengan)
        zc = (ZF ** 2 - zhs ** 2 - xh ** 2) / (2 * ZF - 2 * zhs)  # dari depan hem = busur lingkaran
        WR[side] = (xh, zc, zc - ZF, float(w_[1]))
        WRZ[side] = zhs
        print("hem", side, "pusat z", round(zc, 3), "jari-jari", round(zc - ZF, 3))


def hem_point(th):
    c, s_ = math.cos(th), math.sin(th)
    if HEM[0] == "wrist":
        def arc(side):  # busur dari bawah tengah (sudut 0) sampai pergelangan (sudut phw)
            xh, zc, rc, wy = WR[side]
            ph = math.atan2(xh, zc - WRZ[side]) * abs(c)
            return np.array([math.copysign(rc * math.sin(ph), c), CYH + YH * s_ + (wy - CYH) * c * c, zc - rc * math.cos(ph)])
        wl = smoothstep((c + 0.35) / 0.7)  # busur kiri dan kanan menyambung halus di tengah depan/belakang
        return arc("L") * wl + arc("R") * (1 - wl)
    if HEM[0] == "flare":
        _, xh, yh, zf, zs = HEM
        k = 1 + 0.09 * math.sin(5 * th + 0.7) + 0.05 * math.sin(3 * th + 2.0)   # kain melambai
        return np.array([xh * c * k, CYH + yh * s_ * k, zf + (zs - zf) * c * c + 0.045 * math.sin(3 * th + 1.1)])
    _, xh, yh, zf, zs = HEM
    return np.array([xh * c, CYH + yh * s_, zf + (zs - zf) * c * c])


THS = [THETA0 + 2 * math.pi * i / N_THETA for i in range(N_THETA)]
Z_A = 1.62  # kain "digantung" di samping kepala, lalu ditarik kencang ke hem melewati titik terluar bahu/lengan


def sec_front(th):
    """1 di depan wajah, 0 ke samping/belakang (sama dengan telekung_point)."""
    return float(np.clip(1 - abs(((th + math.pi / 2 + math.pi) % (2 * math.pi)) - math.pi) / 1.1, 0, 1))


def axis(z):
    return np.array([0.0, body_cy(z), z])


Z_CROWN = HOOD_TOP - 0.012


def outer_r(z, u, margin=None):
    """Jarak dari sumbu ke permukaan TERLUAR (kepala, badan, lengan, rok) ke arah u pada ketinggian z."""
    if margin is None:
        margin = 0.013 if z > 1.50 else (0.04 if z > 1.25 else 0.02)  # kepala rapat; bahu longgar agar tak menonjol
    c = axis(z)
    far = 1.2
    hit = body_bvh.ray_cast(Vector((c[0] + u[0] * far, c[1] + u[1] * far, z)), Vector((-u[0], -u[1], 0.0)), far)
    r = far - hit[3] + margin if hit[0] is not None else 0.0
    if z <= ROK_TOP:
        A_, B_, dy = rok_Af(z), rok_Bf(z), rok_centre(z) - c[1]
        qa = (u[0] / A_) ** 2 + (u[1] / B_) ** 2
        qb = -2 * u[1] * dy / B_ ** 2
        qc = (dy / B_) ** 2 - 1
        r = max(r, (-qb + math.sqrt(max(qb * qb - 4 * qa * qc, 0.0))) / (2 * qa) + 0.025)
    return r


def anchor_z(th):
    """Titik gantung kain: di depan dari rahang/dagu (1,49); di samping dan belakang dari puncak kepala,
    sehingga kain membungkus kepala dan lepas dengan landai di bagian kepala terlebar (tanpa sudut)."""
    dth = abs(((th + math.pi / 2 + math.pi) % (2 * math.pi)) - math.pi)
    return 1.49 + (Z_CROWN - 1.49) * smoothstep((dth - 0.5) / 0.9)


def taut(th):
    """Garis kain seperti tali kencang dari samping kepala (Z_A) ke hem: selubung luar dari
    kepala, bahu, lengan, dan rok. Hasil: arah u dan fungsi r(z)."""
    H = hem_point(th)
    cH = axis(H[2])
    u_hem = H[:2] - cH[:2]
    u_hem /= np.linalg.norm(u_hem)
    za = anchor_z(th)
    a2 = np.array(telekung_point(za, th))[:2] - axis(za)[:2]
    u_top = a2 / np.linalg.norm(a2)

    def u_of(z):  # arah kain berputar pelan dari arah kepala (atas) ke arah titik hem (bawah)
        f = smoothstep((za - z) / max(za - H[2], 1e-6))
        v = u_top * (1 - f) + u_hem * f
        return v / np.linalg.norm(v)
    rA = float(np.linalg.norm(a2))
    pts = [(-za, rA)] + [(-z, outer_r(z, u_of(z))) for z in np.arange(za - 0.01, H[2] + 0.005, -0.01)]
    pts.append((-H[2], float(np.linalg.norm(H[:2] - cH[:2]))))
    hull = []
    for q in pts:  # selubung atas (monotone chain)
        while len(hull) >= 2 and ((hull[-1][0] - hull[-2][0]) * (q[1] - hull[-2][1])
                                  - (hull[-1][1] - hull[-2][1]) * (q[0] - hull[-2][0])) >= 0:
            hull.pop()
        hull.append(q)
    ht = np.array([h_[0] for h_ in hull])
    hr = np.array([h_[1] for h_ in hull])
    return u_of, H, (lambda z: float(np.interp(-z, ht, hr)))


def smoothstep(x):
    x = min(max(x, 0.0), 1.0)
    return x * x * (3 - 2 * x)


def drape_point(z, th, u, rz):
    """Titik kain pada ketinggian z: di atas titik gantung = kerudung yang menempel ke kepala/wajah,
    di bawahnya = garis kencang ke hem (dicampur halus 2 cm di bawah titik gantung)."""
    za = anchor_z(th)
    if z >= za:
        return np.array(telekung_point(z, th))
    p = axis(z)
    uz = u(z)
    p = np.array([p[0] + uz[0] * rz(z), p[1] + uz[1] * rz(z), z])
    w = smoothstep((z - (za - 0.02)) / 0.02)
    if w > 0:
        p = p * (1 - w) + np.array(telekung_point(z, th)) * w
    return p


zs_top = zgrid([(Z_S, HOOD_TOP, 0.008)])
G = np.zeros((N_LOW + 1, N_THETA, 3))
TOP = []
for i, th in enumerate(THS):
    u, H, rz = taut(th)
    zz = np.linspace(H[2], Z_S, 240)
    line = np.array([drape_point(z, th, u, rz) for z in zz])
    s_ = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(line, axis=0), axis=1))])
    for j in range(N_LOW + 1):
        sj = s_[-1] * (j / N_LOW) ** 1.15
        k = int(min(np.searchsorted(s_, sj), len(s_) - 1))
        f = 0.0 if k == 0 else (sj - s_[k - 1]) / max(s_[k] - s_[k - 1], 1e-9)
        b = line[max(k - 1, 0)] + (line[k] - line[max(k - 1, 0)]) * f
        tfrac = sj / s_[-1]
        uz = u(b[2])
        rd = np.array([uz[0], uz[1], 0.0])
        amp = PZ["folds"] * (1 - tfrac) ** 1.3 * (0.55 * math.sin(7 * th + 1.0) + 0.3 * math.sin(11 * th + 2.3) + 0.15 * math.sin(17 * th + 0.4))
        G[j, i] = b + rd * amp
    TOP.append([drape_point(z, th, u, rz) for z in zs_top])
for j in range(N_LOW):                        # kain tidak menembus badan, rok, lengan
    for i in range(N_THETA):
        G[j, i] = push_all(G[j, i])
# haluskan ke arah melingkar (lebar ~±3 cm), kuat di bagian atas dan nol di hem: lipatan tajam di
# peralihan kain depan (digantung dari dagu) dan samping (digantung dari telinga) jadi landai
_K = 8
_ker = np.exp(-0.5 * (np.arange(-_K, _K + 1) / 3.5) ** 2)
_ker /= _ker.sum()
_wr = np.array([smoothstep(j / N_LOW * 1.6) for j in range(N_LOW + 1)])[:, None, None]
_wr[0] = 0
_wr[N_LOW] = 0
for _ in range(5):
    Sm = sum(_ker[k + _K] * np.roll(G, k, axis=1) for k in range(-_K, _K + 1))
    G = G * (1 - _wr) + Sm * _wr
    for j in range(1, N_LOW):
        for i in range(N_THETA):
            G[j, i] = push_all(G[j, i])
for _ in range(3):                            # haluskan sedikit, lalu jaga lagi
    L = G.copy()
    L[1:N_LOW] = 0.5 * G[1:N_LOW] + 0.125 * (G[0:N_LOW - 1] + G[2:N_LOW + 1]
                                              + np.roll(G[1:N_LOW], 1, 1) + np.roll(G[1:N_LOW], -1, 1))
    G = L
    for j in range(N_LOW):
        for i in range(N_THETA):
            G[j, i] = push_all(G[j, i])

rings = [list(G[j]) for j in range(N_LOW)] + [[TOP[i][k] for i in range(N_THETA)] for k in range(len(zs_top))]
tel_ob = make_object("mukena_telekung", build_grid(rings, dome=True, hole=HOLE, cen_y=centre_y), mat_kain)

zs_rok = zgrid([(0.004, 0.30, 0.02), (0.30, ROK_TOP, 0.025)])
N_ROK = 320
rok_ob = make_object("mukena_rok", build_tube(zs_rok, rok_point, n_theta=N_ROK), mat_kain)

uv_tel, size_tel, hem_tel = unwrap_metric(tel_ob, N_THETA, N_LOW // 2)
uv_rok, size_rok, _ = unwrap_metric(rok_ob, N_ROK, int(np.argmin(np.abs(zs_rok - 0.6))))
TEX_M = TEX_FIXED.copy()
if np.any(np.maximum(size_tel, size_rok) + 0.04 > TEX_M):
    print("PERINGATAN: pola kain lebih besar dari tekstur", np.maximum(size_tel, size_rok).round(3), "> ", TEX_M)
    TEX_M = np.maximum(TEX_M, np.maximum(size_tel, size_rok) + 0.04)
for ob, uv in ((tel_ob, uv_tel), (rok_ob, uv_rok)):
    ob.data.uv_layers["UVMap"].data.foreach_set("uv", ((uv + 0.02) / TEX_M).ravel())
    for a in ("ring", "col"):
        ob.data.attributes.remove(ob.data.attributes[a])
    solidify(ob, 0.003, mat_kain)
    for p in ob.data.polygons:
        p.use_smooth = True
with open(os.path.join(TEX_DIR, f"uv_info-{POSE}.json"), "w") as fh:
    json.dump({"pose": POSE, "label": PZ["label"], "tex_w_m": float(TEX_M[0]), "tex_h_m": float(TEX_M[1]),
               "telekung_m": [float(x) for x in size_tel], "rok_m": [float(x) for x in size_rok],
               "tel_hem": [[float((h[0] + 0.02) / TEX_M[0]), float((h[1] + 0.02) / TEX_M[1])] for h in hem_tel]}, fh)
print("UV kain", "tekstur", TEX_M.round(3), "m; telekung", size_tel.round(3), "rok", size_rok.round(3))

# --- titik pada jubah diukur dari hem: kolom (boleh pecahan) dan jarak d sepanjang kain dari hem
ARC = np.zeros((N_LOW + 1, N_THETA))
ARC[1:] = np.cumsum(np.linalg.norm(np.diff(G, axis=0), axis=2), axis=0)


def _along(i, d):
    if d <= 0:
        dv = G[0, i] - G[1, i]
        return G[0, i] + dv / np.linalg.norm(dv) * (-d)
    a = ARC[:, i]
    j = int(min(max(np.searchsorted(a, d), 1), N_LOW))
    f = (d - a[j - 1]) / max(a[j] - a[j - 1], 1e-9)
    return G[j - 1, i] + (G[j, i] - G[j - 1, i]) * min(f, 1.0)


def cloth_at(i_f, d):
    i0 = int(math.floor(i_f))
    f = i_f - i0
    return _along(i0 % N_THETA, d) * (1 - f) + _along((i0 + 1) % N_THETA, d) * f


def cloth_point(i_f, d, off):
    p = cloth_at(i_f, d)
    du = cloth_at(i_f + 0.5, d) - cloth_at(i_f - 0.5, d)
    dv = cloth_at(i_f, d + 0.01) - cloth_at(i_f, d - 0.01)
    n = np.cross(du, dv)
    n /= max(np.linalg.norm(n), 1e-9)
    if n[0] * p[0] + n[1] * (p[1] - body_cy(p[2])) < 0:
        n = -n
    return Vector(p + n * off)


# --- renda, garis hem, tali kerudung (tiga node, material mat_renda), bordir (file terpisah)
OFF = 0.0058  # di luar permukaan kain (tebal kain 3 mm)


def new_bm():
    b = bmesh.new()
    return b, b.loops.layers.uv.new("UVMap")


def grid_faces(bm, uvl, P, U, V, closed=True):
    """Sambung grid titik P[baris][kolom] dengan UV U[baris][kolom(+1)], V[baris] (skalar) atau V[baris][kolom]."""
    vv = [[bm.verts.new(p) for p in row] for row in P]
    n = len(P[0])
    for r in range(len(P) - 1):
        for i in range(n if closed else n - 1):
            i2 = (i + 1) % n
            f = bm.faces.new((vv[r][i], vv[r][i2], vv[r + 1][i2], vv[r + 1][i]))
            ui2 = i + 1 if closed else i2

            def vat(rr, cc):
                return V[rr][cc] if isinstance(V[rr], (list, tuple)) else V[rr]
            for loop, uv in zip(f.loops, ((U[r][i], vat(r, i)), (U[r][ui2], vat(r, i2)),
                                          (U[r + 1][ui2], vat(r + 1, i2)), (U[r + 1][i], vat(r + 1, i)))):
                loop[uvl].uv = uv


def hem_band(bm, uvl, d_rows, M, off, u_of, v_rows):
    """Pita sepanjang hem: d_rows = daftar fungsi d(th) (atas ke bawah), M kolom."""
    P = []
    for dfun in d_rows:
        P.append([cloth_point(m * N_THETA / M, dfun(THETA0 + 2 * math.pi * m / M), off) for m in range(M)])
    U = [u_of(row) for row in P]
    grid_faces(bm, uvl, P, U, v_rows)


def arc_u(row, tile):
    s = [0.0]
    for i in range(len(row)):
        s.append(s[-1] + (row[(i + 1) % len(row)] - row[i]).length)
    return [x / tile for x in s]


SCALLOP = 64
renda_bm, uvl = new_bm()
hem_band(renda_bm, uvl, [lambda th, d=d: d for d in (0.05, 0.0375, 0.025, 0.0125)]
         + [lambda th: 0.002 - 0.016 * abs(math.sin(SCALLOP * th / 2)) ** 1.6],
         768, OFF, lambda row: [m / 768 * 55 for m in range(769)], [r / 4 for r in range(5)])
renda_ob = finish_object("mukena_renda", renda_bm, mat_renda, solidify=0.0015)
garis_bm, uvl = new_bm()
for d0, d1 in ((0.085, 0.077), (0.110, 0.102)):
    hem_band(garis_bm, uvl, [lambda th, d=d0: d, lambda th, d=d1: d], 384, OFF - 0.0015,
             lambda row: [m / 384 * 48 for m in range(385)], [0, 1])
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


# renda/bordir lebar (satu ubin tekstur = 10 cm x 13,8 cm, tepi bergelombang di bawah):
# hem jubah, jalur tengah depan dari dagu ke hem, dahi, dan hem rok
def front_point(x, z, extra=0.0):
    """Titik pada permukaan depan kerudung dengan koordinat x dan z tertentu."""
    lo, hi = -math.pi + 0.03, -0.03
    for _ in range(28):
        mid = 0.5 * (lo + hi)
        if telekung_point(z, mid).x < x:
            lo = mid
        else:
            hi = mid
    return telekung_point(z, 0.5 * (lo + hi), extra=extra)


BORDIR_TILE = (0.10, 0.138)
bordir_bm, uvl = new_bm()
NB = 768
D_TOP, D_BOT = 0.10, -0.06
d_rows = [D_TOP + (D_BOT - D_TOP) * r / 6 for r in range(7)]
P = [[cloth_point(m * N_THETA / NB, d, OFF + 0.0005) for m in range(NB)] for d in d_rows]
u_hem = arc_u(P[4], BORDIR_TILE[0])                     # diukur di garis hem (d = 0)
grid_faces(bordir_bm, uvl, P, [u_hem] * len(P), [1 - r / 6 for r in range(7)])

# jalur renda tengah depan: dari atas renda hem sampai bawah dagu, lebar 10 cm, bergelombang di kedua tepi
i_front = N_THETA // 2
d_end = float(ARC[-1, i_front]) - 0.01
P, U, V = [], [], []
d = 0.08
while d <= d_end + 1e-6:
    spacing = float(np.linalg.norm(cloth_at(i_front + 1, d) - cloth_at(i_front, d)))
    row, urow, vrow = [], [], []
    for k in range(-3, 4):
        lat = k / 3 * 0.05
        row.append(cloth_point(i_front + lat / max(spacing, 1e-4), d, OFF + 0.0015))
        urow.append(d / BORDIR_TILE[0])
        vrow.append(0.55 * (1 - abs(k) / 3))
    P.append(row)
    U.append(urow)
    V.append(vrow)
    d = min(d + 0.02, d_end) if d < d_end else d + 1
grid_faces(bordir_bm, uvl, P, U, V, closed=False)

# renda dahi: setengah atas bukaan wajah, sedikit berkerut
hz, hh, hw = HOLE
SC = [1.0, 1.09, 1.18, 1.27, 1.36]
NF = 90
P = []
for k, sc in enumerate(SC):
    t = k / (len(SC) - 1)
    P.append([front_point(hw * sc * math.cos(ph), hz + hh * sc * math.sin(ph),
                          extra=0.0035 + math.sin(math.pi * t) * 0.002 * (0.5 + 0.5 * math.sin(40 * ph)))
              for ph in np.linspace(math.radians(8), math.radians(172), NF)])
u_in = arc_u(P[0], BORDIR_TILE[0] / 2)[:NF]
grid_faces(bordir_bm, uvl, P, [u_in] * len(SC), [0.45 * (1 - k / (len(SC) - 1)) for k in range(len(SC))], closed=False)

# renda hem rok
NR = 640
P = []
for z in (0.13, 0.10, 0.07, 0.04, 0.006):
    row = []
    for m in range(NR):
        q = rok_point(z, THETA0 + 2 * math.pi * m / NR)
        rd = Vector((q.x, q.y - rok_centre(z), 0)).normalized()
        row.append(q + rd * 0.0045)
    P.append(row)
grid_faces(bordir_bm, uvl, P, [arc_u(P[-1], BORDIR_TILE[0])] * 5, [0.8, 0.6, 0.4, 0.2, 0.0])
bmesh.ops.recalc_face_normals(bordir_bm, faces=bordir_bm.faces)
bordir_ob = finish_object("mukena_bordir", bordir_bm, mat_bordir)
bordir_bm.free()


# ---------- 8. Pratinjau (opsional) dan simpan .blend ----------
os.makedirs(WORK, exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK, f"mukena-{POSE}.blend"))

if PREVIEW:
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.light = "STUDIO"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x, sc.render.resolution_y = 700, 1000
    os.makedirs(PREVIEW, exist_ok=True)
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
