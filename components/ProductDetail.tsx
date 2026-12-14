"use client";

import Link from "next/link";
import { useState } from "react";
import MukenaScene from "@/components/MukenaScene";
import ProductInfo from "@/components/ProductInfo";
import { MANNEQUIN_HEIGHT_CM } from "@/lib/info.config";
import { findProduct, PRODUCTS } from "@/lib/products";
import { SETS, type SetId } from "@/lib/stage";

// Halaman produk: panggung foto 3D di kiri, panel keterangan di kanan (gaya yang sama dengan jendela produk di butik).
export default function ProductDetail({ id }: { id: string }) {
  const [current, setCurrent] = useState(id);
  const [pose, setPose] = useState(() => findProduct(id)?.pose ?? PRODUCTS[0].pose);
  const [setId, setSetId] = useState<SetId>("butik");
  const [perabot, setPerabot] = useState(true);
  const [height, setHeight] = useState<number>(MANNEQUIN_HEIGHT_CM);
  const product = findProduct(current) ?? PRODUCTS[0];

  const choose = (next: string) => {
    setCurrent(next);
    window.history.replaceState(null, "", `/produk/${next}`); // alamat ikut berganti tanpa memuat ulang 3D
  };

  return (
    <div className="pdp">
      <div className="pdp__stage">
        <MukenaScene variant={current} pose={pose} setId={setId} perabot={perabot} heightCm={height} />
        <div className="pdp__tools" role="group" aria-label="Backdrop">
          {SETS.map((s) => (
            <button key={s.id} type="button" className="chip" aria-pressed={setId === s.id} onClick={() => setSetId(s.id)}>
              <i aria-hidden style={{ background: s.swatch }} />
              {s.label}
            </button>
          ))}
          <button type="button" className="chip" aria-pressed={perabot} onClick={() => setPerabot((v) => !v)}>Props</button>
        </div>
        <p className="pdp__crumb kicker">
          <Link href="/produk">Collection</Link> / {product.series}
        </p>
      </div>
      <aside className="pdp__panel">
        <ProductInfo id={product.id} onChange={choose} shape={pose} onShape={setPose} height={height} onHeight={setHeight} headingTag="h1" pageLink={false} />
      </aside>
    </div>
  );
}
