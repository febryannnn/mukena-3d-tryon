# Mukena 3D Try-On

Konfigurator mukena interaktif berbasis Three.js/WebGL untuk toko mukena.nayyara (Shopee).
Final Project Grafika Komputer: Raynald, Ibrahim, Afarrel, Christian.

## Menjalankan

```bash
npm install
npm run dev   # http://localhost:3000
```

## Struktur

- `components/MukenaScene.tsx`: scene, kamera, renderer, lampu, OrbitControls, dan pemilih warna/motif kain (client component)
- `lib/placeholder.ts`: mannequin + mukena placeholder dari primitif
- `lib/loadModel.ts`: pemuat `.glb` (dipakai minggu 2)
- `public/models/`: tempat aset `.glb` final

## Status

- [x] Minggu 1: scene dasar, kamera, OrbitControls, pencahayaan dan bayangan dasar, model placeholder
- [ ] Minggu 2: model final, ganti motif/warna, preset cahaya
- [ ] Minggu 3: hotspot, UI responsif, deploy, uji mitra

## Penggunaan AI

Semua penggunaan AI dicatat di `AI_LOG.md`.

## Model 3D

`public/models/mukena.glb` dibuat oleh `scripts/build_model.py` (Blender 5, mode tanpa tampilan):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/build_model.py
```

Mannequin berasal dari model Sketchfab di `assets-src/mannequin/` (rambut, sepatu, morph target, dan animasi dibuang, tangan diturunkan).
Mukena dua potong dibuat prosedural mengikuti bentuk badan, lengkap dengan UV. Node di `.glb`: `mannequin` (1,70 m, kaki di z = 0), `mukena_telekung` (kerudung + jubah A-line, bukaan wajah, lipit di hem), `mukena_rok` (A-line sampai lantai), `mukena_renda` (renda, dua garis, tali kerudung). Kain (telekung dan rok) memakai material `mat_kain` dengan tekstur `public/textures/kain-abu.png`; ganti teksturnya untuk fitur ganti motif (`floral-pink.png` tersedia sebagai contoh). Tanpa Draco.

**Kredit (CC-BY-4.0):** "Mannequin" oleh Bui Hi, https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c

## Warna, motif, dan trim

**Desain yang disetujui: `public/models/base_mukena.glb` (+ `base_mukena-bordir.glb`) dan `generated-assets/mukena/base_mukena.blend`.** Ketiganya read-only dan jangan diubah; hash-nya ada di `public/models/base_mukena.sha256`. Skripnya: `generated-assets/mukena/build_model_base_approved.py` (read-only), sama dengan `scripts/build_model.py`.

Membuat ulang model utama (hanya bila perlu):

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python scripts/build_model.py
cp public/models/mukena.glb public/models/pose-base.glb && cp public/models/mukena-bordir.glb public/models/pose-base-bordir.glb
python3 scripts/make_variants.py
```

**Bereksperimen (pose baru, bentuk baru, dll.) selalu lewat salinan:**

```bash
scripts/experiment.sh nama-percobaan
```

Perintah ini membuat `generated-assets/experiments/nama-percobaan/` berisi salinan skrip yang menulis semua hasilnya ke folder itu saja. `base_mukena.glb`, `scripts/build_model.py`, dan web tidak tersentuh. Percobaan pose sebelumnya (terentang, setengah terentang, mengembang) disimpan di `generated-assets/experiments/poses/`.

1. `build_model.py` membuat bentuk, lalu **membentangkan kain seperti pola jahit** (UV dalam meter, jahitan di tengah belakang) dan menulis ukurannya ke `public/textures/uv_info.json`. Bordir berlubang diekspor terpisah ke `public/models/mukena-bordir.glb`.
2. `make_variants.py` menggambar tekstur, menulis `public/textures/variants.json` (daftar pilihan yang dibaca web), mengganti tekstur bawaan `mukena.glb` dengan pilihan pertama, dan membuat salinan `mukena-<id>.glb` untuk dibuka di Blender.

Node di `mukena.glb`: `mannequin`, `mukena_telekung`, `mukena_rok`, `mukena_renda` (renda hem), `mukena_garis` (dua garis hem), `mukena_tali` (tali kerudung). Telekung dan rok memakai `mat_kain`; di web rok diberi salinan material supaya motifnya bisa berbeda.

Pilihan di web (urutan di `variants.json`):

| Pilihan | Kain | Rok | Trim |
|---|---|---|---|
| Renda sage (bawaan) | satin abu-sage | sama | renda tulle bermotif bunga di hem, jalur tengah depan, dahi, hem rok |
| Pita abu | abu kebiruan, pita putih tersebar | sama | renda bergigi warna kain |
| Border bunga | taupe, rumpun bunga mengikuti hem | taupe polos | tanpa renda |
| Bordir khaki | khaki satin | sama | bordir berlubang di posisi yang sama dengan renda sage |
| Abu, Hijau, Navy, Maroon, Krem, Bunga pink, Bunga ungu | polos / motif berulang | sama | renda krem, dua garis, tali |

Untuk motif sendiri: taruh gambar di `public/textures/`, lalu tambahkan entri di daftar `VARIANTS` pada `scripts/make_variants.py` (jenis "tile" untuk ubin berulang dengan ukuran `tile` dalam meter, atau gambar penuh seukuran `tex_w_m` x `tex_h_m` dari `uv_info.json`).

## Pencahayaan dan latar (web)

`lib/stage.ts` + `components/MukenaScene.tsx`: kamera lensa panjang (FOV 30), tone mapping Khronos PBR Neutral, environment softbox (`createStudioEnvironment`, kilap satin memantulkan kotak cahaya), rig tiga titik (key hangat kiri-depan yang membentuk bayangan, fill kanan, rim belakang-kanan), vinyet halus, dan tiga latar yang bisa dipilih: **Studio krem** (cyclorama), **Cokelat hangat** (dinding cokelat dengan kolam cahaya, seperti foto referensi) dan **Ruang butik** (lantai kayu, dinding terrazzo, panel walnut; tekstur dibuat prosedural di kanvas). Kain memakai `MeshPhysicalMaterial` dengan `sheen`: satin (kekasaran < 0,5) berkilau lembut, katun lebih kusam. Salinan sebelum perubahan: `generated-assets/experiments/MukenaScene_before_lighting.tsx`.

**Logo dan ruang:** `public/brand/nayyara-logo.png` (dipotong dari gambar logo, diperbesar 4x) dipakai di header halaman dan di papan pada tembok belakang dan depan ruang butik. Ruang butik sekarang tertutup: empat tembok terrazzo (9,6 x 9,6 m), plafon, dan panel walnut di tiap tembok; jarak kamera dibatasi 4,3 m supaya tetap di dalam ruangan. Untuk logo yang lebih tajam, ganti file itu dengan versi resolusi tinggi (nama sama).

**Tekstur kain (PBR):** selain gambar warna, tiap kain punya peta **normal** (relief tenunan dan kerutan halus) dan **roughness** (kilap berbeda per titik), dibuat prosedural oleh `scripts/make_variants.py` (`fabric_maps`): `fabric-satin-n/r.png` untuk kain kekasaran < 0,5 (lusi panjang, kilap bergaris searah benang) dan `fabric-cotton-n/r.png` untuk lainnya (tenun polos berbulu, kusam). Ubinnya 39,4 cm dan diulang sesuai ukuran nyata (UV kain dalam meter). Renda tulle dan bordir punya normal dari bentuknya (`renda-tulle-n.png`, `bordir-n.png`). Kekuatan relief per jenis kain diatur di `"scale"` pada `variants.json`. Untuk memakai set PBR asli (mis. dari Poly Haven/ambientCG), timpa file `fabric-<jenis>-n.png` dan `-r.png` dengan nama yang sama.

**Perabotan dan hiasan:** `lib/props.ts` membuat semuanya dari bentuk dasar (tanpa model unduhan): bunga organza raksasa dengan pusat manik kuning (tembok belakang, kanan panel kayu), bangku bouclé, sajadah hijau berbingkai emas (kanvas), tanaman zaitun dalam pot, meja kecil dengan vas pampas, cermin lengkung, dan meja display dengan tumpukan mukena terlipat. Ruang butik memakai semuanya; Studio krem dan Cokelat hangat hanya memakai perabot lepas (bangku, sajadah, tanaman, meja kecil). Tombol **Perabotan** di web menyalakan atau mematikannya untuk foto yang bersih.
