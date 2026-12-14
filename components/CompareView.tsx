"use client";

import Link from "next/link";
import { useState } from "react";
import { useSelection } from "@/components/Selection";
import { formatIdr, infoOf, type Range, type SeriesInfo } from "@/lib/info.config";
import { findProduct, type Product } from "@/lib/products";

const MAX = 3;
const range = (r: Range | undefined, unit: string) => (r ? `${r[0]}–${r[1]} ${unit}` : "–");
const halal = (i?: SeriesInfo) => (i?.halal === "ada" ? "Ada" : i?.halal === "belum" ? "Belum ada" : "–");

const ROWS: { label: string; get: (p: Product, i?: SeriesInfo) => string }[] = [
  { label: "Motif", get: (p) => p.series },
  { label: "Warna", get: (p) => p.name },
  { label: "Kilap kain", get: (p) => (p.finish === "Satin" ? "Satin" : "Katun") },
  { label: "Model", get: (_, i) => i?.model ?? "–" },
  { label: "Bahan", get: (_, i) => i?.fabric ?? "–" },
  { label: "Harga", get: (_, i) => (i?.priceIdr ? formatIdr(i.priceIdr) : "Tanya toko") },
  { label: "Berat badan", get: (_, i) => range(i?.fitBB, "kg") },
  { label: "Tinggi badan", get: (_, i) => range(i?.fitTB, "cm") },
  { label: "Sertifikat halal", get: (_, i) => halal(i) },
];

export default function CompareView() {
  const { ids } = useSelection();
  const [picked, setPicked] = useState<string[] | null>(null);
  const shown = (picked ?? ids).filter((id) => ids.includes(id)).slice(0, MAX);
  const products = shown.map((id) => findProduct(id)).filter((p): p is Product => !!p);
  const toggle = (id: string) => setPicked(shown.includes(id) ? shown.filter((x) => x !== id) : shown.length < MAX ? [...shown, id] : shown);

  if (ids.length < 2) {
    return (
      <div className="compare__empty">
        <h2 className="drawer__title">Pilih minimal dua mukena</h2>
        <p className="muted">Tekan &ldquo;Tambah ke pilihan&rdquo; pada mukena yang kamu suka di katalog, lalu kembali ke sini untuk membandingkannya.</p>
        <Link className="btn btn--dark" href="/produk">Buka koleksi <span aria-hidden="true">→</span></Link>
      </div>
    );
  }

  const samples = products.filter((p) => infoOf(p.motif)?.source === "contoh");
  return (
    <div className="compare">
      <div className="compare__picker" role="group" aria-label="Pilih mukena yang dibandingkan">
        {ids.map((id) => {
          const on = shown.includes(id);
          return (
            <button key={id} type="button" className="chip" aria-pressed={on} disabled={!on && shown.length >= MAX} onClick={() => toggle(id)}>
              {findProduct(id)?.fullName}
            </button>
          );
        })}
        <span className="fineprint">{shown.length} dari {MAX} dipilih</span>
      </div>

      {products.length < 2 ? (
        <p className="muted">Pilih setidaknya dua mukena di atas.</p>
      ) : (
        <>
          <div className="compare__scroll">
            <table className="compare__table">
              <caption className="visually-hidden">Perbandingan {products.map((p) => p.fullName).join(", ")}</caption>
              <thead>
                <tr>
                  <td />
                  {products.map((p) => (
                    <th key={p.id} scope="col">
                      <img src={`/stills/${p.id}-penuh.webp`} alt="" width={300} height={400} />
                      <p className="kicker">{p.series}</p>
                      <Link className="drawer__name" href={`/produk/${p.id}`}>{p.name}</Link>
                      <Link className="link-arrow" href={`/produk/${p.id}`}>Lihat 3D <span aria-hidden="true">↗</span></Link>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROWS.map((r) => {
                  const values = products.map((p) => r.get(p, infoOf(p.motif)));
                  return (
                    <tr key={r.label} className={new Set(values).size > 1 ? "is-diff" : undefined}>
                      <th scope="row">{r.label}</th>
                      {values.map((v, i) => (
                        <td key={products[i].id}>{v}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="fineprint fineprint--left">Baris berlatar emas menunjukkan perbedaan antar mukena. Data dari halaman produk Shopee (14 Des 2026).</p>
          {samples.length > 0 && <p className="fineprint fineprint--left">Data contoh, belum dikonfirmasi toko: {[...new Set(samples.map((p) => p.series))].join(", ")}.</p>}
        </>
      )}
    </div>
  );
}
