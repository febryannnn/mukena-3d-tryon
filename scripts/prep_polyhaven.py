"""Ringankan aset Poly Haven (CC0) untuk web: kurangi polygon, ubah tekstur ke WebP, simpan sebagai GLB.

Jalankan:
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/prep_polyhaven.py

Masukan: generated-assets/polyhaven/raw/<aset>/*.gltf (unduhan asli, tekstur 1k)
Keluaran: public/models/env/<aset>.glb
"""
import bpy, glob, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, "generated-assets/polyhaven/raw")
OUT = os.path.join(ROOT, "public/models/env")

# batas segitiga per bagian; bagian di atas batas dikurangi dengan Decimate
MAX_TRIS = 6000
# paket berisi beberapa varian yang dijajarkan; tiap varian dipindah ke titik nol supaya bisa disebar di web
PACKS = {"grass_medium_01", "celandine_01", "dandelion_01", "fern_02", "calathea_orbifolia_01"}

ONLY = set(filter(None, os.environ.get("ONLY", "").split(",")))  # contoh: ONLY=Sofa_01,ArmChair_01

for folder in sorted(glob.glob(os.path.join(RAW, "*/"))):
    name = os.path.basename(folder.rstrip("/"))
    if ONLY and name not in ONLY:
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glob.glob(folder + "*.gltf")[0])
    total = 0
    for o in list(bpy.context.scene.objects):
        if o.type != "MESH":
            continue
        tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if tris > MAX_TRIS:
            mod = o.modifiers.new("decimate", "DECIMATE")
            mod.ratio = MAX_TRIS / tris
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
            tris = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if name in PACKS:
            o.location.x = o.location.y = 0
        total += tris
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_image_format="WEBP", export_image_quality=82, export_yup=True, export_apply=True)
    print(f"## {name}: {total} tris, {os.path.getsize(path) / 1e6:.2f} MB")
