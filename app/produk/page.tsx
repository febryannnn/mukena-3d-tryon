import Link from "next/link";
import type { Metadata } from "next";
import ProductGrid from "@/components/ProductGrid";
import { MOTIFS } from "@/lib/motifs";
import { PRODUCTS } from "@/lib/products";

const NAMES = MOTIFS.map((m) => m.label).join(", ");

export const metadata: Metadata = {
  title: "Koleksi",
  description: `${PRODUCTS.length} mukena Nayyara: ${NAMES}, masing-masing dalam ${MOTIFS[0].colours.length} warna.`,
};

export default function ProductsPage() {
  return (
    <div className="page">
      <header className="page-head">
        <p className="kicker">Koleksi № 01</p>
        <h1>Lima motif, setiap warna.</h1>
        <p className="page-head__lede">Telekung selutut dan rok panjang. Pilih motif, lalu buka untuk memutarnya dalam 3D dan mencoba warnanya, atau tandai beberapa dan tanyakan sekaligus.</p>
      </header>
      <ProductGrid />
      <Link className="band" href="/">
        <img src="/stills/bassamah-original-wajah.webp" alt="" width={1200} height={1200} loading="lazy" />
        <span className="band__text">
          <span className="kicker">Butik</span>
          <span className="band__title">Masuk dan lihat koleksi di siang hari, senja, atau setelah gelap.</span>
          <span className="link-arrow">Masuk ke butik <span aria-hidden="true">→</span></span>
        </span>
      </Link>
    </div>
  );
}
