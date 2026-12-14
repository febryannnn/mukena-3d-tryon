<div align="center">

# Nayyara · Mukena 3D Try-On

**Butik mukena virtual dalam 3D. Berjalan di dalam ruangan, putar mukena 360°, dan ganti warna langsung di browser.**

Dibuat untuk toko **mukena.nayyara** (Shopee) · Final Project Grafika Komputer

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![three.js](https://img.shields.io/badge/three.js-0.187-000000?logo=threedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Blender](https://img.shields.io/badge/Blender-5-E87D0D?logo=blender&logoColor=white)

![Butik virtual Nayyara](docs/img/boutique.jpg)

</div>

## Tentang aplikasi

Membeli mukena lewat marketplace berarti menilai kain dari foto datar. **Mukena 3D Try-On** memberi pembeli cara yang lebih dekat
dengan datang ke toko: masuk ke butik 3D, melihat mukena dipajang di atas manekin, lalu membukanya satu per satu untuk
diputar, diperbesar, dan dicoba dalam warna lain. Pilihan dikumpulkan di "Your selection" dan dikirim ke penjual lewat
formulir kontak.

Semuanya berjalan di browser (WebGL), tanpa plugin dan tanpa akun.

### Fitur

| | |
|---|---|
| **Tampak luar rumah** | Situs membuka di depan rumah modern dengan etalase mukena; klik pintu (atau *Enter the boutique*), pintu terbuka dan kamera berjalan masuk. |
| **Butik virtual** | Ruang 3D layar penuh: lantai marmer, tembok plester, tirai, lampu kristal, cermin lengkung yang memantulkan ruangan, ruang duduk, dan jendela yang menghadap taman dengan masjid. Berjalan dengan **WASD** dan seret untuk melihat sekitar. |
| **Lima stasiun kamera** | The Salon, The Prints, Plain & Print, The Lounge, The Garden, berpindah mulus dengan satu klik. |
| **Suasana cahaya** | Day, Sunset, Evening, atau Auto. Langit, matahari, dan lampu ruangan ikut berubah. |
| **Penanda "+"** | Klik penanda pada manekin untuk membuka jendela produk dengan putaran 360°. |
| **Katalog** | 30 mukena: lima motif asli toko (Bassamah, Chandani, Daniyah, Mazaya, Tazzana Polos), masing-masing enam warna, dan dapat disaring per motif. Gambar katalog dirender dari model 3D yang sama. |
| **Penampil 3D** | Halaman tiap produk: putar dan perbesar model, **ganti warna** (pilihan warnanya khusus motif itu), **ganti pose** (lima pose, berlaku untuk semua motif), pilih latar (Cream studio, Warm brown, Boutique room), dan nyalakan atau matikan perabotan. |
| **Your selection** | Mukena pilihan disimpan di browser (`localStorage`) dan ikut terkirim ke formulir kontak. |
| **Kain yang meyakinkan** | Material fisik dengan *sheen*, motif asli toko yang dibuat bersambung dan diulang seukuran kain sungguhan, jahitan hem dan lis wajah mengikuti pola datar kainnya. |

<div align="center">

![Katalog](docs/img/koleksi.jpg)

</div>

## Koleksi

Lima motif asli toko, masing-masing enam warna, jadi 30 pilihan, dan tiap pilihan bisa dilihat dalam lima pose.
Tiap pose adalah satu model wanita ber-rig (MakeHuman/MPFB2) yang kainnya dijahit dari pola datar lalu **dijatuhkan
dengan simulasi kain Blender**, sehingga lipatan dan rumbainya jatuh secara alami.

| Motif | Pose bawaan | Warna |
|---|---|---|
| **Bassamah** | One wing out | Original, Dusty Pink, Sage, Dusty Blue, Mocha, Navy |
| **Chandani** | Draped sleeve | Original, Lilac, Peach, Mint, Sky, Champagne |
| **Daniyah** | Hands together | Original, Black, Navy, Maroon, Emerald, Cream |
| **Mazaya** | Wings open | Original, Butter, Baby Blue, Terracotta, Olive, Burgundy |
| **Tazzana Polos** | Turning | Original, Black, Broken White, Maroon, Navy, Olive |

Kelima pose itu bisa dipakai motif mana pun: buka satu produk, lalu tekan **Wings open, Draped sleeve, Hands together,
Turning,** atau **One wing out**. Di katalog, tiap warna sudah difoto dengan pose yang berbeda, dan halaman produknya
terbuka pada pose yang sama dengan kartunya. Aksesori khas satu produk (rumbai Tazzana, pouch dan manset Daniyah, lis dan bros
Mazaya, kancing emas Chandani, resleting Bassamah) hanya ikut tampil pada pose bawaan motif pemiliknya.

Foto motifnya ada di `references/motif/`. Daftar motif, warna, dan ukuran kainnya ada di satu berkas,
[`lib/motifs.config.json`](lib/motifs.config.json), yang dibaca katalog web sekaligus pembuat teksturnya:

```bash
python3 scripts/make_motifs.py      # tulis ulang public/textures/motif/
```

![Mukena pada model wanita](docs/img/model-wanita.jpg)

### Halaman produk

<table>
<tr>
<td><img src="docs/img/produk-batik.jpg" alt="Halaman produk"></td>
<td><img src="docs/img/produk-lavender.jpg" alt="Halaman produk"></td>
</tr>
</table>

## Tech stack

| Lapisan | Teknologi |
|---|---|
| Kerangka web | **Next.js 16** (app router), **React 19**, **TypeScript 5** |
| Grafika 3D | **three.js 0.187** (WebGL): `GLTFLoader`, `MeshPhysicalMaterial` (*sheen*), PMREM + HDRI, `CubeCamera` untuk pantulan cermin, tone mapping Khronos PBR Neutral, bayangan PCF |
| Gaya | **Tailwind CSS 4** dan CSS kustom (`app/globals.css`); huruf *Libre Baskerville* dan *Plus Jakarta Sans* |
| Pembuatan model | **Blender 5** (mode tanpa tampilan, skrip Python): pola jahit → simulasi kain → ekspor `.glb` |
| Tubuh wanita | **MakeHuman / MPFB2** (aset CC0) |
| Tekstur | **Pillow** dan **NumPy**: foto motif toko diratakan cahayanya, dibuat bersambung, lalu diwarnai ulang per pilihan warna (`scripts/make_motifs.py`) |
| Gambar katalog | **Chrome tanpa jendela** memotret model 3D (`scripts/render-stills.mjs`) |
| Aset lingkungan | Model dan HDRI **Poly Haven** (CC0), diringankan dengan Blender |

### Cara kerja singkat

```
Blender + Python                    Next.js + three.js
─────────────────                   ──────────────────
pola kain datar ─┐
tubuh MakeHuman ─┼─► simulasi kain ─► .glb ─► public/models ─► butik 3D / penampil 3D
motif asli toko ───┘                                  └────────► render-stills ─► katalog
```

## Menjalankan

Prasyarat: Node.js 20 atau lebih baru.

```bash
npm install
npm run dev        # http://localhost:3000
```

Versi produksi:

```bash
npm run build
npm run start
```

Skrip Blender hanya diperlukan untuk **membuat ulang model**; situs berjalan dari berkas `.glb` yang sudah ada di
`public/models/`. Perintah dan penjelasan lengkapnya ada di [docs/CATATAN-TEKNIS.md](docs/CATATAN-TEKNIS.md).

## Struktur proyek

```
app/            halaman: / (butik), /produk, /produk/[id], /kontak
components/     Boutique, MukenaScene, TurnViewer, ProductGrid, ProductDetail, Selection, ContactForm
lib/            boutique.ts (ruang 3D), mukena.ts (pemuat model dan pemasang motif), stage.ts, props.ts,
                motifs.config.json (daftar motif dan warna), motifs.ts, products.ts (katalog), site.ts (kontak toko)
references/     motif/ (foto motif asli toko)
scripts/        skrip Blender dan Python pembuat model, make_motifs.py (tekstur motif), render-stills.mjs
public/         models/ (.glb), textures/motif/ (kain tiap warna), stills/ (gambar katalog), brand/
docs/           CATATAN-TEKNIS.md dan gambar README
```

## Data toko yang masih perlu diisi

- `lib/motifs.config.json`: nama motif dan warnanya sudah mengikuti produk asli; bahan, ukuran, dan harga belum ada.
  Deskripsi tiap motif (`tagline`, `details`) masih menggambarkan tampilan model 3D.
- `lib/site.ts`: WhatsApp, Instagram, dan tautan Shopee sudah terisi; **email dan alamat masih kosong** dan halaman kontak menampilkannya apa adanya.
- `lib/info.config.ts`: bahan, harga, ukuran, perawatan, dan FAQ dari halaman Shopee mukena.nayyara (dibaca 2026-12-14). Isian `source: "contoh"` belum dikonfirmasi toko (seri Daniyah, tinggi manekin bawaan).

## Tim

Raynald · Ibrahim · Afarrel · Christian

## Kredit dan lisensi aset

- Model dan HDRI lingkungan: [Poly Haven](https://polyhaven.com), CC0 (daftar di `public/models/env/LICENSE.md`).
- Tubuh wanita: [MakeHuman](http://www.makehumancommunity.org) / MPFB2, aset CC0.
- Manekin: "Mannequin" oleh Bui Hi, [Sketchfab](https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c), **CC-BY-4.0**. Model ini hanya ada di berkas desain lama `public/models/base_mukena*.glb` dan `generated-assets/`; web memakai model wanita MakeHuman (CC0). Kredit tetap dicantumkan selama berkas itu ikut dikirim.
- Desain situs terinspirasi butik virtual [88lab.eu/boutique](https://88lab.eu/boutique/).

## Penggunaan AI

Semua penggunaan AI dicatat di [AI_LOG.md](AI_LOG.md).
