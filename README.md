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
| **Lima stasiun kamera** | The Salon, Lace & Print, Solids, The Lounge, The Garden, berpindah mulus dengan satu klik. |
| **Suasana cahaya** | Day, Sunset, Evening, atau Auto. Langit, matahari, dan lampu ruangan ikut berubah. |
| **Penanda "+"** | Klik penanda pada manekin untuk membuka jendela produk dengan putaran 360°. |
| **Katalog** | 15 mukena, dapat disaring menurut seri (Lace & Embroidery, Prints, Solids). Gambar katalog dirender dari model 3D yang sama. |
| **Penampil 3D** | Halaman tiap produk: putar dan perbesar model, **ganti warna atau motif**, pilih latar (Cream studio, Warm brown, Boutique room), dan nyalakan atau matikan perabotan. |
| **Your selection** | Mukena pilihan disimpan di browser (`localStorage`) dan ikut terkirim ke formulir kontak. |
| **Kain yang meyakinkan** | Material fisik dengan *sheen*, peta normal dan roughness untuk tenunan satin dan katun, renda tulle, dan bordir berlubang. |

<div align="center">

![Katalog](docs/img/koleksi.jpg)

</div>

## Koleksi

### Model wanita dengan lengan yang dipose

Lima mukena dikenakan pada model wanita ber-rig (MakeHuman/MPFB2). Kainnya dijahit dari pola datar lalu **dijatuhkan dengan
simulasi kain Blender**, sehingga lipatan dan rumbainya jatuh secara alami. Motifnya dibuat prosedural mengikuti foto rujukan.

![Mukena pada model wanita](docs/img/model-wanita.jpg)

*Kiri ke kanan: Sogan Batik, Grey Ribbon, Misty Blossom, Rose Ruffle, Lavender Ribbon.*

### Mukena dua potong pada manekin

Sepuluh pilihan lain: telekung selutut dan rok panjang dengan renda tulle, bordir berlubang, motif bunga, atau warna polos.

![Mukena dua potong](docs/img/model-manekin.jpg)

*Baris atas: Sage Lace, Khaki Eyelet, Taupe Blossom, Rose Garden, Violet Garden.
Baris bawah: Dove Grey, Ivory Cream, Deep Teal, Navy, Maroon.*

### Halaman produk

<table>
<tr>
<td><img src="docs/img/produk-batik.jpg" alt="Halaman produk Sogan Batik"></td>
<td><img src="docs/img/produk-lavender.jpg" alt="Halaman produk Lavender Ribbon"></td>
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
| Tekstur | Prosedural dengan **Pillow** dan **NumPy**: warna, normal, dan roughness |
| Gambar katalog | **Chrome tanpa jendela** memotret model 3D (`scripts/render-stills.mjs`) |
| Aset lingkungan | Model dan HDRI **Poly Haven** (CC0), diringankan dengan Blender |

### Cara kerja singkat

```
Blender + Python                    Next.js + three.js
─────────────────                   ──────────────────
pola kain datar ─┐
tubuh MakeHuman ─┼─► simulasi kain ─► .glb ─► public/models ─► butik 3D / penampil 3D
tekstur prosedural ┘                                  └────────► render-stills ─► katalog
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
lib/            boutique.ts (ruang 3D), mukena.ts (pemuat dan pengganti kain), stage.ts, props.ts,
                products.ts (data katalog), site.ts (kontak toko)
scripts/        skrip Blender dan Python pembuat model, tekstur, dan render-stills.mjs
public/         models/ (.glb), textures/, stills/ (gambar katalog), brand/
docs/           CATATAN-TEKNIS.md dan gambar README
```

## Data toko yang masih perlu diisi

- `lib/products.ts`: nama dan deskripsi produk hanya menggambarkan tampilan model 3D; ganti dengan data asli toko
  (nama, bahan, ukuran, harga).
- `lib/site.ts`: WhatsApp, email, Instagram, tautan Shopee, dan alamat **masih kosong**; halaman kontak menampilkannya apa adanya.

## Tim

Raynald · Ibrahim · Afarrel · Christian

## Kredit dan lisensi aset

- Model dan HDRI lingkungan: [Poly Haven](https://polyhaven.com), CC0 (daftar di `public/models/env/LICENSE.md`).
- Tubuh wanita: [MakeHuman](http://www.makehumancommunity.org) / MPFB2, aset CC0.
- Manekin: "Mannequin" oleh Bui Hi, [Sketchfab](https://sketchfab.com/3d-models/mannequin-151face1dce74147937d6a3b16b8217c), **CC-BY-4.0**.
- Desain situs terinspirasi butik virtual [88lab.eu/boutique](https://88lab.eu/boutique/).

## Penggunaan AI

Semua penggunaan AI dicatat di [AI_LOG.md](AI_LOG.md).
