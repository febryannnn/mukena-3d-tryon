"""Mukena pada model wanita ber-rig (meniru dua foto rujukan: "batik" lengan terentang, "pita" memegang pouch).

Jalankan (dari akar proyek):
  python3 scripts/mukena_textures.py
  BLENDER_USER_RESOURCES="$PWD/generated-assets/makehuman/blender_user" \
    /Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/build_mukena_human.py -- batik pita

Bentuk telekung berasal dari garis siluet foto (scripts/cape.py), bukan simulasi, supaya bisa semirip mungkin.
Keluaran: public/models/wanita-<varian>.glb dan render periksa di generated-assets/mukena/review/.
base_mukena.glb tidak disentuh.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
import addon_utils

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
TEX = os.path.join(ROOT, "generated-assets/mukena/human")
REVIEW = os.path.join(ROOT, "generated-assets/mukena/review")
OUT = os.path.join(ROOT, "public/models")

import cape

NT, NS = 264, 76                      # jaring telekung: keliling x dari wajah ke hem

# arah lengan atas, lengan bawah (hanya untuk membentuk tangan; tangan lalu ditempatkan sendiri)
POSES = {
    "batik": {"L": ((0.60, 0.02, -0.80), (0.72, -0.14, -0.68)), "R": ((-0.60, 0.02, -0.80), (-0.72, -0.14, -0.68))},
    "pita": {"L": ((0.30, -0.02, -0.95), (0.12, -0.55, -0.82)), "R": ((-0.30, -0.02, -0.95), (-0.12, -0.55, -0.82))},
}
CURL = {"batik": {"L": 0.12, "R": 0.3}, "pita": {"L": 0.22, "R": 0.3}}
# (pergelangan x,y,z; arah jari; arah dari kelingking ke telunjuk) menurut foto. y = None: tempel di depan kain
HANDS = {
    "batik": {"L": ((0.398, -0.100, 1.068), (0.86, -0.10, -0.50), (0.45, -0.25, 0.86)),
              "R": ((-0.428, -0.080, 0.884), (-0.76, -0.12, -0.64), (-0.45, -0.45, 0.77))},
    "pita": {"L": ((0.106, None, 1.206), (-0.88, -0.32, 0.36), (0.36, -0.05, 0.93)),
             "R": ((-0.145, None, 0.953), (0.97, -0.12, 0.20), (-0.10, -0.80, 0.60))},
}


def mesh_obj(name, verts, faces, uvs, mat, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    if uvs:
        layer = me.uv_layers.new(name="UVMap")
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                layer.data[li].uv = uvs[vi]
    for p in me.polygons:
        p.use_smooth = smooth
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def bvh_of(o):
    dg = bpy.context.evaluated_depsgraph_get()
    bm = bmesh.new()
    bm.from_object(o, dg)
    bm.transform(o.matrix_world)
    t = BVHTree.FromBMesh(bm)
    bm.free()
    return t


def grid_mesh(name, rows, mat, uv=None, smooth=True):
    """Jaring dari daftar baris titik (semua baris sama panjang)."""
    n = len(rows[0])
    verts = [p for r in rows for p in r]
    uvs = [uv(i, j) for j in range(len(rows)) for i in range(n)] if uv else None
    faces = [(j * n + i, (j + 1) * n + i, (j + 1) * n + i + 1, j * n + i + 1)
             for j in range(len(rows) - 1) for i in range(n - 1)]
    return mesh_obj(name, verts, faces, uvs, mat, smooth)


def tube(name, pts, radius, mat, n=8, closed=False):
    """Tali/jahitan bulat menyusuri titik-titik."""
    pts = [Vector(p) for p in pts]
    rows = []
    count = len(pts) + (1 if closed else 0)
    for k in range(count):
        p = pts[k % len(pts)]
        a = pts[(k - 1) % len(pts)] if (closed or k) else p
        b = pts[(k + 1) % len(pts)] if (closed or k < len(pts) - 1) else p
        axis = (b - a).normalized()
        x = axis.orthogonal().normalized() if k == 0 else (x - axis * x.dot(axis)).normalized()
        y = axis.cross(x)
        rows.append([p + (x * math.cos(i / n * math.tau) + y * math.sin(i / n * math.tau)) * radius for i in range(n + 1)])
    return grid_mesh(name, rows, mat)


def sleeve(name, pts, radii, mat, n=20):
    rows = []
    for k, p in enumerate(pts):
        axis = (pts[min(k + 1, len(pts) - 1)] - pts[max(k - 1, 0)]).normalized()
        x = axis.orthogonal().normalized() if k == 0 else (x - axis * x.dot(axis)).normalized()
        y = axis.cross(x)
        rows.append([p + (x * math.cos(i / n * math.tau) + y * math.sin(i / n * math.tau)) * radii[k] for i in range(n + 1)])
    grid_mesh(name, rows, mat, lambda i, j: (i / n * 0.55, j * 0.09))


def skirt(variant, mat):
    # (tinggi, jari-jari ke kiri gambar, ke kanan gambar, depan-belakang)
    prof = {
        "batik": [(0.985, .125, .125, .105), (0.80, .165, .165, .140), (0.52, .152, .155, .145), (0.31, .190, .190, .165),
                  (0.15, .218, .198, .178), (0.060, .250, .204, .192), (0.022, .292, .214, .212), (0.004, .325, .226, .232)],
        "pita": [(0.985, .125, .125, .105), (0.80, .185, .185, .150), (0.45, .205, .220, .175), (0.15, .245, .265, .205),
                 (0.008, .275, .295, .230)],
    }[variant]

    def radii(z):
        for a, b in zip(prof, prof[1:]):
            if b[0] <= z <= a[0]:
                t = (a[0] - z) / (a[0] - b[0])
                return [a[k] + (b[k] - a[k]) * t for k in (1, 2, 3)]
        return list(prof[-1][1:])

    n, count = 144, 70
    top, bottom = prof[0][0], prof[-1][0]
    rows = []
    for j in range(count + 1):
        z = bottom + (top - bottom) * (1 - j / count) ** 1.25
        left, right, depth = radii(z)
        grow = max(0.0, (0.9 - z) / 0.9) ** 0.8
        row = []
        for i in range(n + 1):
            th = math.pi + i / n * math.tau          # sambungan di belakang
            sx = math.sin(th)
            w = 0.5 + 0.5 * math.tanh(sx * 4)
            a = left * (1 - w) + right * w
            f = 1 + grow * (0.055 * math.sin(th * 8 + 0.5) + 0.028 * math.sin(th * 15 + 2.2))
            f -= grow * 0.07 * math.exp(-((math.atan2(sx, math.cos(th)) - 0.55) / 0.09) ** 2)   # satu lipatan dalam di depan
            row.append(Vector((a * f * sx, -depth * f * math.cos(th) - 0.012, z)))
        rows.append(row)
    return grid_mesh("rok", rows, mat, lambda i, j: (i / n, (rows[j][0].z) / 0.985))


def telekung(variant, mat):
    g = cape.grid(variant, NT, NS)
    rows = [[Vector(g[i, j]) for i in range(NT + 1)] for j in range(NS + 1)]
    centre, radii = Vector((0, -0.045, 1.500)), Vector((0.086, 0.100, 0.122))
    for row in rows[2:]:                                  # jangan sampai kepala menembus tudung
        for v in row:
            d = v - centre
            q = math.sqrt(sum((d[k] / radii[k]) ** 2 for k in range(3)))
            if 1e-6 < q < 1.0:
                v.xyz = centre + d / q
    o = grid_mesh("telekung", rows, mat, lambda i, j: (i / NT, 1 - j / NS))
    return o, rows


def surface_y(bvhs, x, z, fallback=None):
    ys = []
    for t in bvhs:
        hit = t.ray_cast(Vector((x, -1.5, z)), Vector((0, 1, 0)))[0]
        if hit and hit.y < 0.05:
            ys.append(hit.y)
    return min(ys) if ys else fallback


def interp(points, z):
    """x pada tinggi z dari daftar (x, z) berurut menurun."""
    if z >= points[0][1]:
        return points[0][0]
    for (x0, z0), (x1, z1) in zip(points, points[1:]):
        if z1 <= z <= z0:
            return x0 + (x1 - x0) * (z0 - z) / (z0 - z1)
    return points[-1][0]


def flap(name, cloth_bvh, edge, direction, width, mat, stitch, shade):
    """Panel samping yang menumpang di depan telekung, tepinya bergerigi (lubang tangan di foto pita)."""
    top, bottom = edge[0][1], edge[-1][1]
    count, cols = 260, 14
    rows, run, prev = [], 0.0, None
    for j in range(count + 1):
        z = top + (bottom - top) * j / count
        x = interp(edge, z)
        if prev is not None:
            run += math.hypot(x - prev[0], z - prev[1])
        prev = (x, z)
        grow = min(1.0, j / count / 0.10)                      # menyatu di ujung atas
        reach = 0.004
        while reach < width and surface_y([cloth_bvh], x + direction * (reach + 0.045), z) is not None:
            reach += 0.004
        ys, last = [], surface_y([cloth_bvh], x, z, -0.18)
        for i in range(cols + 1):
            y = surface_y([cloth_bvh], x + direction * reach * i / cols, z)
            last = last if y is None else y
            ys.append(last)
        rows.append((x, z, grow, reach, run, ys))
    depth = [list(r[5]) for r in rows]
    for _ in range(60):                                        # haluskan kedalaman antarbaris
        depth = [[(depth[max(j - 1, 0)][i] + depth[j][i] * 2 + depth[min(j + 1, count)][i]) / 4 for i in range(cols + 1)] for j in range(count + 1)]
    built, line, shadow = [], [], []
    for j, (x, z, grow, reach, run, raw) in enumerate(rows):
        wave = 0.0095 * (1 - abs(math.sin(run / 0.030 * math.pi))) * grow
        row = []
        for i in range(cols + 1):
            u = i / cols
            px = x + direction * reach * u - (direction * wave if i == 0 else 0)
            lift = 0.011 + 0.026 * grow * (1 - u) ** 0.8
            row.append(Vector((px, min(depth[j][i], raw[i]) - lift, z)))
        built.append(row)
        line.append(row[0] + Vector((direction * (0.006 + wave), -0.0015, 0)))
        base = surface_y([cloth_bvh], x - direction * 0.016, z, row[0].y + 0.03)
        shadow.append([Vector((x - direction * 0.017 * grow, base - 0.004, z - 0.006)), Vector((x, depth[j][0] - 0.008, z - 0.006))])
    # UV menurut panjang kain, supaya motif tidak melar di sisi yang menghadap samping
    across = []
    for row in built:
        acc = [0.0]
        for a, b in zip(row, row[1:]):
            acc.append(acc[-1] + (b - a).length)
        across.append(acc)
    grid_mesh(name, built, mat, lambda i, j: ((direction * across[j][i] + rows[j][0]) / 0.341, built[j][i].z / 0.341))
    grid_mesh("bayang_" + name, shadow, shade)
    tube(name + "_jahit", line[::2], 0.0015, stitch, 6)


def strip(name, bvhs, path, half, lift, mat, point=0.035):
    """Pita datar yang ditempel di permukaan kain; ujung bawah meruncing."""
    pts, prev = [], None
    count = 60
    for j in range(count + 1):
        t = j / count
        k = min(int(t * (len(path) - 1)), len(path) - 2)
        f = t * (len(path) - 1) - k
        x = path[k][0] + (path[k + 1][0] - path[k][0]) * f
        z = path[k][1] + (path[k + 1][1] - path[k][1]) * f
        ys = [surface_y(bvhs, x + dx, z, -0.17) for dx in (-0.015, 0, 0.015)]
        y = min(ys)
        if prev is not None:
            y = min(y, prev + 0.003)
        prev = y
        pts.append(Vector((x, y - lift, z)))
    rows = [[p + Vector((-half, 0, 0)), p, p + Vector((half, 0, 0))] for p in pts]
    end = pts[-1]
    rows.append([end + Vector((-half * 0.5, 0, -point * 0.55)), end + Vector((0, 0, -point)), end + Vector((half * 0.5, 0, -point * 0.55))])
    grid_mesh(name, rows, mat)
    return pts[0]


def button(name, at, radius, mat):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, location=at)
    o = bpy.context.object
    o.name = name
    o.scale.y = 0.45
    o.data.materials.append(mat)
    return o


def face_edge(variant, mat):
    """Tepi lubang wajah: gulungan emas (batik) atau tepi bergerigi (pita)."""
    pts = [Vector(cape.face_point(d)) for d in range(0, 360, 3)]
    centre = Vector((0, 0, cape.FACE_Z))
    if variant == "batik":
        tube("lis_wajah", [p + Vector((0, -0.001, 0)) for p in pts], 0.0032, mat, 8, closed=True)
        return
    rows = [[], [], []]
    for k in range(361):
        p = Vector(cape.face_point(k))
        inward = Vector((centre.x - p.x, 0, centre.z - p.z)).normalized()
        wave = 0.0045 + 0.0042 * abs(math.sin(math.radians(k) * 12)) ** 0.6
        rows[0].append(p - inward * 0.006 + Vector((0, -0.0015, 0)))
        rows[1].append(p + inward * 0.001 + Vector((0, -0.003, 0)))
        rows[2].append(p + inward * wave + Vector((0, -0.001, 0)))
    grid_mesh("gerigi_wajah", rows, mat, lambda i, j: (i / 360 * 1.2, j * 0.004))


def pouch(center, mat, plain, label, metal):
    w, h, d = 0.232, 0.14, 0.07
    tilt = Matrix.Translation(center) @ Matrix.Rotation(math.radians(-9), 4, "Y")
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=14, use_grid_fill=True)
    uv = bm.loops.layers.uv.new("UVMap")
    for v in bm.verts:
        x, y, z = v.co * 2                                   # -1..1
        # sudut membulat dan muka sedikit menggembung
        q = (abs(x) ** 7 + abs(z) ** 7) ** (1 / 7)
        if q > 1:
            x, z = x / q, z / q
        puff = (1 - abs(x) ** 3) * (1 - abs(z) ** 3)
        y *= 0.55 + 0.45 * max(0.0, puff) ** 0.5
        v.co = (x * w / 2, y * d / 2, z * h / 2)
    for f in bm.faces:
        for loop in f.loops:
            c = loop.vert.co
            loop[uv].uv = (c.x / w + 0.5, c.z / h + 0.5)
        f.smooth = True
    me = bpy.data.meshes.new("pouch")
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    o = bpy.data.objects.new("pouch", me)
    bpy.context.collection.objects.link(o)
    me.transform(tilt)
    P = lambda x, y, z: tilt @ Vector((x, y, z))
    tube("pouch_resleting", [P(-w * 0.40 + w * 0.8 * k / 12, -0.012, h / 2 + 0.001) for k in range(13)], 0.0028, plain)
    tube("pouch_tarik", [P(w * 0.40, -0.012, h / 2), P(w * 0.47, -0.016, h / 2 - 0.012)], 0.003, metal)
    rows = [[P(-0.027 + 0.054 * i / 8, -d / 2 - 0.0025, z) for i in range(9)] for z in (0.004, -0.012)]
    grid_mesh("pouch_label", rows, label)
    # tali tangan menggantung di sisi kanan
    loop = [P(w * 0.46, -0.02, h * 0.30), P(w * 0.55, -0.025, h * 0.05), P(w * 0.66, -0.025, -h * 0.45),
            P(w * 0.72, -0.02, -h * 0.92), P(w * 0.60, -0.02, -h * 0.86), P(w * 0.50, -0.02, -h * 0.35), P(w * 0.45, -0.02, h * 0.1)]
    for dx in (-0.006, 0.0, 0.006):
        tube("pouch_tali", [p + Vector((dx, 0, dx * 0.4)) for p in loop], 0.0042, plain, 6)


def keep_head_and_hands(body, segments):
    """Sisakan kepala, leher, dan kedua tangan; sisanya tertutup mukena."""
    bm = bmesh.new()
    bm.from_mesh(body.data)

    def hand_side(p):
        for side, (w, tip) in segments.items():
            axis = (tip - w).normalized()
            t = (p - w).dot(axis)
            if -0.035 <= t <= 0.22 and (p - w - axis * t).length < 0.075:
                return side
        return None

    drop = [v for v in bm.verts if not (v.co.z > 1.34 and abs(v.co.x) < 0.12) and hand_side(v.co) is None]
    bmesh.ops.delete(bm, geom=drop, context="VERTS")
    bm.to_mesh(body.data)
    bm.free()


def split_hands(body, segments):
    out = {}
    for side, (w, tip) in segments.items():
        o = body.copy()
        o.data = body.data.copy()
        o.name = "tangan_" + side
        bpy.context.collection.objects.link(o)
        bm = bmesh.new()
        bm.from_mesh(o.data)
        sx = 1 if side == "L" else -1
        drop = [v for v in bm.verts if v.co.z > 1.33 or v.co.x * sx < 0]
        bmesh.ops.delete(bm, geom=drop, context="VERTS")
        bm.to_mesh(o.data)
        bm.free()
        out[side] = o
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z <= 1.33], context="VERTS")
    bm.to_mesh(body.data)
    bm.free()
    return out


def render(variant):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = scene.render.resolution_y = 900
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.72, 0.71, 0.70, 1)
    bg.inputs["Strength"].default_value = 0.85
    for name, energy, rot in (("key", 2.0, (50, 0, -35)), ("fill", 0.6, (65, 0, 50)), ("rim", 1.2, (50, 0, 160))):
        l = bpy.data.lights.new(name, "SUN")
        l.energy = energy
        l.angle = 0.4
        o = bpy.data.objects.new(name, l)
        o.rotation_euler = [math.radians(a) for a in rot]
        scene.collection.objects.link(o)
    cam = bpy.data.cameras.new("c")
    cam.lens = 85
    co = bpy.data.objects.new("c", cam)
    scene.collection.objects.link(co)
    scene.camera = co
    views = {"depan": (0, 4.3, 0.84), "serong": (35, 4.3, 0.84), "belakang": (180, 4.3, 0.84), "dekat": (14, 2.1, 1.28)}
    for view, (az, dist, z) in views.items():
        a = math.radians(az)
        co.location = (math.sin(a) * dist, -math.cos(a) * dist, z + 0.1)
        co.rotation_euler = (Vector((0, 0, z)) - co.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(REVIEW, f"wanita_{variant}_{view}.png")
        bpy.ops.render.render(write_still=True)
    # bingkai persis seperti foto rujukan, untuk dibandingkan berdampingan
    cx, cz, span = {"batik": (-0.039, 0.801, 1.749), "pita": (-0.076, 1.060, 1.185)}[variant]
    cam.type, cam.ortho_scale = "ORTHO", span
    co.location = (cx, -4.0, cz)
    co.rotation_euler = (math.radians(90), 0, 0)
    scene.render.filepath = os.path.join(REVIEW, f"wanita_{variant}_foto.png")
    bpy.ops.render.render(write_still=True)


def hand_frame(forward, across):
    f = Vector(forward).normalized()
    a = Vector(across)
    a = (a - f * a.dot(f)).normalized()
    return Matrix((f, a, f.cross(a))).transposed()


def build(variant):
    bpy.ops.wm.read_homefile(use_empty=True)
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
    import human

    body, rig, parts = human.create(happy=variant == "pita")
    for side, (up, low) in POSES[variant].items():
        human.pose_arm(rig, side, up, low)
        human.curl(rig, side, CURL[variant][side])
    if variant == "pita":                               # kepala sedikit menoleh ke kanan gambar
        pb = rig.pose.bones["head"]
        bpy.context.view_layer.update()
        head = pb.head.copy()
        m = Matrix.Translation(head) @ Matrix.Rotation(math.radians(9), 4, "Z") @ Matrix.Translation(-head)
        pb.matrix = m @ pb.matrix
    bpy.context.view_layer.update()
    segments = {s: (human.head_of(rig, f"wrist.{s}"), human.head_of(rig, f"finger3-1.{s}")) for s in "LR"}
    across = {s: human.head_of(rig, f"finger2-1.{s}") - human.head_of(rig, f"finger5-1.{s}") for s in "LR"}
    human.freeze([body, *parts.values()])
    bpy.data.objects.remove(rig)
    keep_head_and_hands(body, segments)
    hands = split_hands(body, segments)

    name = lambda n: os.path.join(TEX, n)
    mat_t = human.principled("mat_kain", name(f"{variant}_telekung.png"), rough=0.74, alpha=variant == "pita")
    mat_s = human.principled("mat_rok", name(f"{variant}_rok.png"), rough=0.76)
    skirt(variant, mat_s)
    cloth, _ = telekung(variant, mat_t)
    cloth_bvh = bvh_of(cloth)
    layers = [cloth_bvh]

    cuff = human.principled("mat_manset", name("pita_kain.png"), rough=0.76) if variant == "pita" else human.principled("mat_manset", color=(0.11, 0.025, 0.009), rough=0.72)
    if variant == "batik":
        gold = human.principled("mat_emas", color=(0.38, 0.17, 0.025), rough=0.55)
        brown = human.principled("mat_cokelat", color=(0.23, 0.075, 0.030), rough=0.65)
        cream = human.principled("mat_krem", color=(0.72, 0.63, 0.46), rough=0.5)
        face_edge(variant, gold)
        # dua juntai tali dengan jahitan krem dan ujung meruncing, plus kancingnya
        for k, path in enumerate(([(-0.084, 1.272), (-0.062, 1.10), (-0.046, 0.905)],
                                  [(-0.078, 1.268), (-0.045, 1.08), (-0.028, 0.810)])):
            strip(f"tali_tepi{k}", [cloth_bvh], path, 0.0145, 0.006 + k * 0.004, cream, 0.040)
            strip(f"tali{k}", [cloth_bvh], path, 0.0118, 0.0075 + k * 0.004, brown, 0.034)
        y = surface_y([cloth_bvh], -0.085, 1.278, -0.17)
        button("kancing", Vector((-0.085, y - 0.016, 1.280)), 0.0125, cream)
        button("bros", Vector((-0.071, cape.face_point(285)[1] - 0.008, 1.462)), 0.007, gold)
    else:
        fabric = human.principled("mat_pouch_kain", name("pita_kain.png"), rough=0.76)
        plain = human.principled("mat_abu", color=(0.185, 0.215, 0.325), rough=0.72)
        light = human.principled("mat_abu_terang", color=(0.30, 0.335, 0.46), rough=0.7)
        metal = human.principled("mat_logam", color=(0.55, 0.55, 0.56), rough=0.3)
        label = human.principled("mat_label", color=(0.76, 0.70, 0.52), rough=0.5)
        shade = human.principled("mat_bayang", color=(0.115, 0.135, 0.215), rough=0.85)
        face_edge(variant, plain)
        flap("panel_kiri_model", cloth_bvh,
             [(0.045, 1.255), (0.094, 1.186), (0.083, 1.097), (0.087, 0.986), (0.116, 0.875), (0.153, 0.779), (0.19, 0.690), (0.215, 0.601), (0.232, 0.41)],
             1, 0.085, fabric, light, shade)
        flap("panel_kanan_model", cloth_bvh,
             [(-0.135, 1.04), (-0.124, 0.942), (-0.113, 0.838), (-0.121, 0.727), (-0.136, 0.616), (-0.139, 0.505), (-0.132, 0.41)],
             -1, 0.08, fabric, light, shade)
        layers += [bvh_of(o) for o in bpy.context.scene.objects if o.name.startswith("panel_") and not o.name.endswith("jahit")]
        # resleting di bawah dagu
        zy = [(z, surface_y([cloth_bvh], 0.0, z, -0.16) - 0.003) for z in (1.378, 1.362, 1.346, 1.332)]
        tube("resleting", [(0.0, y, z) for z, y in zy], 0.0022, metal)
        tube("resleting_tarik", [(0.0, zy[0][1] - 0.002, 1.378), (0.002, zy[0][1] - 0.006, 1.352)], 0.0034, metal)
        # tali serut di belakang kepala
        at = cloth_bvh.find_nearest(Vector((-0.24, -0.02, 1.41)))[0]
        tube("tali_serut", [at + Vector(o) for o in ((0.004, 0, 0.012), (-0.022, -0.004, 0.004), (-0.030, -0.006, -0.010), (-0.014, -0.004, -0.014), (0.002, 0, -0.002))],
             0.0026, human.principled("mat_serut", color=(0.04, 0.045, 0.06), rough=0.6))

    for side, (pos, fingers, side_axis) in HANDS[variant].items():
        pos = list(pos)
        if pos[1] is None:
            ys = [surface_y(layers, pos[0] + dx, pos[2] + dz) for dx in (-0.07, -0.035, 0.0, 0.035) for dz in (-0.025, 0.0, 0.03)]
            pos[1] = min(v for v in ys if v is not None) + (0.006 if side == "L" else -0.030)
        pos = Vector(pos)
        w, tip = segments[side]
        rot = hand_frame(fingers, side_axis) @ hand_frame(tip - w, across[side]).inverted()
        hands[side].data.transform(Matrix.Translation(pos) @ rot.to_4x4() @ Matrix.Translation(-w))
        HANDS_AT[side] = pos
        # tutup pangkal tangan, langsung masuk ke balik kain
        f = Vector(fingers).normalized()
        path = [pos + f * 0.010, pos - f * 0.016 + Vector((0, 0.008, 0)), pos - f * 0.026 + Vector((0, 0.026, 0))]
        sleeve(f"lengan_{side}", path, (0.0278, 0.029, 0.006) if variant == "pita" else (0.026, 0.022, 0.003), cuff)

    if variant == "pita":
        quilt = human.principled("mat_pouch", name("pita_pouch.png"), rough=0.74)
        pouch(Vector((-0.094, HANDS_AT["R"].y - 0.004, 1.047)), quilt, plain, label, metal)
        ring = human.principled("mat_cincin", color=(0.8, 0.78, 0.72), rough=0.18)
        at = HANDS_AT["L"] + Vector(HANDS[variant]["L"][1]).normalized() * 0.105 + Vector((0, 0, -0.006))
        bpy.ops.mesh.primitive_torus_add(major_radius=0.0092, minor_radius=0.0016, location=at,
                                         rotation=Vector(HANDS[variant]["L"][1]).to_track_quat("Z", "Y").to_euler())
        bpy.context.object.data.materials.append(ring)

    os.makedirs(REVIEW, exist_ok=True)
    out = os.path.join(OUT, f"wanita-{variant}.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="WEBP", export_image_quality=86,
                              export_yup=True, export_apply=True, export_animations=False, export_morph=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH")
    print(f"## {variant}: {tris} tris, {os.path.getsize(out) / 1e6:.2f} MB")
    render(variant)


HANDS_AT = {}
for v in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["batik", "pita"]):
    build(v)
