import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import type { Metadata } from "next";
import ProductGrid from "@/components/ProductGrid";
import { MOTIFS } from "@/lib/motifs";
import { PRODUCTS } from "@/lib/products";

const NAMES = MOTIFS.map((m) => m.label).join(", ");

export const metadata: Metadata = {
  title: "Collection",
  description: `${PRODUCTS.length} Nayyara mukena: ${NAMES}, each in ${MOTIFS[0].colours.length} colours.`,
};

export default function ProductsPage() {
  return (
    <div className="page">
      <header className="page-head">
        <p className="kicker">Collection № 01</p>
        <h1>Five prints, every colour.</h1>
        <p className="page-head__lede">A knee-length telekung and full-length skirt. Pick a print, then open it to turn it in 3D and try its colours, or mark several and ask about them together.</p>
      </header>
      <ProductGrid />
      <Link className="band" href="/">
        <img src="/stills/bassamah-original-wajah.webp" alt="" width={1200} height={1200} loading="lazy" />
        <span className="band__text">
          <span className="kicker">The boutique</span>
          <span className="band__title">Step inside and see the collection by day, at sunset or after dark.</span>
          <span className="link-arrow">Enter the boutique <span aria-hidden="true">→</span></span>
        </span>
      </Link>
    </div>
  );
}
