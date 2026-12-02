import bpy, os
from mathutils import Vector
names=["abu","hijau","navy","maroon","krem","floral-pink","floral-ungu"]
R="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon"
for n in names:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=f"{R}/public/models/mukena-{n}.glb")
    sc=bpy.context.scene
    sc.render.engine="BLENDER_WORKBENCH"; sc.display.shading.light="STUDIO"; sc.display.shading.color_type="TEXTURE"
    sc.render.resolution_x, sc.render.resolution_y = 500, 750
    cam=bpy.data.objects.new("c",bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera=cam
    # glTF diimpor dengan Z ke atas di Blender; kamera di depan (-Y)
    cam.location=(1.2,-3.6,1.0); cam.rotation_euler=(Vector((0,0,0.85))-Vector(cam.location)).to_track_quat("-Z","Y").to_euler()
    sc.render.filepath=f"{R}/generated-assets/mukena/review/var_{n}.png"
    bpy.ops.render.render(write_still=True)
    mats=sorted({m.name+":"+(m.node_tree.nodes['Image Texture'].image.name if 'Image Texture' in m.node_tree.nodes else '-') for o in bpy.data.objects if o.type=='MESH' for m in o.data.materials})
    print("VAR",n,mats)
