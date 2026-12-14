"use client";

import Link from "next/link";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { useSelection } from "@/components/Selection";
import { PRODUCTS, SERIES } from "@/lib/products";

// Katalog: tab di atas menyaring per motif (Bassamah, Chandani, dan seterusnya), tiap kartu satu warna.
export default function ProductGrid() {
  const [series, setSeries] = useState<string>("Semua");
  const { has, toggle } = useSelection();
  const list = PRODUCTS.filter((p) => series === "Semua" || p.series === series);
  return (
    <>
      <div className="tabs" role="group" aria-label="Saring koleksi">
        {SERIES.map((s) => (
          <button key={s} type="button" aria-pressed={series === s} onClick={() => setSeries(s)}>
            {s}
            <sup>{s === "Semua" ? PRODUCTS.length : PRODUCTS.filter((p) => p.series === s).length}</sup>
          </button>
        ))}
      </div>
      <ul className="cards">
        {list.map((p, i) => (
          <li key={p.id} className="card">
            <Link className="card__media" href={`/produk/${p.id}`} aria-label={`${p.fullName}, lihat dalam 3D`}>
              <img src={`/stills/${p.id}-penuh.webp`} alt="" width={900} height={1200} loading={i < 4 ? "eager" : "lazy"} />
              <span className="card__view">Lihat 3D ↗</span>
            </Link>
            <div className="card__body">
              <div>
                <p className="kicker">{p.series} · {p.finish === "Satin" ? "Satin" : "Katun"}</p>
                <h2 className="card__name"><Link href={`/produk/${p.id}`}>{p.name}</Link></h2>
              </div>
              <button type="button" className="card__add" aria-pressed={has(p.id)} aria-label={has(p.id) ? `Hapus ${p.fullName} dari pilihan` : `Tambahkan ${p.fullName} ke pilihan`} onClick={() => toggle(p.id)}>
                {has(p.id) ? "✓" : "+"}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
