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
setp(cl.settings, quality=10, mass=0.25, air_damping=1.5, tension_stiffness=25, compression_stiffness=25,
     shear_stiffness=15, bending_stiffness=1.2, tension_damping=5, compression_damping=5, shear_damping=5,
     bending_damping=0.8, vertex_group_mass="pin", pin_stiffness=1.0)
setp(cl.collision_settings, use_collision=True, distance_min=0.006, collision_quality=4, use_self_collision=True,
     self_distance_min=0.005, self_friction=5.0, impulse_clamp=0.0)
SIM_FRAMES = 110
sc_ = bpy.context.scene
sc_.frame_start, sc_.frame_end = 1, SIM_FRAMES
cl.point_cache.frame_start, cl.point_cache.frame_end = 1, SIM_FRAMES
for fr in range(1, SIM_FRAMES + 1):
    sc_.frame_set(fr)
print("SIM selesai", SIM_FRAMES, "frame")
ev = sim_ob.evaluated_get(bpy.context.evaluated_depsgraph_get())
sim_done = bpy.data.meshes.new_from_object(ev)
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
for l_ in ("ri", "rj"):
    bmt.verts.layers.int.remove(bmt.verts.layers.int[l_])
tel_ob = finish_object("mukena_telekung", bmt, mat_kain, solidify=0.003)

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

