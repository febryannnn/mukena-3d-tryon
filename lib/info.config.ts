
export type Source = "mitra" | "contoh";
export type Range = readonly [number, number];

export type SeriesInfo = {
  source: Source;
  model: string;
  fabric: string;
  priceIdr?: number;
  sold?: string;
  halal?: "ada" | "belum";
  fitBB?: Range;
  fitTB?: Range;
  measurements?: string[];
  features: string[];
  note?: string;
};

// kunci = id motif di lib/motifs.config.json
export const SERIES_INFO: Record<string, SeriesInfo> = {
  chandani: {
    source: "mitra",
    model: "Terusan",
    fabric: "Rayon viscose premium, rayon valencia, dan rayon twill",
    priceIdr: 173000,
    sold: "1rb+",
    halal: "ada",
    fitBB: [45, 80],
    fitTB: [153, 165],
    measurements: ["Lingkar dada ±190 cm", "Panjang ±200 cm"],
    features: ["Model terusan praktis", "Ring/cincin di lengan", "Penutup dagu segitiga", "Finishing dahi rapi dan ikat kepala", "Jahitan halus dan nyaman"],
  },
  bassamah: {
    source: "mitra",
    model: "Terusan berlengan",
    fabric: "Rayon viscose premium",
    priceIdr: 198000,
    sold: "385",
    halal: "belum",
    fitBB: [45, 100],
    fitTB: [150, 170],
    measurements: ["Panjang mukena >130 cm", "Lingkar dada >180 cm", "Panjang lengan >50 cm", "Lingkar ketiak >44 cm", "Panjang rok >120 cm"],
    features: ["Finishing dahi jahit rapi", "Tali ikat di bagian kepala", "Penutup dagu", "Cincin lengan", "Ukuran 1 size", "Gratis tas mukena"],
  },
  mazaya: {
    source: "mitra",
    model: "Setelan",
    fabric: "Rayon viscose premium",
    priceIdr: 208000,
    sold: "65",
    halal: "ada",
    fitBB: [45, 95],
    fitTB: [150, 170],
    measurements: ["Atasan: panjang depan 115 cm, belakang 140 cm", "Rok: panjang 120–123 cm, lebar ±75 x 2 cm"],
    features: ["Finishing karet di bagian dahi", "Ikat tali di belakang kepala", "Ukuran all size", "Gratis tas mukena"],
    note: "Halaman Shopee menulis tinggi badan \"1503–170 cm\"; dibaca sebagai 150–170 cm, perlu dikonfirmasi toko.",
  },
  tazzana: {
    source: "mitra",
    model: "Setelan polos",
    fabric: "Rayon twill premium",
    priceIdr: 203000,
    sold: "441",
    fitBB: [45, 95],
    fitTB: [150, 170],
    measurements: ["Atasan: panjang depan 115 cm, belakang 140 cm", "Rok: panjang 120–123 cm, lebar ±75 x 2 cm"],
    features: ["Finishing karet di bagian dahi", "Ikat karet di belakang kepala", "Ukuran all size", "Gratis tas mukena"],
  },
  daniyah: {
    source: "contoh",
    model: "Setelan",
    fabric: "Rayon premium",
    features: [],
    note: "Di Shopee seri Daniyah hanya tersedia untuk anak (usia 4–13 tahun). Data versi dewasa belum ada, perlu dikonfirmasi toko.",
  },
};

export const infoOf = (motifId: string): SeriesInfo | undefined => SERIES_INFO[motifId];

/** berlaku untuk semua seri */
export const SHOP = {
  colourNote: "Warna bisa sedikit berbeda karena pencahayaan layar.",
  care: ["Cuci dengan air dingin atau suhu normal", "Jangan direndam terlalu lama", "Hindari pemerasan keras dan mesin pengering", "Jemur di tempat teduh, hindari matahari langsung", "Setrika dengan suhu sedang saat kain sedikit lembap"],
  qualities: ["Adem", "Ringan", "Nyaman dipakai", "Tidak nerawang"],
  shipsFrom: "Kab. Sidoarjo",
  orderNote: "Bisa langsung diorder 24 jam tanpa konfirmasi stok.",
  shopeeUrl: "https://shopee.co.id/mukena.nayyara",
};

export const HEIGHT_OPTIONS = [150, 160, 170] as const;
export const MANNEQUIN_HEIGHT_CM = 160;
export const heightScale = (cm: number) => cm / MANNEQUIN_HEIGHT_CM;

export type Fit = "fits" | "outside" | "unknown";
export function fitFor(info: SeriesInfo | undefined, heightCm: number): Fit {
  if (!info?.fitTB) return "unknown";
  return heightCm >= info.fitTB[0] && heightCm <= info.fitTB[1] ? "fits" : "outside";
}

export const formatIdr = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

export type Faq = { q: string; a: string; source: Source };
export const FAQ: Faq[] = [
  { q: "Ukurannya muat untuk saya?", a: "Semua seri all size. Berat badan sekitar 45–100 kg dan tinggi badan sekitar 150–170 cm, tergantung seri; lihat bagian Size & fit di tiap produk.", source: "mitra" },
  { q: "Warnanya sama dengan foto?", a: SHOP.colourNote, source: "mitra" },
  { q: "Bahannya panas atau tembus?", a: "Toko menyebut bahannya adem, ringan, nyaman dipakai, dan tidak nerawang.", source: "mitra" },
  { q: "Bagaimana cara merawatnya?", a: `${SHOP.care.join(". ")}.`, source: "mitra" },
  { q: "Apakah dapat tas mukena?", a: "Seri Bassamah, Mazaya, dan Tazzana mendapat tas mukena gratis menurut halaman produknya.", source: "mitra" },
  { q: "Dikirim dari mana dan apakah stoknya ada?", a: `Dikirim dari ${SHOP.shipsFrom}. ${SHOP.orderNote}`, source: "mitra" },
];
