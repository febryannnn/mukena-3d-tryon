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
| `/produk` | Katalog 30 produk (5 motif x 6 warna) dengan saringan per motif; gambar diam dari model 3D (`public/stills`) | `components/ProductGrid.tsx` |
| `/produk/[id]` | Penampil 3D (latar, perabotan, ganti warna) + keterangan | `components/ProductDetail.tsx`, `components/MukenaScene.tsx` |
| `/kontak` | Contact Us dan formulir pertanyaan | `components/ContactForm.tsx` |

Gaya situs ada di `app/globals.css` (krem gading, tinta cokelat, aksen emas), terinspirasi butik virtual 88lab.eu/boutique; huruf Libre Baskerville (judul) dan Plus Jakarta Sans (teks). "Pilihan Anda" (`components/Selection.tsx`) menyimpan mukena pilihan di localStorage dan mengirimnya ke formulir kontak.
Gambar katalog dibuat ulang dengan `node scripts/render-stills.mjs http://localhost:3000` saat server berjalan,
lalu mulai ulang server produksi supaya berkas barunya terbaca.

- `lib/mukena.ts`: memuat model tiap motif dan memasang tekstur warnanya (dipakai butik, penampil, dan gambar katalog)
- `lib/stage.ts`, `lib/props.ts`: panggung, pencahayaan, perabotan
- `lib/envAssets.ts`, `public/models/env/`: model Poly Haven (CC0) untuk taman dan butik; daftar dan lisensi di
  `public/models/env/LICENSE.md`. Unduhan aslinya (`generated-assets/polyhaven/raw/`, tidak di-commit) diringankan dengan
  `Blender -b --factory-startup --python scripts/prep_polyhaven.py`
- `lib/motifs.config.json`: satu-satunya daftar motif, warna, bentuk, dan ukuran kain; dibaca `lib/motifs.ts` (katalog) dan `scripts/make_motifs.py` (tekstur)
- `lib/products.ts`: katalog dibentuk dari berkas itu; bahan, ukuran, dan harga belum ada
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
- [x] Minggu 2: model final (lima mukena pada model wanita), ganti warna, preset cahaya (Day/Sunset/Evening/Auto)
- [x] Minggu 3: hotspot (penanda "+"), UI responsif
- [x] Motif asli toko: lima motif (Bassamah, Chandani, Daniyah, Mazaya, Tazzana Polos) menggantikan motif contoh
- [ ] Deploy dan uji mitra
- [ ] Data toko: kontak di `lib/site.ts`, lalu bahan, ukuran, dan harga

## Penggunaan AI

Semua penggunaan AI dicatat di `AI_LOG.md`.

## Model 3D

Lima model wanita ber-rig (`public/models/wanita-*.glb`) adalah satu-satunya model mukena yang dipakai situs. Manekin
lama (`mukena.glb`, `pose-*.glb`, `mukena-<id>.glb`) beserta teksturnya sudah dihapus pada 2026-12-13, begitu pula
`scripts/make_variants.py` dan `public/textures/variants.json`. Riwayatnya masih ada di git, dan `scripts/build_model.py`
tetap disimpan sebagai catatan cara manekin itu dibuat.

**Desain yang disetujui: `public/models/base_mukena.glb` (+ `base_mukena-bordir.glb`) dan `generated-assets/mukena/base_mukena.blend`.**
Ketiganya read-only dan jangan diubah; hash-nya ada di `public/models/base_mukena.sha256`. Skripnya:
`generated-assets/mukena/build_model_base_approved.py` (read-only), sama dengan `scripts/build_model.py`.

**Bereksperimen (pose baru, bentuk baru, dll.) selalu lewat salinan:**

```bash
scripts/experiment.sh nama-percobaan
```

Perintah ini membuat `generated-assets/experiments/nama-percobaan/` berisi salinan skrip yang menulis semua hasilnya ke
folder itu saja. `base_mukena.glb`, `scripts/build_model.py`, dan web tidak tersentuh.

**Kredit (CC-BY-4.0):** "Mannequin" oleh Bui Hi, https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c

## Motif asli toko

Foto kain dari toko ada di `references/motif/`. Daftar motif, warna, bentuk mukena, dan ukuran kainnya ada di
`lib/motifs.config.json`; berkas itu dibaca dua pihak sekaligus, jadi mengubahnya mengubah katalog web dan teksturnya:

```bash
python3 scripts/make_motifs.py      # tulis ulang public/textures/motif/ (hanya butuh numpy dan Pillow)
```

Tiap motif: foto diratakan cahayanya, dibuat **bersambung** (tepi yang bertemu dibaurkan), lalu diulang seukuran kain
sungguhan. Lembar kainnya sengaja polos tanpa jahitan supaya **satu motif bisa dipakai di semua pose**: telekung memakai
pola datar 2048 px = 2,5 m (sama persis dengan UV jaring kain tiap bentuk), dan rok berisi tepat 2 x 2 ubin motif
sehingga web tinggal mengatur pengulangannya sesuai ukuran rok tiap bentuk.

Yang khas per bentuk hanya potongan tepi bergelombang, dan itu disimpan sekali sebagai topeng alfa
`shape-<bentuk>.webp` (dipakai sebagai `alphaMap`). Bentuk hemnya diambil dari `scripts/pattern.py`, jadi tekstur dan
jaring kain tidak pernah bergeser.

| Motif | Pose bawaan | Model 3D | Warna |
|---|---|---|---|
| Bassamah | `lavender` | `wanita-lavender.glb` | Original, Dusty Pink, Sage, Dusty Blue, Mocha, Navy |
| Chandani | `taupe` | `wanita-taupe.glb` | Original, Lilac, Peach, Mint, Sky, Champagne |
| Daniyah | `pita` | `wanita-pita.glb` | Original, Black, Navy, Maroon, Emerald, Cream |
| Mazaya | `batik` | `wanita-batik.glb` | Original, Butter, Baby Blue, Terracotta, Olive, Burgundy |
| Tazzana Polos | `rose` | `wanita-rose.glb` | Original, Black, Broken White, Maroon, Navy, Olive |

## Pose

Kelima bentuk di atas sekaligus menjadi pilihan pose: tiap produk bisa dilihat dalam pose mana pun
(`batik` Wings open, `taupe` Draped sleeve, `pita` Hands together, `rose` Turning, `lavender` One wing out).
Daftarnya ada di `shapes` pada `lib/motifs.config.json`:

- `fabric`: nama bahan di model 3D -> [bagian tekstur, ukuran kain dalam meter]. Ukuran itu dibagi lebar dua ubin motif
  untuk mendapat `repeat` tekstur, jadi motif selalu seukuran aslinya di bentuk mana pun.
- `cut`: tepinya dipotong lewat `shape-<id>.webp`.
- `only`: nama **node** di `.glb` yang hanya tampil bila motifnya pemilik pose itu (rumbai, pouch, manset, lis, bros,
  kancing, resleting). Nama diambil dari node, bukan mesh, dan titik dibuang saat dibandingkan karena GLTFLoader
  mengubah `Cube.001` menjadi `Cube001`.

Pemilih posenya ada di `components/ProductInfo.tsx`, dipakai halaman produk dan jendela produk di butik.

Pose kartu katalog dihitung `poseOf` di `lib/motifs.ts`: warna pertama memakai pose bawaan motifnya, warna berikutnya
bergeser satu pose, jadi satu motif tidak tampil sebagai enam kartu serupa. `scripts/render-stills.mjs` memakai aturan
yang sama saat memotret, dan halaman produk terbuka pada pose kartunya.

Cara warna dibuat (`mode` di berkas data): `keep` memakai warna asli foto, `recolor` mengganti warna dasar sekaligus
warna bunga (daun dibiarkan hijau), `ground` hanya mengganti warna dasarnya (bunga tetap warna-warni), dan `solid`
menggambar kain polos bertenun halus.

Di web, `lib/mukena.ts` memuat satu model per motif lalu menukar teksturnya saat warna diganti; berpindah warna di dalam
satu motif tidak mengunduh model lagi. Bahan polos (lis, jahitan, tali, rumbai, lapisan) ikut diwarnai dari `accent`.

Menambah warna: tambahkan satu entri di `colours` pada `lib/motifs.config.json`, jalankan `scripts/make_motifs.py`, lalu
foto ulang katalognya dengan `scripts/render-stills.mjs`. Menambah motif baru perlu satu bentuk mukena (model wanita)
yang dipakai, dan entri `shape` yang sudah ada di `scripts/pattern.py`.

## Pencahayaan dan latar (web)

`lib/stage.ts` + `components/MukenaScene.tsx`: kamera lensa panjang (FOV 30), tone mapping Khronos PBR Neutral, environment softbox (`createStudioEnvironment`, kilap satin memantulkan kotak cahaya), rig tiga titik (key hangat kiri-depan yang membentuk bayangan, fill kanan, rim belakang-kanan), vinyet halus, dan tiga latar yang bisa dipilih: **Studio krem** (cyclorama), **Cokelat hangat** (dinding cokelat dengan kolam cahaya, seperti foto referensi) dan **Ruang butik** (lantai kayu, dinding terrazzo, panel walnut; tekstur dibuat prosedural di kanvas). Kain memakai `MeshPhysicalMaterial` dengan `sheen`: satin (kekasaran < 0,5) berkilau lembut, katun lebih kusam. Salinan sebelum perubahan: `generated-assets/experiments/MukenaScene_before_lighting.tsx`.

**Logo dan ruang:** `public/brand/nayyara-logo.png` (dipotong dari gambar logo, diperbesar 4x) dipakai di header halaman dan di papan pada tembok belakang dan depan ruang butik. Ruang butik sekarang tertutup: empat tembok terrazzo (9,6 x 9,6 m), plafon, dan panel walnut di tiap tembok; jarak kamera dibatasi 4,3 m supaya tetap di dalam ruangan. Untuk logo yang lebih tajam, ganti file itu dengan versi resolusi tinggi (nama sama).

**Tekstur kain:** kain pada model wanita memakai gambar warna saja; kesan bahannya datang dari `MeshPhysicalMaterial` (`sheen`, `clearcoat`, dan kekasaran per motif lewat `finishFabric` di `lib/stage.ts`). Peta normal dan roughness prosedural yang dulu dipakai manekin (`fabric-satin-*`, `fabric-cotton-*`) ikut dihapus bersama manekinnya.

**Perabotan dan hiasan:** `lib/props.ts` membuat semuanya dari bentuk dasar (tanpa model unduhan): bunga organza raksasa dengan pusat manik kuning (tembok belakang, kanan panel kayu), bangku bouclé, sajadah hijau berbingkai emas (kanvas), tanaman zaitun dalam pot, meja kecil dengan vas pampas, cermin lengkung, dan meja display dengan tumpukan mukena terlipat. Ruang butik memakai semuanya; Studio krem dan Cokelat hangat hanya memakai perabot lepas (bangku, sajadah, tanaman, meja kecil). Tombol **Perabotan** di web menyalakan atau mematikannya untuk foto yang bersih.
