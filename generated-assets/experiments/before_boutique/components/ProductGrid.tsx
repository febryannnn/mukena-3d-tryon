"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { PRODUCTS, SERIES } from "@/lib/products";

export default function ProductGrid() {
  const [series, setSeries] = useState<(typeof SERIES)[number]>("Semua");
  const list = PRODUCTS.filter((p) => series === "Semua" || p.series === series);
  return (
    <>
      <div className="filters" role="group" aria-label="Saring koleksi">
        {SERIES.map((s) => (
          <button key={s} type="button" className="chip" aria-pressed={series === s} onClick={() => setSeries(s)}>{s}</button>
        ))}
      </div>
      <div className="grid">
        {list.map((p) => (
          <a key={p.id} className="tile tile--portrait span-3" href={`/produk/${p.id}`}>
            <div className="tile__media">
              <img src={`/stills/${p.id}-penuh.webp`} alt={`Mukena ${p.name}`} width={900} height={1200} loading="lazy" />
            </div>
            <div className="tile__head"><h2 className="t-card">{p.name}</h2></div>
            <p className="tile__facts">{p.series}, tampilan {p.finish.toLowerCase()}</p>
          </a>
        ))}
      </div>
    </>
  );
}
