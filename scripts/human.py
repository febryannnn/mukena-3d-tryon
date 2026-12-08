"""Tubuh wanita MakeHuman (MPFB2, hasil model CC0) yang tangannya bisa dipose. Dipakai oleh build_mukena_human.py.

Perlu add-on MPFB2 dan paket aset sistem di generated-assets/makehuman/ (lihat README).
Satuan meter, Z ke atas, wajah menghadap -Y.
"""
import addon_utils, bpy, os
from mathutils import Vector, Quaternion
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ASSETS = os.path.join(ROOT, "generated-assets/makehuman/assets")


def principled(name, image=None, color=None, rough=0.6, alpha=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = rough
    if color:
        bsdf.inputs["Base Color"].default_value = (*color, 1)
    if image:
        t = nt.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(image)
        nt.links.new(t.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha:
            nt.links.new(t.outputs["Alpha"], bsdf.inputs["Alpha"])
            m.surface_render_method = "DITHERED"
    return m


def set_material(obj, mat):
    obj.data.materials.clear()
    obj.data.materials.append(mat)


def smile(body):
    """Senyum tipis seperti di foto produk (target wajah bawaan MPFB2)."""
    mpfb = next(m for m in addon_utils.modules() if m.__name__ == "bl_ext.user_default.mpfb")
    root = os.path.join(os.path.dirname(mpfb.__file__), "data/targets")
    for rel, w in [("expression/units/asian/mouth-corner-puller", 0.6), ("mouth/mouth-angles-up", 0.55),
                   ("cheek/l-cheek-volume-incr", 0.35), ("cheek/r-cheek-volume-incr", 0.35),
                   ("expression/units/asian/eye-left-opened-up", 0.2), ("expression/units/asian/eye-right-opened-up", 0.2)]:
        TargetService.load_target(body, os.path.join(root, rel + ".target.gz"), weight=w)


def create():
    macro = TargetService.get_default_macro_info_dict()
    macro.update(gender=0.0, age=0.5, muscle=0.45, weight=0.45, proportions=0.9, height=0.55, cupsize=0.45, firmness=0.5)
    macro["race"] = {"asian": 0.5, "caucasian": 0.5, "african": 0.0}
    body = HumanService.create_human(mask_helpers=True, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
    smile(body)
    rig = HumanService.add_builtin_rig(body, "default")
    parts = {}
    for key, rel, kind in [("eyes", "eyes/low-poly/low-poly.mhclo", "Eyes"),
                           ("brows", "eyebrows/eyebrow001/eyebrow001.mhclo", "Eyebrows"),
                           ("lashes", "eyelashes/eyelashes01/eyelashes01.mhclo", "Eyelashes")]:
        parts[key] = HumanService.add_mhclo_asset(os.path.join(ASSETS, rel), body, asset_type=kind, material_type="NONE", subdiv_levels=0)
    set_material(body, principled("mat_kulit", os.path.join(ASSETS, "skins/young_asian_female/young_lightskinned_female_diffuse3.png"), rough=0.55))
    set_material(parts["eyes"], principled("mat_mata", os.path.join(ASSETS, "eyes/materials/brown_eye.png"), rough=0.15, alpha=True))
    set_material(parts["brows"], principled("mat_alis", os.path.join(ASSETS, "eyebrows/eyebrow001/eyebrow001.png"), alpha=True))
    set_material(parts["lashes"], principled("mat_bulu", os.path.join(ASSETS, "eyelashes/eyelashes01/eyelashes01.png"), alpha=True))
    return body, rig, parts


def head_of(rig, name):
    return rig.matrix_world @ rig.pose.bones[name].head


def aim(rig, bone, child, target):
    """Putar `bone` sehingga garis dari pangkalnya ke pangkal `child` mengarah ke `target` (koordinat dunia)."""
    bpy.context.view_layer.update()
    pb = rig.pose.bones[bone]
    h = pb.head.copy()
    cur = (rig.pose.bones[child].head - h).normalized()
    want = (rig.matrix_world.to_3x3().inverted() @ Vector(target).normalized()).normalized()
    q = cur.rotation_difference(want)
    m = pb.matrix.copy()
    rot = (q @ m.to_quaternion()).to_matrix().to_4x4()
    rot.translation = h
    pb.matrix = rot
    bpy.context.view_layer.update()


def curl(rig, side, amount, thumb=0.3):
    for f in range(2, 6):
        for j in (1, 2, 3):
            pb = rig.pose.bones.get(f"finger{f}-{j}.{side}")
            if pb:
                pb.rotation_mode = "XYZ"
                pb.rotation_euler.x = amount
    for j in (2, 3):
        pb = rig.pose.bones.get(f"finger1-{j}.{side}")
        if pb:
            pb.rotation_mode = "XYZ"
            pb.rotation_euler.x = amount * thumb


def pose_arm(rig, side, upper, lower, hand=None):
    aim(rig, f"upperarm01.{side}", f"lowerarm01.{side}", upper)
    aim(rig, f"lowerarm01.{side}", f"wrist.{side}", lower)
    if hand:
        aim(rig, f"wrist.{side}", f"finger3-1.{side}", hand)


def freeze(objs):
    """Terapkan pose (armature) dan helper mask ke mesh, lalu buang rig."""
    dg = bpy.context.evaluated_depsgraph_get()
    for o in objs:
        mats = list(o.data.materials)
        mesh = bpy.data.meshes.new_from_object(o.evaluated_get(dg), depsgraph=dg, preserve_all_data_layers=True)
        mw = o.matrix_world.copy()
        o.modifiers.clear()
        o.parent = None
        o.data = mesh
        o.matrix_world = mw
        o.data.materials.clear()
        for m in mats:
            o.data.materials.append(m)
