import bpy, numpy as np, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon/assets-src/mannequin/scene.gltf")
dg=bpy.context.evaluated_depsgraph_get()
for o in bpy.data.objects:
    if o.type=="MESH":
        m=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.transform(o.matrix_world)
        p=np.array([v.co[:] for v in m.vertices])
        print("OBJ",o.name,len(p),p.min(0).round(3),p.max(0).round(3))
    if o.type=="ARMATURE":
        for b in o.pose.bones:
            if any(k in b.name.lower() for k in("upperarm","head","neck","spine","pelvis","hips")): print("BONE",b.name,(o.matrix_world@b.head).round(3))
