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

## Varian warna dan motif

`python3 scripts/make_variants.py` membuat salinan `public/models/mukena.glb` dengan tekstur `mat_kain` yang berbeda (bentuk model sama, tanpa Blender):

| File | Tampilan |
|---|---|
| `mukena.glb`, `mukena-abu.glb` | polos abu (bawaan) |
| `mukena-hijau.glb` | polos hijau teal |
| `mukena-navy.glb` | polos biru navy |
| `mukena-maroon.glb` | polos maroon |
| `mukena-krem.glb` | polos krem |
| `mukena-floral-pink.glb` | bunga pink |
| `mukena-floral-ungu.glb` | bunga ungu kecil di dasar putih |

Gambar teksturnya juga disimpan terpisah di `public/textures/<nama>.png`, supaya fitur ganti motif di web bisa menukar tekstur tanpa memuat GLB baru.

**Pemilih di web:** `MukenaScene.tsx` memuat satu `mukena.glb`, lalu tombol di bawah layar menukar tekstur material `mat_kain` dengan `public/textures/<id>.png`. Bentuk tidak dimuat ulang, jadi `mukena-<nama>.glb` di atas hanya untuk dilihat di Blender atau penampil GLB lain.
