"""Tiga mukena dengan pose dari foto rujukan: "taupe" (tangan di pinggang), "rose" (berputar, berumbai),
"lavender" (satu sayap terentang). Cara pembuatannya sama dengan build_mukena_human.py (simulasi kain).

Jalankan (dari akar proyek):
  python3 scripts/mukena_textures_pose.py
  BLENDER_USER_RESOURCES="$PWD/generated-assets/makehuman/blender_user" \
    /Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/build_mukena_pose.py -- taupe rose lavender
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix
import addon_utils

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_mukena_human as base
from pattern import HALF, HOLE, hem

NT, NR = base.NT, base.NR
FACE_Z, FACE_A, FACE_B = base.FACE_Z, base.FACE_A, base.FACE_B
FRAMES = 100

# arms: arah lengan atas dan bawah (x = kiri model). show: tangan yang terlihat.
# grips: (theta derajat, tujuan) = titik hem yang ditarik; tujuan "L"/"R" = ke jari tangan itu.
CONFIG = {
    "taupe": {
        "arms": {"L": ((0.58, 0.02, -0.81), (0.12, -0.32, -0.94)), "R": ((-0.20, 0.0, -0.98), (-0.18, -0.08, -0.98))},
        "show": "", "grips": [], "bend": 0.9, "turn": 0, "rough": 0.72, "smooth": 6,
        "skirt": [(1.00, .122, .105), (0.80, .170, .145), (0.50, .172, .150), (0.20, .182, .160), (0.05, .200, .180), (0.008, .232, .205)],
        "frame": (-0.045, 0.822, 1.923, 600, 900),
        # panel yang tersampir di lengan: tepi atas, tepi dalam, tepi luar (x, z) diukur dari foto
        "flap": {"top": [(-0.079, 0.899), (0.046, 1.015), (0.171, 1.067), (0.262, 1.095)],
                 "inner": [(-0.079, 0.899), (-0.021, 0.827), (0.046, 0.727), (0.085, 0.630), (0.150, 0.565)],
                 "outer": [(0.262, 1.095), (0.262, 0.980), (0.245, 0.820), (0.225, 0.660), (0.200, 0.540)]},
    },
    "rose": {
        "arms": {"L": ((0.34, 0.04, -0.94), (0.40, -0.02, -0.92)), "R": ((-0.34, 0.04, -0.94), (-0.40, -0.02, -0.92))},
        "show": "", "bend": 3.0, "turn": 34, "rough": 0.42, "smooth": 28,
        "grips": [(82, (0.54, -0.02, 0.40)), (138, (0.36, 0.32, 0.34)), (278, (-0.52, -0.02, 0.36)), (222, (-0.34, 0.32, 0.32))],
        "skirt": [(1.00, .122, .105), (0.80, .165, .140), (0.50, .155, .145), (0.25, .180, .165), (0.08, .225, .205), (0.008, .275, .255)],
        "frame": (-0.033, 0.863, 1.895, 600, 900),
    },
    "lavender": {
        "arms": {"L": ((0.60, -0.02, -0.80), (0.16, -0.35, -0.92)), "R": ((-0.72, -0.10, -0.69), (-0.91, -0.30, 0.06))},
        "show": "LR", "grips": [(276, "R")], "bend": 1.2, "turn": 0, "rough": 0.74, "smooth": 8,
        "skirt": [(1.00, .122, .105), (0.82, .185, .150), (0.50, .212, .178), (0.015, .265, .228)],
        "frame": (-0.018, 0.931, 1.455, 900, 900),
        "flap": {"top": [(-0.014, 1.031), (0.073, 1.068), (0.209, 1.088), (0.312, 1.120)],
                 "inner": [(-0.014, 1.031), (0.009, 0.931), (0.045, 0.795), (0.118, 0.677), (0.200, 0.568), (0.236, 0.515)],
                 "outer": [(0.312, 1.120), (0.320, 1.004), (0.300, 0.840), (0.298, 0.680), (0.270, 0.568), (0.236, 0.515)]},
        # (pergelangan x, z; arah jari) tangan yang memegang ujung panel
        "hand": (0.058, 1.030, (-0.93, -0.28, -0.12)),
    },
}


def skirt(prof, mat, turn):
    n, rows = 128, 52

    def radii(z):
        for (z0, a0, b0), (z1, a1, b1) in zip(prof, prof[1:]):
            if z1 <= z <= z0:
                t = (z0 - z) / (z0 - z1)
                return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
        return prof[-1][1], prof[-1][2]

    verts, uvs, faces = [], [], []
    top, bottom = prof[0][0], prof[-1][0]
    for j in range(rows + 1):
        z = top - (top - bottom) * j / rows
        a, b = radii(z)
        k = 0.075 * max(0.0, (0.92 - z) / 0.92) ** 0.8
        twist = 0.9 * max(0.0, (0.7 - z) / 0.7) if turn else 0.0          # rok ikut terpelintir saat berputar
        for i in range(n + 1):
            u = i / n
            th = math.pi + u * math.tau
            f = 1 + k * (math.sin(th * 7 + twist * 5) * 0.7 + math.sin(th * 13 + 1.3 + twist * 3) * 0.3)
            verts.append((a * f * math.sin(th), -b * f * math.cos(th) - 0.012, z))
            uvs.append((u, (z - bottom) / (top - bottom)))
    for j in range(rows):
        for i in range(n):
            p = j * (n + 1) + i
            faces.append((p, p + n + 1, p + n + 2, p + 1))
    return base.mesh_obj("rok", verts, faces, uvs, mat)


def telekung(variant, cfg, mat, body_bvh, colliders, hands):
    def face_point(th):
        x, z = FACE_A * math.sin(th), FACE_Z - FACE_B * math.cos(th)
        hit = body_bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
        return Vector((x, min(hit.y if hit else -0.07, -0.075) - 0.012, z))

    def bez(p0, p1, p2, t):
        return p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t ** 2

    start, flat, uvs = [], [], []
    for i in range(NT):
        th = (i + 0.5) * math.tau / NT
        H = hem(variant, th)
        d = Vector((math.sin(th), -math.cos(th), 0))
        w = (1 - math.cos(th)) / 2
        p0 = face_point(th)
        p1 = Vector((0.30 * d.x, 0.30 * d.y - 0.03, 1.36 + 0.56 * w))
        p2 = Vector((0.74 * d.x, 0.74 * d.y, 1.02 + 0.34 * w))
        pts = [bez(p0, p1, p2, k / 80) for k in range(81)]
        acc = [0.0]
        for a, b in zip(pts, pts[1:]):
            acc.append(acc[-1] + (b - a).length)
        for j in range(NR + 1):
            r = HOLE + (H - HOLE) * j / NR
            s = r - HOLE
            if s >= acc[-1]:
                pos = pts[-1] + (pts[-1] - pts[-2]).normalized() * (s - acc[-1])
            else:
                k = next(k for k in range(1, 81) if acc[k] >= s)
                pos = pts[k - 1].lerp(pts[k], (s - acc[k - 1]) / max(acc[k] - acc[k - 1], 1e-9))
            fx, fy = r * math.sin(th), -r * math.cos(th)
            start.append(pos)
            flat.append((fx, fy, 0.0))
            uvs.append((fx / (2 * HALF) + 0.5, fy / (2 * HALF) + 0.5))

    idx = lambda i, j: (i % NT) * (NR + 1) + j
    faces = [(idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j)) for i in range(NT) for j in range(NR)]
    o = base.mesh_obj("telekung", flat, faces, uvs, mat)
    o.shape_key_add(name="datar", from_mix=False)
    key = o.shape_key_add(name="awal", from_mix=False)
    for v, p in enumerate(start):
        key.data[v].co = p

    pins = {idx(i, 0): 1.0 for i in range(NT)}
    pins.update({idx(i, 1): 0.7 for i in range(NT)})
    grab = {}
    for deg, target in cfg["grips"]:
        c = int(deg / 360 * NT)
        to = hands[target] + Vector((0, 0.016, 0)) if isinstance(target, str) else Vector(target)
        for di in range(-2, 3):
            v = idx(c + di, NR)
            grab[v] = to + (start[v] - start[idx(c, NR)]) * 0.4
            pins[v] = 1.0
    group = o.vertex_groups.new(name="pin")
    for v, wgt in pins.items():
        group.add([v], wgt, "REPLACE")
    pull = o.shape_key_add(name="genggam", from_mix=False)
    for v, p in enumerate(start):
        pull.data[v].co = grab.get(v, p)
    keys = o.data.shape_keys.key_blocks
    keys["awal"].value = 1.0
    for f, val in ((1, 0.0), (48, 1.0)):
        keys["genggam"].value = val
        keys["genggam"].keyframe_insert("value", frame=f)
        keys["awal"].value = 1.0 - val
        keys["awal"].keyframe_insert("value", frame=f)

    for c in colliders:
        c.modifiers.new("tabrak", "COLLISION")
        c.collision.thickness_outer = 0.011
        c.collision.cloth_friction = 8

    cloth = o.modifiers.new("kain", "CLOTH")
    s = cloth.settings
    s.rest_shape_key = keys["datar"]
    s.quality = 9
    s.mass = 0.28
    s.tension_stiffness = s.compression_stiffness = 25
    s.shear_stiffness = 8
    s.bending_stiffness = cfg["bend"]
    s.air_damping = 2.5
    s.vertex_group_mass = "pin"
    cs = cloth.collision_settings
    cs.collision_quality = 4
    cs.distance_min = 0.008
    cs.use_self_collision = False
    cloth.point_cache.frame_end = FRAMES
    scene = bpy.context.scene
    scene.frame_end = FRAMES
    for f in range(1, FRAMES + 1):
        scene.frame_set(f)

    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg, preserve_all_data_layers=True)
    o.modifiers.clear()
    o.data = me
    for p in me.polygons:
        p.use_smooth = True
    for c in colliders:
        c.modifiers.clear()
    scene.frame_set(1)
    base.smooth_rows(me, idx)
    centre, radii = Vector((0, -0.045, 1.500)), Vector((0.094, 0.110, 0.130))
    for i in range(NT):                                   # jangan sampai kepala menembus tudung
        for j in range(3, NR + 1):
            v = me.vertices[idx(i, j)]
            d = v.co - centre
            q = math.sqrt(sum((d[k] / radii[k]) ** 2 for k in range(3)))
            if 1e-6 < q < 1.0:
                v.co = centre + d / q
    bm = bmesh.new()
    bm.from_mesh(me)
    bm.verts.ensure_lookup_table()
    inner = [v for v in bm.verts if not v.is_boundary and v.index % (NR + 1) > 18]     # tudung tidak ikut dihaluskan
    for _ in range(cfg["smooth"]):
        bmesh.ops.smooth_vert(bm, verts=inner, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(me)
    bm.free()
    me.update()
    return o, idx


def ruffle(cloth, idx, mat, depth=0.085):
    """Rumbai berlipit di sepanjang hem."""
    co = [v.co for v in cloth.data.vertices]
    sub, rows = 7, 7
    total = NT * sub
    verts, uvs, faces = [], [], []
    for k in range(total):
        i, f = divmod(k, sub)
        f /= sub

        def at(j):
            p = [co[idx(i + d, j)] for d in (-1, 0, 1, 2)]
            a, b, c, d = p
            return 0.5 * (2 * b + (c - a) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (3 * b - 3 * c + d - a) * f ** 3)

        edge, inner = at(NR), at(NR - 3)
        down = (edge - inner).normalized() * 0.55 + Vector((0, 0, -0.45))
        down.normalize()
        out = Vector((edge.x, edge.y + 0.02, 0)).normalized()
        along = k / total * 118 * math.tau
        wave = math.sin(along) + 0.35 * math.sin(along * 0.43 + 1.7)
        for j in range(rows + 1):
            t = j / rows
            p = edge + down * (depth * t) + out * (0.016 * wave * t ** 0.7)
            p.z = max(p.z, 0.012)
            verts.append(p)
            uvs.append((k / total * 8, 0.5 + t * 0.04))
    for k in range(total):
        for j in range(rows):
            a, b = k * (rows + 1) + j, ((k + 1) % total) * (rows + 1) + j
            faces.append((a, a + 1, b + 1, b))
    base.mesh_obj("rumbai", verts, faces, uvs, mat)


def curve(name, pts, radius, mat):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution = "3D", radius, 2
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for p, co in zip(sp.points, pts):
        p.co = (*co, 1)
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    me.materials.clear()
    me.materials.append(mat)
    m = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(m)
    return m


def scalloped_face(body_bvh, mat):
    rows = [[], []]
    for k in range(361):
        th = math.radians(k)
        x, z = FACE_A * math.sin(th), FACE_Z - FACE_B * math.cos(th)
        hit = body_bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
        y = min(hit.y if hit else -0.07, -0.075) - 0.0145
        inward = Vector((-x, 0, FACE_Z - z)).normalized()
        wave = 0.0035 + 0.0055 * abs(math.sin(th * 12)) ** 0.6
        p = Vector((x, y, z))
        rows[0].append(p - inward * 0.006)
        rows[1].append(p + inward * wave)
    verts = rows[0] + rows[1]
    faces = [(i, i + 1, i + 362, i + 361) for i in range(360)]
    base.mesh_obj("gerigi_wajah", verts, faces, None, mat)


def along(points, t):
    """Titik pada garis patah (x, z) menurut panjang, t = 0..1."""
    lens = [math.dist(a, b) for a, b in zip(points, points[1:])]
    d = t * sum(lens)
    for (a, b), n in zip(zip(points, points[1:]), lens):
        if d <= n or (a, b) == (points[-2], points[-1]):
            f = min(d / n, 1.0)
            return Vector((a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f))
        d -= n


def drape(spec, cloth_bvh, mat, edge_mat, scallop, lining_mat=None, lining_width=0.062):
    """Panel kain yang tersampir di lengan dan jatuh di depan telekung."""
    top, inner, outer = spec["top"], spec["inner"], spec["outer"]
    nu, nv = 34, 110
    E0, E1, O0, O1 = along(inner, 0), along(inner, 1), along(outer, 0), along(outer, 1)
    flat = []
    for j in range(nv + 1):
        v = j / nv
        row = []
        for i in range(nu + 1):
            u = i / nu
            T = along(top, u)
            Bm = E1.lerp(O1, u)
            p = T.lerp(Bm, v) + (along(inner, v) - E0.lerp(E1, v)) * (1 - u) + (along(outer, v) - O0.lerp(O1, v)) * u
            row.append(p)
        flat.append(row)

    def surface(x, z):
        hit = cloth_bvh.ray_cast(Vector((x, -1.5, z)), Vector((0, 1, 0)))[0]
        return hit.y if hit and hit.y < 0.05 else None

    depth = []
    for row in flat:
        ys, last = [], -0.16
        for p in row:
            y = surface(p.x, p.y)
            last = last if y is None else y
            ys.append(last)
        depth.append(ys)
    for _ in range(80):
        depth = [[(depth[max(j - 1, 0)][i] + depth[j][max(i - 1, 0)] + depth[j][i] * 2 + depth[min(j + 1, nv)][i] + depth[j][min(i + 1, nu)]) / 6
                  for i in range(nu + 1)] for j in range(nv + 1)]
    rows, uvs, run, prev = [], [], 0.0, None
    for j, row in enumerate(flat):
        v = j / nv
        out = []
        if prev is not None:
            run += (row[0] - prev).length
        prev = row[0]
        for i, p in enumerate(row):
            u = i / nu
            arm = math.exp(-(v / 0.22) ** 2)                      # menonjol di atas lengan
            fold = 0.014 * math.sin(u * 13 + v * 2.0) * min(1.0, v * 2.5)
            lift = 0.030 + 0.030 * arm * (1 - 0.35 * u) + 0.018 * (1 - u) ** 2 + fold
            wave = scallop * (1 - abs(math.sin(run / 0.032 * math.pi))) if i == 0 else 0.0
            raw = surface(p.x, p.y)
            y = depth[j][i] - lift
            out.append(Vector((p.x - wave, y if raw is None else min(y, raw - 0.014), p.y)))
        rows.append(out)
    verts = [p for r in rows for p in r]
    faces = [(j * (nu + 1) + i, (j + 1) * (nu + 1) + i, (j + 1) * (nu + 1) + i + 1, j * (nu + 1) + i + 1)
             for j in range(nv) for i in range(nu)]
    # UV mengikuti pola datar telekung (bagian samping bawah), supaya motif dan ukurannya sama
    uvs = [(0.5 + (flat[j][i].x + 0.55) / (2 * HALF), 0.5 + (flat[j][i].y - 1.42) / (2 * HALF)) for j in range(nv + 1) for i in range(nu + 1)]
    base.mesh_obj("panel_lengan", verts, faces, uvs, mat)
    edge = [r[0] + Vector((0.006, -0.002, 0)) for r in rows]
    curve("panel_jahit", edge, 0.0022, edge_mat)
    curve("panel_jahit_atas", [rows[0][i] for i in range(nu + 1)], 0.0022, edge_mat)
    if lining_mat:                                              # sisi dalam terlihat di sepanjang tepi
        cols = 6
        widths = [lining_width * math.sin(math.pi * min(1.0, j / nv * 1.04)) ** 0.8 for j in range(nv + 1)]
        deep = []
        for j, r in enumerate(rows):
            ys = [surface(r[0].x - widths[j] * (1 - i / cols), r[0].z - 0.012 * (1 - i / cols)) for i in range(cols + 1)]
            deep.append([(y if y is not None else r[0].y + 0.02) - 0.016 for y in ys])
        for _ in range(40):
            deep = [[(deep[max(j - 1, 0)][i] + 2 * deep[j][i] + deep[min(j + 1, nv)][i]) / 4 for i in range(cols + 1)] for j in range(nv + 1)]
        verts = []
        for j, r in enumerate(rows):
            for i in range(cols + 1):
                f = i / cols
                p = Vector((r[0].x - widths[j] * (1 - f) + 0.002 * f, deep[j][i] * (1 - f ** 3) + (r[0].y + 0.003) * f ** 3,
                            r[0].z - 0.012 * (1 - f)))
                verts.append(p)
        faces = [(j * (cols + 1) + i, (j + 1) * (cols + 1) + i, (j + 1) * (cols + 1) + i + 1, j * (cols + 1) + i + 1)
                 for j in range(nv) for i in range(cols)]
        base.mesh_obj("panel_lapisan", verts, faces, None, lining_mat)


def render(variant, cfg):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.72, 0.71, 0.70, 1)
    bg.inputs["Strength"].default_value = 0.85
    for name, energy, rot in (("key", 2.0, (50, 0, -35)), ("fill", 0.6, (65, 0, 50)), ("rim", 1.2, (50, 0, 160))):
        l = bpy.data.lights.new(name, "SUN")
        l.energy, l.angle = energy, 0.4
        o = bpy.data.objects.new(name, l)
        o.rotation_euler = [math.radians(a) for a in rot]
        scene.collection.objects.link(o)
    cam = bpy.data.cameras.new("c")
    co = bpy.data.objects.new("c", cam)
    scene.collection.objects.link(co)
    scene.camera = co
    cx, cz, span, w, h = cfg["frame"]
    cam.type, cam.ortho_scale = "ORTHO", span
    co.location = (cx, -4.0, cz)
    co.rotation_euler = (math.radians(90), 0, 0)
    scene.render.resolution_x, scene.render.resolution_y = w, h
    scene.render.filepath = os.path.join(base.REVIEW, f"wanita_{variant}_foto.png")
    bpy.ops.render.render(write_still=True)
    cam.type, cam.lens = "PERSP", 85
    scene.render.resolution_x = scene.render.resolution_y = 900
    for view, az in (("serong", 40), ("belakang", 180)):
        a = math.radians(az)
        co.location = (math.sin(a) * 4.3, -math.cos(a) * 4.3, 0.94)
        co.rotation_euler = (Vector((0, 0, 0.84)) - co.location).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(base.REVIEW, f"wanita_{variant}_{view}.png")
        bpy.ops.render.render(write_still=True)


def build(variant):
    cfg = CONFIG[variant]
    bpy.ops.wm.read_homefile(use_empty=True)
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
    import human

    body, rig, parts = human.create()
    for side, (up, low) in cfg["arms"].items():
        human.pose_arm(rig, side, up, low)
        human.curl(rig, side, 0.35)
    bpy.context.view_layer.update()
    segments = {s: (human.head_of(rig, f"wrist.{s}"), human.head_of(rig, f"finger3-1.{s}")) for s in "LR"}
    human.freeze([body, *parts.values()])
    bpy.data.objects.remove(rig)
    body_bvh = base.bvh_of(body)

    tex = lambda n: os.path.join(base.TEX, n)
    mat_t = human.principled("mat_kain", tex(f"{variant}_telekung.png"), rough=cfg["rough"], alpha=variant == "lavender")
    mat_s = human.principled("mat_rok", tex(f"{variant}_rok.png"), rough=cfg["rough"] + 0.03)
    sk = skirt(cfg["skirt"], mat_s, cfg["turn"])
    grips = {s: w.lerp(tip, 0.75) for s, (w, tip) in segments.items()}
    cloth, idx = telekung(variant, cfg, mat_t, body_bvh, [body, sk], grips)
    cloth_bvh = base.bvh_of(cloth)
    base.keep_head_and_hands(body, {s: segments[s] for s in cfg["show"]})

    if variant == "taupe":
        drape(cfg["flap"], cloth_bvh, mat_t, human.principled("mat_jahit", color=(0.24, 0.20, 0.18), rough=0.7), 0.0,
              human.principled("mat_lapisan", color=(0.50, 0.53, 0.52), rough=0.75))
        gold = human.principled("mat_emas", color=(0.75, 0.52, 0.16), rough=0.3)
        p = Vector((-0.047, 0, 1.567))
        hit = cloth_bvh.ray_cast(Vector((p.x, -1, p.z)), Vector((0, 1, 0)))[0]
        y = (hit.y if hit else -0.13) - 0.004
        for dx, dz, r in ((0, 0, 0.006), (-0.007, -0.002, 0.004), (0.007, 0.002, 0.004), (0, 0.006, 0.003)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(p.x + dx, y, p.z + dz))
            bpy.context.object.scale.y = 0.45
            bpy.context.object.data.materials.append(gold)
    elif variant == "rose":
        frill = human.principled("mat_rumbai", tex("rose_rok.png"), rough=0.5)
        ruffle(cloth, idx, frill)
        tie = human.principled("mat_tali", color=(0.47, 0.22, 0.27), rough=0.5)
        # serutan dan tali pita di belakang kepala
        centre = Vector((0, -0.05, 1.48))
        dirs, dist = [], []
        for k in range(49):
            a = math.radians(-70 + 140 * k / 48)
            d = (Vector((0.2 * math.sin(a), -0.04 + 0.2 * math.cos(a), 1.535 - 0.07 * math.cos(a))) - centre).normalized()
            hit = cloth_bvh.ray_cast(centre, d)[0]
            dirs.append(d)
            dist.append((hit - centre).length if hit else (dist[-1] if dist else 0.13))
        for _ in range(12):                                   # haluskan supaya tali tidak patah-patah
            dist = [(dist[max(k - 1, 0)] + 2 * dist[k] + dist[min(k + 1, 48)]) / 4 for k in range(49)]
        # ujung tali masuk ke dalam kain, tidak menyembul di samping tudung
        ring = [centre + d * (r + 0.003 - 0.012 * max(0.0, (abs(k - 24) - 17) / 7)) for k, (d, r) in enumerate(zip(dirs, dist))]
        curve("serutan", ring, 0.0035, tie)
        knot = cloth_bvh.find_nearest(Vector((0, 0.3, 1.44)))[0] + Vector((0, 0.006, 0))
        for sx in (-1, 1):
            curve("simpul", [knot, knot + Vector((sx * 0.028, 0.012, 0.012)), knot + Vector((sx * 0.03, 0.012, -0.008)), knot], 0.003, tie)
            curve("ekor", [knot, knot + Vector((sx * 0.014, 0.016, -0.045)), knot + Vector((sx * 0.022, 0.018, -0.085))], 0.0035, tie)
    else:
        scalloped_face(body_bvh, human.principled("mat_gerigi", color=(0.34, 0.19, 0.31), rough=0.72))
        metal = human.principled("mat_logam", color=(0.55, 0.55, 0.56), rough=0.3)
        pts = []
        for z in (1.375, 1.355, 1.335):
            hit = cloth_bvh.ray_cast(Vector((0, -1.5, z)), Vector((0, 1, 0)))[0]
            pts.append(Vector((0, (hit.y if hit else -0.17) - 0.003, z)))
        curve("resleting", pts, 0.0024, metal)
        drape(cfg["flap"], cloth_bvh, mat_t, human.principled("mat_jahit", color=(0.46, 0.30, 0.43), rough=0.7), 0.011,
              human.principled("mat_lapisan", color=(0.20, 0.105, 0.185), rough=0.8), 0.026)
        # tangan kiri dipindah ke ujung panel, di depan kain
        hx, hz, fingers = cfg["hand"]
        w, tip = segments["L"]
        front = min(h.y for h in (base.bvh_of(bpy.data.objects["panel_lengan"]).ray_cast(Vector((hx + dx, -1.5, hz + dz)), Vector((0, 1, 0)))[0]
                                  for dx in (-0.05, -0.02, 0.01) for dz in (-0.03, 0.0)) if h)
        pos = Vector((hx, front + 0.022, hz))
        q = (tip - w).normalized().rotation_difference(Vector(fingers).normalized())
        move = Matrix.Translation(pos) @ q.to_matrix().to_4x4() @ Matrix.Translation(-w)
        bm = bmesh.new()
        bm.from_mesh(body.data)
        bmesh.ops.transform(bm, matrix=move, verts=[v for v in bm.verts if v.co.z < 1.33 and v.co.x > 0])
        bm.to_mesh(body.data)
        bm.free()

    if cfg["turn"]:
        turn = Matrix.Rotation(math.radians(cfg["turn"]), 4, "Z")
        for o in bpy.context.scene.objects:
            if o.type == "MESH":
                o.data.transform(turn)

    os.makedirs(base.REVIEW, exist_ok=True)
    out = os.path.join(base.OUT, f"wanita-{variant}.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="WEBP", export_image_quality=85,
                              export_yup=True, export_apply=True, export_animations=False, export_morph=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH")
    print(f"## {variant}: {tris} tris, {os.path.getsize(out) / 1e6:.2f} MB")
    render(variant, cfg)


if __name__ == "__main__":
    for v in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(CONFIG)):
        build(v)
