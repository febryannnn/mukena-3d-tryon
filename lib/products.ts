// Data katalog. id harus sama dengan id kain di public/textures/variants.json, kecuali produk yang punya
// model sendiri (OWN_MODEL di lib/mukena.ts).
// Nama dan deskripsi di bawah hanya menggambarkan tampilan model 3D; ganti dengan data asli toko
// (nama produk, bahan, ukuran, harga) bila sudah ada.

export type Product = {
  id: string;
  name: string;
  series: "Lace & Embroidery" | "Prints" | "Solids";
  finish: "Satin" | "Cotton";
  swatch: string;
  tagline: string;
  details: string[];
};

const solid = (id: string, name: string, swatch: string, colour: string): Product => ({
  id,
  name,
  series: "Solids",
  finish: "Cotton",
  swatch,
  tagline: `A calm ${colour}, edged with ivory lace.`,
  details: ["Matching telekung and skirt", "Scalloped lace at the hem", "Two fine bands above the lace"],
});

export const PRODUCTS: Product[] = [
  {
    id: "renda-sage", name: "Sage Lace", series: "Lace & Embroidery", finish: "Satin",
    swatch: "linear-gradient(135deg, #b9c2c1 50%, #8e9998 50%)",
    tagline: "Sage-grey satin with floral tulle lace from brow to hem.",
    details: ["Lace panel down the front", "Tulle lace on both hems", "Soft satin sheen"],
  },
  {
    id: "batik-sogan", name: "Sogan Batik", series: "Prints", finish: "Cotton",
    swatch: "radial-gradient(circle, #c9a06a 0 18%, #5a2410 22% 62%, #c98a1e 66%)",
    tagline: "Deep sogan brown with sunflowers and a medallion border.",
    details: ["Medallion border on both hems", "Banded front panel with a hanging tie", "Wide cape that opens like wings"],
  },
  {
    id: "bordir-khaki", name: "Khaki Eyelet", series: "Lace & Embroidery", finish: "Satin",
    swatch: "#8e897c",
    tagline: "Softly lustrous khaki with floral eyelet embroidery.",
    details: ["Eyelet embroidery at the hem", "Embroidered front panel", "Matching telekung and skirt"],
  },
  {
    id: "pita-abu", name: "Grey Ribbon", series: "Prints", finish: "Cotton",
    swatch: "radial-gradient(circle, #ffffff 0 26%, #8a90a0 30%)",
    tagline: "Blue-grey, scattered with small white ribbons.",
    details: ["All-over ribbon print", "Scalloped edges and front opening", "Matching pouch"],
  },
  {
    id: "border-taupe", name: "Taupe Blossom", series: "Prints", finish: "Cotton",
    swatch: "linear-gradient(#a2988b 55%, #7c6a6c 55%)",
    tagline: "Plain taupe that blooms into a floral border.",
    details: ["Floral border follows the curve of the hem", "Plain taupe skirt", "No lace, a clean fall"],
  },
  {
    id: "floral-pink", name: "Rose Garden", series: "Prints", finish: "Cotton",
    swatch: "radial-gradient(circle at 35% 35%, #d9709f 0 22%, #f5e6ee 24%)",
    tagline: "Tiny rose-pink flowers on a soft ground.",
    details: ["All-over floral print", "Ivory lace at the hem", "Matching telekung and skirt"],
  },
  {
    id: "floral-ungu", name: "Violet Garden", series: "Prints", finish: "Cotton",
    swatch: "radial-gradient(circle at 35% 35%, #9d8ad1 0 22%, #f7f5fa 24%)",
    tagline: "Dainty violet flowers on white.",
    details: ["All-over floral print", "Ivory lace at the hem", "Matching telekung and skirt"],
  },
  {
    id: "taupe-bunga", name: "Misty Blossom", series: "Prints", finish: "Cotton",
    swatch: "linear-gradient(#968b80 50%, #857074 50%)",
    tagline: "Quiet taupe that gathers into small blossoms below the waist.",
    details: ["Floral print that thickens towards the hem", "Pale inner side on the cape", "Plain taupe skirt"],
  },
  {
    id: "rose-rumbai", name: "Rose Ruffle", series: "Solids", finish: "Satin",
    swatch: "#c8939f",
    tagline: "Dusty rose satin finished with a gathered ruffle.",
    details: ["Pleated ruffle around the hem", "Tie at the back of the hood", "Wide, flowing cape"],
  },
  {
    id: "pita-lavender", name: "Lavender Ribbon", series: "Prints", finish: "Cotton",
    swatch: "radial-gradient(circle, #ffffff 0 26%, #97708f 30%)",
    tagline: "Lavender, scattered with small white ribbons.",
    details: ["All-over ribbon print", "Scalloped edges around face and hem", "Matching telekung and skirt"],
  },
  solid("abu", "Dove Grey", "#b9bbc6", "dove grey"),
  solid("krem", "Ivory Cream", "#ede3cc", "cream"),
  solid("hijau", "Deep Teal", "#1a6b73", "deep teal"),
  solid("navy", "Navy", "#29386b", "navy blue"),
  solid("maroon", "Maroon", "#732433", "maroon"),
];

export const SERIES = ["All", "Lace & Embroidery", "Prints", "Solids"] as const;
export const findProduct = (id: string) => PRODUCTS.find((p) => p.id === id);
