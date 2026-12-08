import type { Metadata } from "next";
import ProductGrid from "@/components/ProductGrid";

export const metadata: Metadata = { title: "Katalog 11 mukena", description: "Sebelas warna dan motif mukena Nayyara: renda dan bordir, motif, dan polos." };

export default function ProductsPage() {
  return (
    <section className="section" style={{ "--h": 2 } as React.CSSProperties} aria-labelledby="katalog-h">
      <div className="wrap">
        <div className="section-head">
          <h1 id="katalog-h">Katalog 11 mukena</h1>
          <p>Pilih satu untuk memutarnya dalam 3D.</p>
        </div>
        <ProductGrid />
      </div>
    </section>
  );
}
