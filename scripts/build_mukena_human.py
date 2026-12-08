"""Mukena pada model wanita ber-rig (meniru dua foto rujukan: "batik" lengan terentang, "pita" memegang pouch).

Jalankan (dari akar proyek):
  python3 scripts/mukena_textures.py
  BLENDER_USER_RESOURCES="$PWD/generated-assets/makehuman/blender_user" \
    /Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/build_mukena_human.py -- batik pita

Keluaran: public/models/wanita-<varian>.glb dan render periksa di generated-assets/mukena/review/.
base_mukena.glb tidak disentuh.
"""
import bpy, bmesh, math, os, sys
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import addon_utils

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.dirname(HERE)
TEX = os.path.join(ROOT, "generated-assets/mukena/human")
REVIEW = os.path.join(ROOT, "generated-assets/mukena/review")
OUT = os.path.join(ROOT, "public/models")

NT, NR = 208, 60                      # jaring telekung: keliling x radial
FACE_Z, FACE_A, FACE_B = 1.481, 0.063, 0.085
SLIT = 0.40                           # belahan depan varian pita mulai di jari-jari ini
FRAMES = 90

POSES = {
    # arah lengan atas, lengan bawah, tangan (x = kiri model); R = kanan model
    "batik": {"L": ((0.60, 0.02, -0.80), (0.72, -0.14, -0.68), (0.75, -0.2, -0.6)),
              "R": ((-0.60, 0.02, -0.80), (-0.72, -0.14, -0.68), (-0.75, -0.2, -0.6))},
    "pita": {"L": ((0.30, -0.02, -0.95), (0.12, -0.55, -0.82), (-0.1, -0.7, -0.7)),
             "R": ((-0.30, -0.02, -0.95), (-0.12, -0.55, -0.82), (0.1, -0.7, -0.7))},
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


def skirt(mat):
    n, rows = 112, 44
    prof = [(1.00, 0.122, 0.105), (0.86, 0.185, 0.150), (0.70, 0.188, 0.155), (0.45, 0.205, 0.175), (0.015, 0.285, 0.245)]

    def radii(z):
        for (z0, a0, b0), (z1, a1, b1) in zip(prof, prof[1:]):
            if z1 <= z <= z0:
                t = (z0 - z) / (z0 - z1)
                return a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
        return prof[-1][1], prof[-1][2]

    verts, uvs, faces = [], [], []
    for j in range(rows + 1):
        z = 1.0 - (1.0 - 0.015) * j / rows
        a, b = radii(z)
        k = 0.085 * max(0.0, (0.92 - z) / 0.92) ** 0.8
        for i in range(n + 1):
            u = i / n
            th = math.pi + u * math.tau          # sambungan di belakang
            f = 1 + k * (math.sin(th * 9) * 0.65 + math.sin(th * 17 + 1.3) * 0.35)
            verts.append((a * f * math.sin(th), -b * f * math.cos(th) - 0.012, z))
            uvs.append((u, (z - 0.015) / 0.985))
    for j in range(rows):
        for i in range(n):
            p = j * (n + 1) + i
            faces.append((p, p + n + 1, p + n + 2, p + 1))
    return mesh_obj("rok", verts, faces, uvs, mat)


def telekung(variant, mat, body_bvh, colliders, hands):
    from pattern import HALF, HOLE, hem

    def face_point(th):
        x, z = FACE_A * math.sin(th), FACE_Z - FACE_B * math.cos(th)
        hit = body_bvh.ray_cast(Vector((x, -1, z)), Vector((0, 1, 0)))[0]
        y = hit.y if hit else -0.07
        return Vector((x, min(y, -0.075) - 0.012, z))

    def bez(p0, p1, p2, t):
        return p0 * (1 - t) ** 2 + p1 * 2 * t * (1 - t) + p2 * t ** 2

    start, flat, uvs, radius = [], [], [], []
    for i in range(NT):
        th = (i + 0.5) * math.tau / NT
        H = hem(variant, th)
        d = Vector((math.sin(th), -math.cos(th), 0))
        w = (1 - math.cos(th)) / 2
        p0 = face_point(th)
        p1 = Vector((0.30 * d.x, 0.30 * d.y - 0.03, 1.36 + (1.92 - 1.36) * w))
        p2 = Vector((0.74 * d.x, 0.74 * d.y, 1.02 + (1.36 - 1.02) * w))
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
            radius.append(r)

    idx = lambda i, j: (i % NT) * (NR + 1) + j
    faces = []
    for i in range(NT):
        for j in range(NR):
            if variant == "pita" and i == NT - 1 and radius[idx(i, j)] > SLIT:
                continue
            faces.append((idx(i, j), idx(i, j + 1), idx(i + 1, j + 1), idx(i + 1, j)))

    o = mesh_obj("telekung", flat, faces, uvs, mat)
    o.shape_key_add(name="datar", from_mix=False)          # bentuk istirahat: pola datar
    key = o.shape_key_add(name="awal", from_mix=False)
    for v, p in enumerate(start):
        key.data[v].co = p

    pins = {idx(i, 0): 1.0 for i in range(NT)}
    pins.update({idx(i, 1): 0.7 for i in range(NT)})
    grab = {}
    if variant == "batik":                                    # tepi kain dipegang kedua tangan
        for side, th in (("L", 1.36), ("R", math.tau - 1.36)):
            c = int(th / math.tau * NT)
            tip = hands[side]
            for di in range(-2, 3):
                v = idx(c + di, NR)
                grab[v] = tip + Vector((0, 0.018 + 0.0 * di, 0.0)) + (start[v] - start[idx(c, NR)]) * 0.35
                pins[v] = 1.0
    group = o.vertex_groups.new(name="pin")
    for v, wgt in pins.items():
        group.add([v], wgt, "REPLACE")

    # kunci kedua: awal, tetapi titik genggaman bergerak ke tangan; diberi animasi supaya kain ikut tertarik
    pull = o.shape_key_add(name="genggam", from_mix=False)
    for v, p in enumerate(start):
        pull.data[v].co = grab.get(v, p)
    keys = o.data.shape_keys.key_blocks
    keys["awal"].value = 1.0
    for f, val in ((1, 0.0), (40, 1.0)):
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
    s.bending_stiffness = 1.4 if variant == "batik" else 1.0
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
    smooth_rows(me, idx)
    return o


def smooth_rows(me, idx):
    """Haluskan kerutan di lis wajah."""
    co = [v.co.copy() for v in me.vertices]
    for it in range(60):
        new = [c.copy() for c in co]
        for i in range(NT):
            for j in range(13):
                w = 0.6 if j < 6 else 0.6 * (13 - j) / 7
                new[idx(i, j)] = co[idx(i, j)].lerp((co[idx(i - 1, j)] + co[idx(i + 1, j)]) / 2, w)
        co = new
    for v, c in zip(me.vertices, co):
        v.co = c
    me.update()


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


def split_hands(body, segments, mat):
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


def tube(name, a, b, r0, r1, mat, n=24):
    axis = (b - a).normalized()
    x = axis.orthogonal().normalized()
    y = axis.cross(x)
    verts, uvs, faces = [], [], []
    for j in range(7):
        t = j / 6
        r = r0 + (r1 - r0) * t
        for i in range(n + 1):
            a_ = i / n * math.tau
            verts.append(a.lerp(b, t) + (x * math.cos(a_) + y * math.sin(a_)) * r * (1 + 0.05 * math.sin(a_ * 5 + j)))
            uvs.append((i / n * 1.4, t * 0.9))
    for j in range(6):
        for i in range(n):
            p = j * (n + 1) + i
            faces.append((p, p + 1, p + n + 2, p + n + 1))
    return mesh_obj(name, verts, faces, uvs, mat)


def placket(cloth_bvh, mat):
    """Jalur medali di tengah depan, ditempel di permukaan kain supaya tidak tenggelam di lipatan."""
    half, cols = 0.047, 8
    z_top = FACE_Z - FACE_B - 0.012
    rows = []
    z, prev = z_top, None
    while z > 0.3:
        ys = []
        for i in range(cols + 1):
            x = -half + 2 * half * i / cols
            hit = cloth_bvh.ray_cast(Vector((x, -1.5, z)), Vector((0, 1, 0)))[0]
            ys.append(hit.y if hit and hit.y < 0 else None)
        found = [y for y in ys if y is not None]
        if len(found) < cols * 0.8:
            break                                   # sudah lewat hem
        y = min(found)
        if prev is not None:
            y = max(min(y, prev + 0.012), prev - 0.02)
        prev = y
        rows.append([Vector((-half + 2 * half * i / cols, min(y, ys[i] if ys[i] is not None else y) * 0.35 + y * 0.65 - 0.007, z)) for i in range(cols + 1)])
        z -= 0.015
    verts, uvs, faces = [], [], []
    run = 0.0
    for j, row in enumerate(rows):
        if j:
            run += (row[cols // 2] - rows[j - 1][cols // 2]).length
        for i, p in enumerate(row):
            verts.append(p)
            uvs.append((i / cols, run / (half * 2 * 4)))
    for j in range(len(rows) - 1):
        for i in range(cols):
            a = j * (cols + 1) + i
            faces.append((a, a + cols + 1, a + cols + 2, a + 1))
    mesh_obj("jalur_depan", verts, faces, uvs, mat)


def hanging_tie(cloth_bvh, mats):
    """Pita gantung di sisi kanan wajah (seperti foto batik)."""
    pts = []
    for j in range(34):
        z = 1.345 - j * 0.011
        x = -0.083 - j * 0.0006
        hit = cloth_bvh.ray_cast(Vector((x, -1.5, z)), Vector((0, 1, 0)))[0]
        y = (hit.y if hit else -0.15) - 0.008
        if pts:
            y = min(y, pts[-1].y + 0.004)
        pts.append(Vector((x, y, z)))
    for half, mat, lift in ((0.013, mats[0], 0.0), (0.0065, mats[1], -0.0015)):
        verts, faces = [], []
        for p in pts:
            verts += [p + Vector((-half, lift, 0)), p + Vector((half, lift, 0))]
        end = pts[-1]
        verts += [end + Vector((-half, lift, -0.04)), end + Vector((0, lift, -0.018)), end + Vector((half, lift, -0.04))]
        for j in range(len(pts) - 1):
            faces.append((j * 2, j * 2 + 1, j * 2 + 3, j * 2 + 2))
        m = len(pts) * 2
        faces += [(m - 2, m + 1, m), (m - 2, m - 1, m + 1), (m - 1, m + 2, m + 1)]
        mesh_obj("pita_gantung", verts, faces, None, mat)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.011, location=pts[0] + Vector((0, -0.004, 0.012)))
    b = bpy.context.object
    b.name = "bros"
    b.scale.y = 0.45
    b.data.materials.append(mats[0])


def pouch(center, mat, label):
    def box(name, size, loc, m, bevel):
        bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
        o = bpy.context.object
        o.name = name
        o.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = o.modifiers.new("b", "BEVEL")
        mod.width, mod.segments = bevel, 5
        bpy.ops.object.modifier_apply(modifier="b")
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.cube_project(cube_size=0.45)
        bpy.ops.object.mode_set(mode="OBJECT")
        o.data.materials.clear()
        o.data.materials.append(m)
        for p in o.data.polygons:
            p.use_smooth = True
        return o

    box("pouch", (0.185, 0.065, 0.125), center, mat, 0.028)
    box("pouch_label", (0.036, 0.004, 0.017), center + Vector((0.002, -0.034, -0.006)), label, 0.0015)
    box("pouch_resleting", (0.13, 0.006, 0.004), center + Vector((0, 0, 0.063)), mat, 0.0015)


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


def build(variant):
    bpy.ops.wm.read_homefile(use_empty=True)
    addon_utils.enable("bl_ext.user_default.mpfb", default_set=True)
    import human

    body, rig, parts = human.create()
    for side, (up, low, hand) in POSES[variant].items():
        human.pose_arm(rig, side, up, low, hand)
        human.curl(rig, side, 0.25 if variant == "batik" else 0.4)
    bpy.context.view_layer.update()
    segments = {s: (human.head_of(rig, f"wrist.{s}"), human.head_of(rig, f"finger3-1.{s}")) for s in "LR"}
    human.freeze([body, *parts.values()])
    bpy.data.objects.remove(rig)
    body_bvh = bvh_of(body)

    name = lambda n: os.path.join(TEX, n)
    mat_t = human.principled("mat_kain", name(f"{variant}_telekung.png"), rough=0.72, alpha=variant == "pita")
    mat_s = human.principled("mat_rok", name(f"{variant}_rok.png"), rough=0.74)
    sk = skirt(mat_s)

    grips = {s: w.lerp(tip, 0.6) for s, (w, tip) in segments.items()}
    cloth = telekung(variant, mat_t, body_bvh, [body, sk], grips)
    cloth_bvh = bvh_of(cloth)

    keep_head_and_hands(body, segments)
    if variant == "batik":
        gold = human.principled("mat_emas", color=(0.16, 0.055, 0.018), rough=0.55)
        cream = human.principled("mat_krem", color=(0.55, 0.43, 0.26), rough=0.6)
        placket(cloth_bvh, human.principled("mat_lis", name("batik_lis.png"), rough=0.7))
        cloth_bvh = bvh_of(cloth)
        hanging_tie(cloth_bvh, (cream, gold))
    else:
        fabric = human.principled("mat_pouch", name("pita_kain.png"), rough=0.75)
        label = human.principled("mat_label", color=(0.78, 0.72, 0.55), rough=0.5)
        hands = split_hands(body, segments, None)

        def front(x, z):
            ys = []
            for dx in (-0.07, -0.035, 0.0, 0.035, 0.07):
                for dz in (-0.05, 0.0, 0.05):
                    h = cloth_bvh.ray_cast(Vector((x + dx, -1.5, z + dz)), Vector((0, 1, 0)))[0]
                    if h:
                        ys.append(h.y)
            return min(ys) if ys else -0.2

        # (posisi pergelangan, arah jari) tiap tangan di depan kain
        place = {"R": (Vector((-0.075, 0, 1.19)), Vector((0.92, -0.05, 0.38))),
                 "L": (Vector((0.095, 0, 1.015)), Vector((-0.97, -0.05, 0.12)))}
        for side, (pos, fingers) in place.items():
            w, tip = segments[side]
            pos.y = front(pos.x, pos.z) - (0.03 if side == "R" else 0.045)
            q = (tip - w).normalized().rotation_difference(fingers.normalized())
            o = hands[side]
            o.data.transform(__import__("mathutils").Matrix.Translation(pos) @ q.to_matrix().to_4x4()
                             @ __import__("mathutils").Matrix.Translation(-w))
            back = pos - fingers.normalized() * 0.13 + Vector((0, 0.085, -0.035))
            tube("manset_" + side, back, pos + fingers.normalized() * 0.008, 0.052, 0.029, fabric)
        lp = place["L"][0]
        pouch(Vector((0.015, lp.y - 0.012, 1.075)), fabric, label)

    os.makedirs(REVIEW, exist_ok=True)
    out = os.path.join(OUT, f"wanita-{variant}.glb")
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_image_format="WEBP", export_image_quality=85,
                              export_yup=True, export_apply=True, export_animations=False, export_morph=False)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.context.scene.objects if o.type == "MESH")
    print(f"## {variant}: {tris} tris, {os.path.getsize(out) / 1e6:.2f} MB")
    render(variant)


if __name__ == "__main__":
    for v in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else ["batik", "pita"]):
        build(v)
