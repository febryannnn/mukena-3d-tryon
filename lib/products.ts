import { MOTIFS, poseOf, type Colour, type Motif, productId } from "./motifs";

// Katalog: tiap motif asli toko hadir dalam beberapa warna, dan tiap pasangan motif + warna
// menjadi satu produk. Daftarnya dibentuk dari lib/motifs.config.json, jadi menambah atau
// mengganti warna cukup dilakukan di berkas itu (lalu jalankan scripts/make_motifs.py).

export type Product = {
  /** "<motif>-<warna>", misalnya "bassamah-sage" */
  id: string;
  motif: string;
  colour: string;
  /** nama warnanya saja, dipakai di kartu dan judul panel */
  name: string;
  /** nama lengkap untuk judul halaman dan pesan ke toko */
  fullName: string;
  /** nama motif; dipakai sebagai kelompok di filter katalog */
  series: string;
  finish: "Satin" | "Cotton";
  swatch: string;
  /** pose yang dipotret untuk kartu katalog, sekaligus pose awal halaman produk */
  pose: string;
  tagline: string;
  details: string[];
};

const toProduct = (m: Motif, c: Colour): Product => ({
  id: productId(m.id, c.id),
  motif: m.id,
  colour: c.id,
  name: c.label,
  fullName: `${m.label} ${c.label}`,
  series: m.label,
  finish: m.finish,
  swatch: c.swatch,
  pose: poseOf(productId(m.id, c.id)),
  tagline: m.tagline,
  details: m.details,
});

export const PRODUCTS: Product[] = MOTIFS.flatMap((m) => m.colours.map((c) => toProduct(m, c)));

export const SERIES = ["Semua", ...MOTIFS.map((m) => m.label)] as const;

export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);

/** semua warna dari motif yang sama, urut seperti di berkas data */
export const coloursOf = (id: string) => {
  const p = findProduct(id);
  return p ? PRODUCTS.filter((x) => x.motif === p.motif) : [];
};
