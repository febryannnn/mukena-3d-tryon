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
TEX_DIR = os.path.join(ROOT, "public/textures")
WORK = os.path.join(ROOT, "generated-assets/mukena")
PREVIEW = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv and len(sys.argv) > sys.argv.index("--") + 1 else None

BODY = {"1", "2", "4", "12", "13", "14", "15"}  # kepala, badan, kaki, mata
ARMS = {"3"}
ARM_ANGLE = math.radians(5)  # tangan turun di sisi badan, sedikit menjauh dari pinggul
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
Z_CHIN = 0.824 * HEIGHT           # dagu
Z_HEM_T = 0.53                    # hem telekung (sekitar lutut)
Z_WAIST = 1.02                    # pinggang rok
HOOD_TOP = Z_HEAD_TOP + 0.022     # puncak kerudung
HOOD_DOME0 = HOOD_TOP - 0.115
HOLE = (Z_CHIN + 0.125, 0.108, 0.070)  # pusat z, setengah tinggi, setengah lebar bukaan wajah
N_THETA = 384
PLEATS = 48                       # jumlah lipit di hem
BACK_SHIFT = 0.055                # jubah jatuh sedikit ke belakang di bawah


def centre_y(z, shift=BACK_SHIFT, top=1.3, span=0.7):
    return body_cy(z) + shift * float(np.clip((top - z) / span, 0, 1))


# rok (dibuat dulu karena telekung harus melebihinya)
ROK_PTS = [(0.0, 0.42, 0.38), (0.3, 0.355, 0.31), (0.6, 0.29, 0.25), (0.9, 0.24, 0.20), (Z_WAIST, 0.225, 0.185)]
rok_A = np.array([interp_pts(z, ROK_PTS)[0] for z in ZS])
rok_B = np.array([interp_pts(z, ROK_PTS)[1] for z in ZS])
rok_A = np.maximum(smooth(rok_A, 5), AX + 0.022)
rok_B = np.maximum(smooth(rok_B, 5), BY + 0.022)
rok_Af = lambda z: float(np.interp(z, ZS, rok_A))
rok_Bf = lambda z: float(np.interp(z, ZS, rok_B))

# telekung: tenda dari kepala ke hem, lebih lebar dari bahu + tangan + rok
TEL_PTS = [
    (Z_HEM_T, 0.56, 0.40), (0.80, 0.455, 0.32), (1.05, 0.35, 0.24), (1.30, 0.26, 0.195),
    (1.42, 0.215, 0.175), (1.50, 0.17, 0.155), (1.58, 0.137, 0.145), (1.66, 0.124, 0.14), (HOOD_TOP, 0.12, 0.138),
]
tel_A = np.array([interp_pts(z, TEL_PTS)[0] for z in ZS])
tel_B = np.array([interp_pts(z, TEL_PTS)[1] for z in ZS])
req_A = np.maximum(AX + 0.02, ARM_X + 0.022)
req_A = np.where(ZS > 1.48, AX + 0.02, req_A)
req_A = np.maximum(req_A, np.where((ZS < Z_WAIST + 0.02), rok_A + 0.035, 0))
cy_arr = np.array([centre_y(z) for z in ZS])
req_B = np.maximum(BY + 0.02, np.maximum(cy_arr - ARM_Y0, ARM_Y1 - cy_arr) + 0.035)
req_B = np.where(ZS > 1.48, BY + 0.02, req_B)
req_B = np.maximum(req_B, np.where((ZS < Z_WAIST + 0.02), rok_B + 0.035, 0))
tel_A = np.maximum(smooth(np.maximum(tel_A, req_A), 11), req_A)
tel_B = np.maximum(smooth(np.maximum(tel_B, req_B), 11), req_B)
tel_Af = lambda z: float(np.interp(z, ZS, tel_A))
tel_Bf = lambda z: float(np.interp(z, ZS, tel_B))


# ---------- 6. Permukaan ----------
Z_TIE = Z_CHIN + 0.12


def back_w(th):
    """0 di depan (-Y), 1 di belakang (+Y)."""
    return float(np.clip((math.sin(th) + 0.1) / 0.9, 0, 1))


def tie_z(th):
    return Z_TIE - 0.075 * back_w(th)  # tali turun ke tengkuk di belakang


def telekung_point(z, th, extra=0.0, rest=False):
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
    if not rest:
        f += 0.026 * ramp * (0.35 * math.sin(PLEATS * th) + 0.65 * math.sin(PLEATS * th + 0.5 * math.sin(7 * th)) )
    if rest:  # bentuk awal simulasi: lebih lebar di bawah, lipatan awal lemah
        f *= 1 + 0.12 * float(np.clip((1.3 - z) / 0.8, 0, 1))
    # tali kerudung: kain mengerut di belakang kepala + kerutan di atasnya
    w = back_w(th)
    dz_ = z - tie_z(th)
    f *= 1 - 0.07 * w * math.exp(-(dz_ / 0.022) ** 2)
    if 0 < dz_ < 0.14:
        f += 0.012 * w * math.sin(30 * th) * math.sin(math.pi * dz_ / 0.14)
    # hem bergelombang
    wave = (0.022 * math.sin(2 * th + 0.4) + 0.012 * math.sin(5 * th + 1.3) - 0.03 * back_w(th)) * float(np.clip((0.95 - z) / 0.4, 0, 1))
    cy = centre_y(z)
    x = tel_Af(z) * scale * f * math.cos(th)
    y = cy + tel_Bf(z) * scale * f * math.sin(th)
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


def build_tube(zs, pointfn, n_theta=N_THETA, uvscale=(4, 3), dome=False, hole=None, cen_y=None, tag=False):
    bmx = bmesh.new()
    uv = bmx.loops.layers.uv.new("UVMap")
    li = bmx.verts.layers.int.new("ri") if tag else None
    lj = bmx.verts.layers.int.new("rj") if tag else None
    rings = []
    for j, z in enumerate(zs):
        ring = []
        for i in range(n_theta):
            v = bmx.verts.new(pointfn(z, 2 * math.pi * i / n_theta))
            if tag:
                v[li], v[lj] = i, j
            ring.append(v)
        rings.append(ring)
    zspan = zs[-1] - zs[0]
    for j in range(len(zs) - 1):
        for i in range(n_theta):
            i2 = (i + 1) % n_theta
            try:
                f = bmx.faces.new((rings[j][i], rings[j][i2], rings[j + 1][i2], rings[j + 1][i]))
            except ValueError:
                continue
            u0, u1 = i / n_theta * uvscale[0], (i + 1) / n_theta * uvscale[0]
            v0, v1 = (zs[j] - zs[0]) / zspan * uvscale[1], (zs[j + 1] - zs[0]) / zspan * uvscale[1]
            for loop, (u, v) in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uv].uv = (u, v)
    if dome:
        bmesh.ops.remove_doubles(bmx, verts=bmx.verts, dist=0.0003)
    if hole:  # bukaan wajah di depan (-Y)
        hz, hh, hw = hole
        kill = []
        for f in bmx.faces:
            c = f.calc_center_median()
            if c.y < cen_y(c.z) and (c.x / hw) ** 2 + ((c.z - hz) / hh) ** 2 < 1:
                kill.append(f)
        bmesh.ops.delete(bmx, geom=kill, context="FACES")
        for v in bmx.verts:  # haluskan tepi bukaan: proyeksikan ke elips
            if any(e.is_boundary for e in v.link_edges):
                r = math.hypot(v.co.x / hw, (v.co.z - hz) / hh)
                if 0.4 < r < 1.8 and v.co.y < cen_y(v.co.z):
                    v.co.x /= r
                    v.co.z = hz + (v.co.z - hz) / r
        loop = hole_loop(bmx, hole, cen_y)
        for _ in range(3):
            new = {}
            for v in loop:
                nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary and e.other_vert(v) in loop]
                if len(nb) == 2:
                    new[v] = (nb[0].co + nb[1].co + 2 * v.co) / 4
            for v, c in new.items():
                v.co = c
    bmesh.ops.recalc_face_normals(bmx, faces=bmx.faces)
    return bmx


def hole_loop(bmx, hole, cen_y):
    hz, hh, hw = hole
    return [v for v in bmx.verts if any(e.is_boundary for e in v.link_edges) and v.co.y < cen_y(v.co.z)
            and 0.4 < math.hypot(v.co.x / hw, (v.co.z - hz) / hh) < 1.8]


def add_binding(bmx, hole, cen_y):
    """Bingkai gulung tipis di tepi bukaan wajah."""
    hz, hh, hw = hole
    loop = hole_loop(bmx, hole, cen_y)
    loop.sort(key=lambda v: math.atan2((v.co.z - hz) / hh, v.co.x / hw))
    cuv = bmx.loops.layers.uv.active
    rings_b = []
    for v in loop:
        c = v.co.copy()
        out = Vector((0, -1, 0)) * 0.0045
        rings_b.append([bmx.verts.new(c + out + Vector((0.0026 * math.cos(2 * math.pi * sd / 6),
                                                        -0.0026 * abs(math.sin(2 * math.pi * sd / 6)),
                                                        0.0026 * math.sin(2 * math.pi * sd / 6)))) for sd in range(6)])
    for k in range(len(rings_b)):
        a_, b_ = rings_b[k], rings_b[(k + 1) % len(rings_b)]
        if (a_[0].co - b_[0].co).length > 0.03:
            continue
        for sd in range(6):
            try:
                f_ = bmx.faces.new((a_[sd], a_[(sd + 1) % 6], b_[(sd + 1) % 6], b_[sd]))
            except ValueError:
                continue
            for lp in f_.loops:
                lp[cuv].uv = (0.5, 0.5)


def zgrid(spec):
    out = []
    for a, b, d in spec:
        out.extend(np.arange(a, b, d).tolist())
    out.append(spec[-1][1])
    return np.array(out)


# --- rok (dibuat dulu: jadi penabrak untuk simulasi kain telekung)
zs_rok = zgrid([(0.004, 0.30, 0.02), (0.30, Z_WAIST, 0.025)])
rok = build_tube(zs_rok, rok_point, n_theta=320, uvscale=(3, 3))
rok_ob = finish_object("mukena_rok", rok, mat_kain, solidify=0.003)
rok.free()

# --- telekung: bentuk awal tenda, lalu kain dijatuhkan (simulasi) di atas mannequin dan rok
N_SIM = 288
zs_tel = zgrid([(Z_HEM_T, Z_HEM_T + 0.14, 0.006), (Z_HEM_T + 0.14, 1.36, 0.02), (1.36, HOOD_TOP, 0.008)])
tel = build_tube(zs_tel, lambda z, th: telekung_point(z, th, rest=True), n_theta=N_SIM, uvscale=(4, 3), dome=True,
                 hole=HOLE, cen_y=centre_y, tag=True)
sim_me = bpy.data.meshes.new("tel_sim")
tel.to_mesh(sim_me)
tel.free()
sim_me.materials.append(mat_kain)
sim_ob = bpy.data.objects.new("tel_sim", sim_me)
bpy.context.scene.collection.objects.link(sim_ob)
PIN_Z = 1.44
vg = sim_ob.vertex_groups.new(name="pin")
bm_chk = bmesh.new()
bm_chk.from_mesh(sim_me)
pin_idx = [v.index for v in bm_chk.verts if v.co.z > PIN_Z or any(e.is_boundary for e in v.link_edges) and v.co.z > 1.30]
bm_chk.free()
vg.add(pin_idx, 1.0, "REPLACE")


def setp(obj, **kw):
    for k, v in kw.items():
        try:
            setattr(obj, k, v)
        except Exception as e:  # nama properti bisa beda antar versi
            print("SETP gagal", k, e)


for ob in (mannequin, rok_ob):
    ob.modifiers.new("Collision", "COLLISION")
    setp(ob.collision, thickness_outer=0.004, thickness_inner=0.004, cloth_friction=6.0, damping=0.5)
cl = sim_ob.modifiers.new("Cloth", "CLOTH")
setp(cl.settings, quality=6, mass=0.25, air_damping=1.5, tension_stiffness=25, compression_stiffness=25,
     shear_stiffness=15, bending_stiffness=1.2, tension_damping=5, compression_damping=5, shear_damping=5,
     bending_damping=0.8, vertex_group_mass="pin", pin_stiffness=1.0)
setp(cl.collision_settings, use_collision=True, distance_min=0.006, collision_quality=4, use_self_collision=True,
     self_distance_min=0.005, self_friction=5.0, impulse_clamp=0.0)
SIM_FRAMES = 80
CACHE = os.path.join(WORK, "tel_sim_cache.npy")
os.makedirs(WORK, exist_ok=True)
if os.path.exists(CACHE) and not os.environ.get("RESIM"):
    pos = np.load(CACHE)
    assert len(pos) == len(sim_me.vertices), "cache tidak cocok: hapus tel_sim_cache.npy atau set RESIM=1"
    sim_me.vertices.foreach_set("co", pos.ravel())
    sim_me.update()
    sim_done = sim_me
    bpy.data.objects.remove(sim_ob)
    print("SIM dari cache")
else:
    sc_ = bpy.context.scene
    sc_.frame_start, sc_.frame_end = 1, SIM_FRAMES
    cl.point_cache.frame_start, cl.point_cache.frame_end = 1, SIM_FRAMES
    for fr in range(1, SIM_FRAMES + 1):
        sc_.frame_set(fr)
    print("SIM selesai", SIM_FRAMES, "frame")
    ev = sim_ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
    sim_done = bpy.data.meshes.new_from_object(ev)
    np.save(CACHE, np.array([v.co[:] for v in sim_done.vertices], dtype=np.float64))
    bpy.data.objects.remove(sim_ob)

bmt = bmesh.new()
bmt.from_mesh(sim_done)
bmt.verts.ensure_lookup_table()
bmt.normal_update()
lri, lrj = bmt.verts.layers.int["ri"], bmt.verts.layers.int["rj"]
grid = {(v[lri], v[lrj]): v for v in bmt.verts}  # (kolom, baris awal) -> titik hasil simulasi
col = lambda i: i % N_SIM

# lipit di ujung bawah (digeser sepanjang normal setelah simulasi)
PLEATS = 36
for v in bmt.verts:
    z0 = float(zs_tel[v[lrj]])
    ramp = float(np.clip((Z_HEM_T + 0.12 - z0) / 0.12, 0, 1)) ** 1.5
    if ramp > 0:
        th = 2 * math.pi * v[lri] / N_SIM
        v.co += v.normal * (0.016 * ramp * (0.35 * math.sin(PLEATS * th) + 0.65 * math.sin(PLEATS * th + 0.5 * math.sin(7 * th))))
bmt.normal_update()
add_binding(bmt, HOLE, centre_y)
bmesh.ops.recalc_face_normals(bmt, faces=bmt.faces)
tel_ob = finish_object("mukena_telekung", bmt, mat_kain, solidify=0.003)
for l_ in ("ri", "rj"):
    if l_ in tel_ob.data.attributes:
        tel_ob.data.attributes.remove(tel_ob.data.attributes[l_])

# --- renda: pita bergigi di hem + dua garis + tali kerudung, mengikuti kain hasil simulasi
OFF = 0.0058  # di luar permukaan kain (tebal kain 3 mm)
lace = bmesh.new()
uvl = lace.loops.layers.uv.new("UVMap")
row_of = lambda zt: int(np.argmin(np.abs(zs_tel - zt)))


def sample(i_f, j, off, below=0.0):
    """Titik pada kolom (pecahan) i_f, baris awal j: ke arah normal sebesar off; below = geser ke bawah sepanjang kain."""
    i0 = int(math.floor(i_f)); t = i_f - i0
    vs = [grid.get((col(i0), j)), grid.get((col(i0 + 1), j))]
    p = [(v.co + v.normal * off) for v in vs]
    q = p[0].lerp(p[1], t)
    if below:
        vn = [grid.get((col(i0), j + 1)), grid.get((col(i0 + 1), j + 1))]
        d = (vs[0].co.lerp(vs[1].co, t) - vn[0].co.lerp(vn[1].co, t)).normalized()
        q = q + d * below
    return q


def add_band(rows_j, below_fn, width_u, offset=OFF, M=2 * N_SIM):
    """Pita: baris-baris cincin hasil simulasi (rows_j dari atas ke bawah) + satu baris perpanjangan di bawah hem."""
    rr = []
    specs = [(j, 0.0) for j in rows_j] + ([(rows_j[-1], 1.0)] if below_fn else [])
    for j, ext in specs:
        ring = []
        for m in range(M):
            i_f = m * N_SIM / M
            th = 2 * math.pi * i_f / N_SIM
            ring.append(lace.verts.new(sample(i_f, j, offset, below=(below_fn(th) if ext else 0.0))))
        rr.append(ring)
    nr = len(rr) - 1
    for r in range(nr):
        for m in range(M):
            m2 = (m + 1) % M
            try:
                f = lace.faces.new((rr[r][m], rr[r][m2], rr[r + 1][m2], rr[r + 1][m]))
            except ValueError:
                continue
            u0, u1 = m / M * width_u, (m + 1) / M * width_u
            v0, v1 = r / nr, (r + 1) / nr
            for loop, (u, v) in zip(f.loops, ((u0, v0), (u1, v0), (u1, v1), (u0, v1))):
                loop[uvl].uv = (u, v)


SCALLOP = 48
j_lace = row_of(Z_HEM_T + 0.05)
rows = sorted({0, j_lace // 3, 2 * j_lace // 3, j_lace}, reverse=True)
add_band(rows, lambda th: 0.002 + 0.016 * abs(math.sin(SCALLOP * th / 2)) ** 1.6, 55)
for zt in (Z_HEM_T + 0.085, Z_HEM_T + 0.110):
    j = row_of(zt)
    add_band([j + 1, j], None, 48, offset=OFF - 0.0015)

# tali kerudung: melewati kain hasil simulasi di belakang kepala, ujungnya menyusup ke tepi bukaan
th0 = -math.pi / 2 + 0.50
th1 = 3 * math.pi / 2 - 0.50
n_path, n_side, r_cord = 120, 8, 0.0055
rings_c = []
for k in range(n_path + 1):
    th = th0 + (th1 - th0) * k / n_path
    ends = min(k, n_path - k) / (0.12 * n_path)
    i_f = (th / (2 * math.pi)) * N_SIM % N_SIM
    i0 = int(math.floor(i_f))
    colv = [grid[(col(i0), j)] for j in range(len(zs_tel)) if (col(i0), j) in grid]
    best = min(colv, key=lambda v: abs(v.co.z - tie_z(th)))
    nrm = best.normal.normalized()
    c = best.co + nrm * (-0.003 + 0.0088 * min(1.0, ends))
    side = nrm.cross(Vector((0, 0, 1))).normalized()
    up = side.cross(nrm).normalized()
    rings_c.append([lace.verts.new(c + nrm * (r_cord * math.cos(2 * math.pi * s / n_side)) + up * (r_cord * math.sin(2 * math.pi * s / n_side))) for s in range(n_side)])
for k in range(n_path):
    for s in range(n_side):
        s2 = (s + 1) % n_side
        try:
            f = lace.faces.new((rings_c[k][s], rings_c[k][s2], rings_c[k + 1][s2], rings_c[k + 1][s]))
        except ValueError:
            continue
        for loop in f.loops:
            loop[uvl].uv = (0.5, 0.5)
bmesh.ops.recalc_face_normals(lace, faces=lace.faces)
renda_ob = finish_object("mukena_renda", lace, mat_renda, solidify=0.0015)
lace.free()
bmt.free()


# ---------- 7. Pratinjau (opsional) dan simpan .blend ----------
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

# ---------- 8. Ekspor ----------
os.makedirs(os.path.dirname(OUT), exist_ok=True)
for o in bpy.data.objects:
    o.select_set(o.type == "MESH")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_apply=False, export_yup=True)
tri = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"}
print("TRIANGLES", tri)
print("DONE", OUT, os.path.getsize(OUT) / 1e6, "MB")
