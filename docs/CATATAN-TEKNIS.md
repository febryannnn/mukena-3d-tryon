# Catatan teknis: model, skrip Blender, dan isi situs

Dokumen ini berisi catatan rinci yang sebelumnya ada di README (isinya tidak diubah). Ringkasan proyek ada di [README](../README.md).

Konfigurator mukena interaktif berbasis Three.js/WebGL untuk toko mukena.nayyara (Shopee).
Final Project Grafika Komputer: Raynald, Ibrahim, Afarrel, Christian.

## Menjalankan

```bash
npm install
npm run dev   # http://localhost:3000
```

## Struktur situs

Katalog tiga bagian (Next.js app router):

| Rute | Isi | File utama |
|---|---|---|
| `/` | Home: butik virtual 3D layar penuh (lantai marmer, aksen emas, jendela lengkung ke halaman masjid). Lima manekin bermukena dengan penanda "+", jendela produk dengan putaran 360°, lima stasiun kamera, suasana Pagi/Senja/Malam/Auto. Interior: lantai marmer dan tembok plester bertekstur PBR, tirai beludru, cermin lengkung yang memantulkan ruang (peta kubus), lampu kristal, ruang duduk (sofa, kursi, karpet), rak gantung dan lemari mukena terlipat, konsol berhias, jalan dengan WASD dan seret | `components/Boutique.tsx`, `lib/boutique.ts`, `lib/mosque.ts`, `components/TurnViewer.tsx`, `components/ProductInfo.tsx` |
| `/produk` | Katalog dengan saringan; gambar diam dari model 3D (`public/stills`) | `components/ProductGrid.tsx` |
| `/produk/[id]` | Penampil 3D (latar, perabotan, ganti warna) + keterangan | `components/ProductDetail.tsx`, `components/MukenaScene.tsx` |
| `/kontak` | Contact Us dan formulir pertanyaan | `components/ContactForm.tsx` |

Gaya situs ada di `app/globals.css` (krem gading, tinta cokelat, aksen emas), terinspirasi butik virtual 88lab.eu/boutique; huruf Libre Baskerville (judul) dan Plus Jakarta Sans (teks). "Pilihan Anda" (`components/Selection.tsx`) menyimpan mukena pilihan di localStorage dan mengirimnya ke formulir kontak.
Gambar katalog dibuat ulang dengan `node scripts/render-stills.mjs http://localhost:3000` saat server berjalan,
lalu mulai ulang server produksi supaya berkas barunya terbaca.

- `lib/mukena.ts`: memuat model dan mengganti kain (dipakai hero, penampil, dan gambar katalog)
- `lib/stage.ts`, `lib/props.ts`: panggung, pencahayaan, perabotan
- `lib/envAssets.ts`, `public/models/env/`: model Poly Haven (CC0) untuk taman dan butik; daftar dan lisensi di
  `public/models/env/LICENSE.md`. Unduhan aslinya (`generated-assets/polyhaven/raw/`, tidak di-commit) diringankan dengan
  `Blender -b --factory-startup --python scripts/prep_polyhaven.py`
- `lib/products.ts`: nama dan deskripsi produk (ganti dengan data asli toko)
- `lib/site.ts`: **kontak toko, masih kosong** (WhatsApp, email, Instagram, tautan Shopee, alamat)
- Halaman sebelum jadi katalog: `generated-assets/experiments/before_catalog/`

## Mukena pada model wanita (lengan bisa dipose)

`public/models/wanita-batik.glb` ("Sogan Batik") dan `wanita-pita.glb` ("Grey Ribbon") memakai tubuh wanita ber-rig dari
MakeHuman/MPFB2 (hasil model CC0), bukan manekin lama. Telekung dijahit dari pola datar lalu dijatuhkan dengan simulasi
kain Blender; motifnya dibuat prosedural meniru foto rujukan. `base_mukena.glb` tidak dipakai maupun diubah.

Membuat ulang (perlu add-on MPFB2 dan `makehuman_system_assets_cc0.zip` di `generated-assets/makehuman/`):

```bash
python3 scripts/mukena_textures.py
```

```bash
BLENDER_USER_RESOURCES="$PWD/generated-assets/makehuman/blender_user" /Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/build_mukena_human.py -- batik pita
```

Pose lengan diatur di `POSES` pada `scripts/build_mukena_human.py`.

Tiga pose tambahan (`wanita-taupe.glb`, `wanita-rose.glb`, `wanita-lavender.glb`):

```bash
python3 scripts/mukena_textures_pose.py
BLENDER_USER_RESOURCES="$PWD/generated-assets/makehuman/blender_user" \
  /Applications/Blender.app/Contents/MacOS/Blender -b --python scripts/build_mukena_pose.py -- taupe rose lavender
```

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
