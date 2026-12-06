"""Cek tembus: tiap titik mannequin harus ada di dalam kain (jarak dari sumbu < jarak ke kain)."""
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon/generated-assets/mukena/mukena-base.blend")
dg = bpy.context.evaluated_depsgraph_get()
def bvh(o):
    m = o.evaluated_get(dg).to_mesh(); m.transform(o.matrix_world)
    return BVHTree.FromPolygons([v.co.copy() for v in m.vertices], [tuple(p.vertices) for p in m.polygons])
man = bpy.data.objects["mannequin"]
for name, zr in (("mukena_telekung", (0.62, 1.69)), ("mukena_rok", (0.02, 1.0))):
    t = bvh(bpy.data.objects[name]); worst = 9; bad = 0; n = 0; open_ = 0
    for v in man.data.vertices:
        p = v.co
        if not (zr[0] < p.z < zr[1]): continue
        d = Vector((p.x, p.y, 0)); L = d.length
        if L < 1e-6: continue
        hit = t.ray_cast(Vector((0, 0.0, p.z)), d.normalized(), 3.0)
        n += 1
        if hit[0] is None: open_ += 1; continue
        gap = (hit[0] - Vector((0, 0, p.z))).length - L
        if gap < worst: worst = gap; wp = tuple(round(c,3) for c in p)
        if gap < 0.002: bad += 1
    print("CLEAR", name, "titik", n, "tanpa_hit", open_, "gap_min_mm", round(worst * 1000, 1), "tembus<2mm", bad, "terburuk di", wp if worst<9 else None)
