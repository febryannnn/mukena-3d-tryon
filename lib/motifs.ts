import config from "./motifs.config.json";

// Motif asli toko dan warna-warnanya. Satu sumber data: lib/motifs.config.json,
// yang juga dibaca scripts/make_motifs.py saat membuat teksturnya.

export type Colour = {
  id: string;
  label: string;
  /** cara tekstur dibuat; hanya dipakai scripts/make_motifs.py */
  mode: string;
  /** warna dasar kain */
  ground: string;
  /** warna jahitan, lis wajah, dan bagian pelengkap (tali, rumbai, kancing kain) */
  accent: string;
  /** warna bulatan pilihan di web */
  swatch: string;
};

export type Shape = {
  id: string;
  label: string;
  /** model 3D di public/models */
  model: string;
  /** nama bahan -> [bagian tekstur, ukuran kain dalam meter (null = tekstur menutup penuh)] */
  fabric: Record<string, [Part, [number, number] | null]>;
  /** tepinya dipotong lewat topeng alfa shape-<id>.webp */
  cut?: boolean;
  /** mesh yang hanya tampil bila motifnya pemilik bentuk ini (rumbai, pouch, lis, kancing) */
  only?: string[];
};

export type Motif = {
  id: string;
  label: string;
  /** bentuk bawaan motif ini; motif tetap bisa dilihat di semua bentuk lain */
  shape: string;
  /** kain polos atau bermotif */
  kind: string;
  /** punya kain kecil tersendiri (manset dan pouch) */
  kain?: boolean;
  /** lebar satu ubin motif dalam meter; dipakai menghitung pengulangan kain rok */
  motif_m: number;
  rough: number;
  finish: "Satin" | "Cotton";
  tagline: string;
  details: string[];
  colours: Colour[];
};

export type Part = "telekung" | "rok" | "kain";

export const MOTIFS = config.motifs as Motif[];
export const SHAPES = config.shapes as unknown as Shape[];
export const DEFAULT_MOTIF = MOTIFS[0];

export const findMotif = (id: string) => MOTIFS.find((m) => m.id === id);
export const findShape = (id: string) => SHAPES.find((s) => s.id === id);

/** id produk = "<motif>-<warna>", misalnya "bassamah-sage" */
export const productId = (motif: string, colour: string) => `${motif}-${colour}`;

/** pecah id produk kembali menjadi motif dan warnanya */
export function splitProduct(id: string): { motif: Motif; colour: Colour } | null {
  for (const m of MOTIFS) {
    if (!id.startsWith(`${m.id}-`)) continue;
    const c = m.colours.find((x) => id === productId(m.id, x.id));
    if (c) return { motif: m, colour: c };
  }
  return null;
}

/** bentuk bawaan satu motif: pose yang paling menggambarkan produk itu, lengkap dengan aksesorinya */
export const homeShapeOf = (id: string) => splitProduct(id)?.motif.shape ?? DEFAULT_MOTIF.shape;

/** Pose tiap produk di katalog. Warna pertama memakai pose bawaan motifnya, warna berikutnya bergeser
 *  satu pose, supaya satu motif tidak tampil sebagai enam kartu yang serupa. */
export function poseOf(id: string) {
  const found = splitProduct(id);
  if (!found) return DEFAULT_MOTIF.shape;
  const home = Math.max(0, SHAPES.findIndex((s) => s.id === found.motif.shape));
  const nth = found.motif.colours.indexOf(found.colour);
  return SHAPES[(home + nth) % SHAPES.length].id;
}

/** berkas tekstur satu warna: /textures/motif/<motif>-<warna>-<bagian>.webp */
export const texturePath = (id: string, part: Part) => `/textures/motif/${id}-${part}.webp`;

/** topeng alfa tepi bergelombang satu bentuk */
export const shapeMaskPath = (shape: string) => `/textures/motif/shape-${shape}.webp`;
