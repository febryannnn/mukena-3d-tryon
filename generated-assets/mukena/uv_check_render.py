import bpy, numpy as np, json, os
from mathutils import Vector
R="/Users/farelfebryan/FP Grafkom/mukena-3d-tryon"
bpy.ops.wm.open_mainfile(filepath=f"{R}/generated-assets/mukena/mukena.blend")
info=json.load(open(f"{R}/public/textures/uv_info.json"))
W,H=int(info["tex_w_m"]*400),int(info["tex_h_m"]*400)   # 400 px/m
yy,xx=np.mgrid[0:H,0:W]
cell=20  # 5 cm
chk=((xx//cell+yy//cell)%2).astype(np.float32)
img=np.zeros((H,W,4),np.float32); img[...,3]=1
img[...,0]=0.35+0.5*xx/W; img[...,1]=0.35+0.5*(1-yy/H); img[...,2]=0.5
img[...,:3]*= (0.75+0.25*chk)[...,None]
# panah tegak setiap 40 cm: garis vertikal gelap
img[(xx%160)<3]=(0.1,0.1,0.1,1)
# garis hem dari uv_info (merah tebal)
for u,v in info["tel_hem"]:
    x,y=int(u*W),int((1-v)*H)
    img[max(0,y-3):y+3,max(0,x-3):x+3]=(1,0,0,1)
im=bpy.data.images.new("dbg",W,H); im.pixels.foreach_set(img[::-1].ravel())
mat=bpy.data.materials["mat_kain"]
tex=next(n for n in mat.node_tree.nodes if n.type=="TEX_IMAGE"); tex.image=im
for o in bpy.data.objects:
    if o.name.startswith(("mukena_renda","mukena_garis","mukena_tali","mukena_bordir")): o.hide_render=True
sc=bpy.context.scene
sc.render.engine="BLENDER_WORKBENCH"; sc.display.shading.light="STUDIO"; sc.display.shading.color_type="TEXTURE"
sc.render.resolution_x,sc.render.resolution_y=600,850
cam=bpy.data.objects.new("c",bpy.data.cameras.new("c")); sc.collection.objects.link(cam); sc.camera=cam
for n,pos in (("depan",(0,-3.4,0.95)),("samping",(3.4,0,0.95)),("belakang",(0,3.4,0.95))):
    cam.location=pos; cam.rotation_euler=(Vector((0,0,0.85))-Vector(pos)).to_track_quat("-Z","Y").to_euler()
    sc.render.filepath=f"{R}/generated-assets/mukena/review/uvchk_{n}.png"; bpy.ops.render.render(write_still=True)
# simpan juga gambar debug untuk lihat pulau
im.filepath_raw=f"{R}/generated-assets/mukena/review/uvchk_tex.png"; im.file_format="PNG"; im.save()
