import bpy
from mathutils import Vector
R="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon"
bpy.ops.wm.open_mainfile(filepath=f"{R}/generated-assets/mukena/mukena.blend")
for n in ("mukena_renda","mukena_garis","mukena_tali"): bpy.data.objects[n].hide_render=True
for m,c in (("mat_kain",(0.27,0.25,0.21,1)),("mat_bordir",(0.33,0.31,0.26,1))):
    mat=bpy.data.materials[m]; b=next(n for n in mat.node_tree.nodes if n.type=="BSDF_PRINCIPLED")
    tex=next((n for n in mat.node_tree.nodes if n.type=="TEX_IMAGE"),None)
    if m=="mat_kain" and tex:
        for l in list(mat.node_tree.links):
            if l.to_node==b and l.to_socket.name=="Base Color": mat.node_tree.links.remove(l)
        b.inputs["Base Color"].default_value=c
    else:
        mix=mat.node_tree.nodes.new("ShaderNodeMix"); mix.data_type="RGBA"; mix.blend_type="MULTIPLY"; mix.inputs[0].default_value=1
        mat.node_tree.links.new(tex.outputs["Color"],mix.inputs[6]); mix.inputs[7].default_value=c
        mat.node_tree.links.new(mix.outputs[2],b.inputs["Base Color"])
sc=bpy.context.scene
eng=[i.identifier for i in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items]
sc.render.engine="BLENDER_EEVEE" if "BLENDER_EEVEE" in eng else eng[0]
w=bpy.data.worlds.new("w"); sc.world=w; w.use_nodes=True
bg=next(n for n in w.node_tree.nodes if n.type=="BACKGROUND"); bg.inputs[0].default_value=(0.9,0.88,0.85,1); bg.inputs[1].default_value=1.0
L=bpy.data.objects.new("L",bpy.data.lights.new("L","SUN")); sc.collection.objects.link(L); L.data.energy=3.5; L.rotation_euler=(0.8,0.2,0.6)
sc.render.resolution_x,sc.render.resolution_y=700,700
cam=bpy.data.objects.new("c",bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera=cam
for n,pos,tgt in (("khaki_wajah",(0.25,-0.75,1.6),(0,0,1.56)),("khaki_hem",(0.55,-1.05,0.75),(0.1,-0.2,0.55))):
    cam.location=pos; cam.rotation_euler=(Vector(tgt)-Vector(pos)).to_track_quat("-Z","Y").to_euler()
    sc.render.filepath=f"{R}/generated-assets/mukena/review/{n}.png"; bpy.ops.render.render(write_still=True)
