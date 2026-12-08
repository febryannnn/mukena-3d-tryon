// Data katalog. id harus sama dengan id kain di public/textures/variants.json.
// Nama dan deskripsi di bawah hanya menggambarkan tampilan model 3D; ganti dengan data asli toko
// (nama produk, bahan, ukuran, harga) bila sudah ada.

export type Product = {
  id: string;
  name: string;
  series: "Renda & Bordir" | "Motif" | "Polos";
  finish: "Satin" | "Katun";
  swatch: string;
  tagline: string;
  details: string[];
};

const polos = (id: string, name: string, swatch: string, warna: string): Product => ({
  id,
  name,
  series: "Polos",
  finish: "Katun",
  swatch,
  tagline: `Warna ${warna} yang tenang, dengan renda krem di ujungnya.`,
  details: ["Telekung dan rok warna senada", "Renda bergigi di hem", "Dua garis hias di atas renda"],
});

export const PRODUCTS: Product[] = [
  {
    id: "renda-sage", name: "Sage Renda", series: "Renda & Bordir", finish: "Satin",
    swatch: "linear-gradient(135deg, #b9c2c1 50%, #8e9998 50%)",
    tagline: "Satin abu-sage dengan renda tulle bunga dari dahi sampai hem.",
    details: ["Jalur renda di tengah depan", "Renda tulle di hem telekung dan rok", "Kilap satin lembut"],
  },
  {
    id: "bordir-khaki", name: "Khaki Bordir", series: "Renda & Bordir", finish: "Satin",
    swatch: "#8e897c",
    tagline: "Khaki berkilap halus dengan bordir berlubang bermotif bunga.",
    details: ["Bordir berlubang di hem", "Jalur bordir di tengah depan", "Telekung dan rok senada"],
  },
  {
    id: "pita-abu", name: "Pita Abu", series: "Motif", finish: "Katun",
    swatch: "radial-gradient(circle, #ffffff 0 26%, #8a90a0 30%)",
    tagline: "Abu kebiruan bertabur pita putih kecil.",
    details: ["Motif pita menyebar", "Renda bergigi sewarna kain", "Telekung dan rok bermotif"],
  },
  {
    id: "border-taupe", name: "Taupe Bunga", series: "Motif", finish: "Katun",
    swatch: "linear-gradient(#a2988b 55%, #7c6a6c 55%)",
    tagline: "Taupe polos yang mekar dengan border bunga ke arah hem.",
    details: ["Border bunga mengikuti lengkung hem", "Rok polos taupe", "Tanpa renda, jatuh bersih"],
  },
  {
    id: "floral-pink", name: "Bunga Pink", series: "Motif", finish: "Katun",
    swatch: "radial-gradient(circle at 35% 35%, #d9709f 0 22%, #f5e6ee 24%)",
    tagline: "Bunga kecil merah muda di atas dasar lembut.",
    details: ["Motif bunga menyeluruh", "Renda krem di hem", "Telekung dan rok senada"],
  },
  {
    id: "floral-ungu", name: "Bunga Ungu", series: "Motif", finish: "Katun",
    swatch: "radial-gradient(circle at 35% 35%, #9d8ad1 0 22%, #f7f5fa 24%)",
    tagline: "Bunga ungu mungil di dasar putih.",
    details: ["Motif bunga menyeluruh", "Renda krem di hem", "Telekung dan rok senada"],
  },
  polos("abu", "Abu Polos", "#b9bbc6", "abu"),
  polos("krem", "Krem Polos", "#ede3cc", "krem"),
  polos("hijau", "Hijau Teal", "#1a6b73", "hijau teal"),
  polos("navy", "Navy Polos", "#29386b", "biru navy"),
  polos("maroon", "Maroon Polos", "#732433", "maroon"),
];

export const SERIES = ["Semua", "Renda & Bordir", "Motif", "Polos"] as const;
export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);
