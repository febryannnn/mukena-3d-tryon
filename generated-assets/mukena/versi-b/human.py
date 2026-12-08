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


def smile(body, happy=False):
    """Senyum seperti di foto produk (target wajah bawaan MPFB2); happy = senyum lebar tampak gigi."""
    mpfb = next(m for m in addon_utils.modules() if m.__name__ == "bl_ext.user_default.mpfb")
    root = os.path.join(os.path.dirname(mpfb.__file__), "data/targets")
    face = [("cheek/l-cheek-volume-incr", 0.35), ("cheek/r-cheek-volume-incr", 0.35),
            ("expression/units/asian/eye-left-opened-up", 0.25), ("expression/units/asian/eye-right-opened-up", 0.25)]
    if happy:
        face += [("expression/units/asian/mouth-corner-puller", 1.0), ("expression/units/asian/mouth-parling", 0.75),
                 ("expression/units/asian/mouth-open", 0.12), ("mouth/mouth-angles-up", 0.8)]
    else:
        face += [("expression/units/asian/mouth-corner-puller", 0.25), ("mouth/mouth-angles-up", 0.35)]
    for rel, w in face:
        TargetService.load_target(body, os.path.join(root, rel + ".target.gz"), weight=w)


def makeup(body, rig, mat):
    """Rias hangat lewat warna titik: bibir koral, perona pipi, dan kelopak mata."""
    bone = lambda n: rig.matrix_world @ rig.data.bones[n].head_local
    mouth = (bone("oris05") + bone("oris01")) / 2
    eye = bone("eye.L")
    keys = body.data.shape_keys
    mix = [v.co.copy() for v in body.data.vertices]
    if keys:
        base = keys.key_blocks[0]
        for k in keys.key_blocks[1:]:
            for i in range(len(mix)):
                mix[i] += (k.data[i].co - base.data[i].co) * k.value
    front = min((p.y for p in mix if abs(p.x) < 0.004 and abs(p.z - mouth.z) < 0.006), default=mouth.y)
    color = body.data.color_attributes.new("rias", "FLOAT_COLOR", "POINT")

    def blend(c, tint, w):
        return [c[i] * (1 - w) + tint[i] * w for i in range(3)]

    for i, p in enumerate(mix):
        c = [1.0, 1.0, 1.0]
        if p.y < front + 0.035:
            lip = ((p.x / 0.025) ** 2 + ((p.z - mouth.z) / 0.0105) ** 2)
            c = blend(c, (0.92, 0.46, 0.42), max(0.0, min(1.0, (1.25 - lip) * 1.6)))
        if p.y < front + 0.06:
            for sx in (-1, 1):
                cheek = ((p.x - sx * 0.036) / 0.022) ** 2 + ((p.z - mouth.z - 0.027) / 0.017) ** 2
                c = blend(c, (1.0, 0.68, 0.63), max(0.0, 1 - cheek) * 0.75)
                lid = ((p.x - sx * eye.x) / 0.019) ** 2 + ((p.z - eye.z - 0.006) / 0.0085) ** 2
                c = blend(c, (0.78, 0.55, 0.45), max(0.0, 1 - lid) * 0.7)
        if p.y < front + 0.05:                                  # garis mata
            for sx in (-1, 1):
                liner = ((p.x - sx * eye.x * 1.04) / 0.017) ** 2 + ((p.z - eye.z - 0.0045) / 0.0024) ** 2
                c = blend(c, (0.22, 0.13, 0.10), max(0.0, min(1.0, (1.2 - liner) * 1.5)))
        color.data[i].color = (*c, 1.0)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = next(n for n in nt.nodes if n.type == "TEX_IMAGE")
    attr = nt.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "rias"
    mul = nt.nodes.new("ShaderNodeMix")
    mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
    mul.inputs["Factor"].default_value = 1.0
    sock = lambda socks, name: next(s for s in socks if s.name == name and s.type == "RGBA")
    nt.links.new(tex.outputs["Color"], sock(mul.inputs, "A"))
    nt.links.new(attr.outputs["Color"], sock(mul.inputs, "B"))
    nt.links.new(sock(mul.outputs, "Result"), bsdf.inputs["Base Color"])


def create(happy=False):
    macro = TargetService.get_default_macro_info_dict()
    macro.update(gender=0.0, age=0.5, muscle=0.45, weight=0.45, proportions=0.9, height=0.55, cupsize=0.45, firmness=0.5)
    macro["race"] = {"asian": 0.5, "caucasian": 0.5, "african": 0.0}
    body = HumanService.create_human(mask_helpers=True, feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
    smile(body, happy)
    rig = HumanService.add_builtin_rig(body, "default")
    parts = {}
    wanted = [("eyes", "eyes/low-poly/low-poly.mhclo", "Eyes"),
              ("brows", "eyebrows/eyebrow001/eyebrow001.mhclo", "Eyebrows"),
              ("lashes", "eyelashes/eyelashes01/eyelashes01.mhclo", "Eyelashes")]
    if happy:
        wanted.append(("teeth", "teeth/teeth_base/teeth_base.mhclo", "Teeth"))
    for key, rel, kind in wanted:
        parts[key] = HumanService.add_mhclo_asset(os.path.join(ASSETS, rel), body, asset_type=kind, material_type="NONE", subdiv_levels=0)
    skin = principled("mat_kulit", os.path.join(ASSETS, "skins/young_asian_female/young_lightskinned_female_diffuse3.png"), rough=0.55)
    set_material(body, skin)
    makeup(body, rig, skin)
    set_material(parts["eyes"], principled("mat_mata", os.path.join(ASSETS, "eyes/materials/brown_eye.png"), rough=0.15, alpha=True))
    set_material(parts["brows"], principled("mat_alis", os.path.join(ASSETS, "eyebrows/eyebrow001/eyebrow001.png"), alpha=True))
    set_material(parts["lashes"], principled("mat_bulu", os.path.join(ASSETS, "eyelashes/eyelashes01/eyelashes01.png"), alpha=True))
    if happy:
        set_material(parts["teeth"], principled("mat_gigi", os.path.join(ASSETS, "teeth/teeth_base/teeth.png"), rough=0.3))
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
