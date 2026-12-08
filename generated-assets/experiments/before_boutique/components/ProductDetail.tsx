"use client";

/* eslint-disable @next/next/no-html-link-for-pages */
import { useState } from "react";
import Arrow from "@/components/Arrow";
import MukenaScene from "@/components/MukenaScene";
import { findProduct, PRODUCTS } from "@/lib/products";
import { SETS, type SetId } from "@/lib/stage";

export default function ProductDetail({ id }: { id: string }) {
  const [current, setCurrent] = useState(id);
  const [setId, setSetId] = useState<SetId>("krem");
  const [perabot, setPerabot] = useState(true);
  const product = findProduct(current) ?? PRODUCTS[0];

  const choose = (next: string) => {
    setCurrent(next);
    window.history.replaceState(null, "", `/produk/${next}`); // alamat ikut berganti tanpa memuat ulang 3D
  };

  return (
    <section className="section pdp" aria-labelledby="pdp-h">
      <div className="wrap grid grid--top">
        <div className="span-4 pdp__info">
          <a className="link" href="/produk">Lihat semua mukena</a>
          <h1 id="pdp-h">{product.name}</h1>
          <p>{product.tagline}</p>
          <div className="swatches" role="group" aria-label="Warna dan motif">
            {PRODUCTS.map((p) => (
              <button key={p.id} type="button" className="swatch" title={p.name} aria-label={p.name} aria-pressed={p.id === current} onClick={() => choose(p.id)}>
                <span style={{ background: p.swatch }} />
              </button>
            ))}
          </div>
          <ul className="rows rows--spec">
            <li><span className="rows__name">Isi</span><span className="rows__value">Telekung dan rok</span></li>
            <li><span className="rows__name">Kain</span><span className="rows__value">Tampilan {product.finish.toLowerCase()}</span></li>
            <li><span className="rows__name">Detail</span><span className="rows__value">{product.details[0]}</span></li>
            <li><span className="rows__name">Harga</span><span className="rows__value">Tanyakan lewat chat</span></li>
          </ul>
          <div className="btn-row">
            <a className="btn btn--secondary" href={`/kontak?produk=${product.id}#tanya`}>Tanyakan warna ini<Arrow /></a>
          </div>
        </div>
        <div className="span-8 viewer">
          <MukenaScene variant={current} setId={setId} perabot={perabot} />
          <div className="viewer__tools" role="group" aria-label="Latar foto">
            {SETS.map((s) => (
              <button key={s.id} type="button" className="chip" aria-pressed={setId === s.id} onClick={() => setSetId(s.id)}>
                <i aria-hidden style={{ background: s.swatch }} />
                {s.label}
              </button>
            ))}
            <button type="button" className="chip" aria-pressed={perabot} onClick={() => setPerabot((v) => !v)}>Perabotan</button>
          </div>
        </div>
      </div>
    </section>
  );
}
