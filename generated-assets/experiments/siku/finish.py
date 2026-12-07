"""Siapkan hasil percobaan siku untuk web, tanpa menjalankan make_variants.py penuh (yang menulis ulang semua aset).
    python3 generated-assets/experiments/siku/finish.py terentang [pose lain...]
Untuk tiap pose: gambar border-taupe-<pose>.jpg dari uv_info pose ini, ganti tekstur bawaan GLB dengan pilihan kain
pertama (sama seperti make_variants.py), lalu salin GLB + bordir + tekstur ke public/.
"""
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "../../.."))
sys.path.insert(0, os.path.join(ROOT, "scripts"))
import make_variants as mv  # noqa: E402

PUB_M, PUB_T = os.path.join(ROOT, "public/models"), os.path.join(ROOT, "public/textures")
v0 = mv.VARIANTS[0]
for pose in sys.argv[1:]:
    info = json.load(open(os.path.join(HERE, f"textures/uv_info-{pose}.json")))
    for v in mv.VARIANTS:  # tekstur yang bergantung pose (pola kain berubah bila lengan berubah)
        for part in ("kain", "rok"):
            spec = v[part]
            if spec != "kain" and "{pose}" in spec["file"]:
                path = os.path.join(HERE, "textures", spec["file"].format(pose=pose))
                mv.save_image(spec["make"](info), path)
                print("tekstur", os.path.basename(path))
    src = os.path.join(HERE, "textures" if "{pose}" in v0["kain"]["file"] else PUB_T, v0["kain"]["file"].format(pose=pose))
    glb = os.path.join(HERE, f"models/pose-{pose}.glb")
    j, views = mv.read_glb(glb)
    img_i, mat = mv.kain_image_index(j)
    views[j["images"][img_i]["bufferView"]] = open(src, "rb").read()
    j["images"][img_i]["mimeType"] = "image/jpeg" if src.endswith(".jpg") else "image/png"
    j["images"][img_i]["name"] = v0["id"]
    tinfo = mat["pbrMetallicRoughness"]["baseColorTexture"]
    tinfo.pop("extensions", None)
    if v0["kain"].get("tile"):
        t = v0["kain"]["tile"]
        tinfo.setdefault("extensions", {})["KHR_texture_transform"] = {"scale": [mv.TEX_W_M / t, mv.TEX_H_M / t]}
        if "KHR_texture_transform" not in j.setdefault("extensionsUsed", []):
            j["extensionsUsed"].append("KHR_texture_transform")
    mv.write_glb(glb, j, views)
    for f in (f"pose-{pose}.glb", f"pose-{pose}-bordir.glb"):
        shutil.copy2(os.path.join(HERE, "models", f), PUB_M)
    for f in os.listdir(os.path.join(HERE, "textures")):
        if f.endswith(f"-{pose}.jpg") or f.endswith(f"-{pose}.png"):
            shutil.copy2(os.path.join(HERE, "textures", f), PUB_T)
    print(pose, "->", f"public/models/pose-{pose}.glb", round(os.path.getsize(glb) / 1e6, 2), "MB")
