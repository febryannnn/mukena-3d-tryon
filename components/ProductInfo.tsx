"use client";

import Link from "next/link";
import { useSelection } from "@/components/Selection";
import { SHAPES } from "@/lib/motifs";
import { fitFor, formatIdr, HEIGHT_OPTIONS, infoOf, SHOP } from "@/lib/info.config";
import { coloursOf, findProduct, PRODUCTS } from "@/lib/products";

// Isi panel produk (dipakai di jendela produk butik dan halaman produk): nama, warna, tombol pilihan, rincian.
// Bulatan warna hanya berisi warna dari motif yang sedang dibuka, jadi berpindah warna tidak mengganti motif.
export default function ProductInfo({ id, onChange, shape, onShape, height, onHeight, headingTag = "h2", pageLink = true }: { id: string; onChange: (id: string) => void; shape?: string; onShape?: (shape: string) => void; height?: number; onHeight?: (cm: number) => void; headingTag?: "h1" | "h2"; pageLink?: boolean }) {
  const p = findProduct(id) ?? PRODUCTS[0];
  const colours = coloursOf(p.id);
  const { has, toggle, setOpen } = useSelection();
  const chosen = has(p.id);
  const Heading = headingTag;
  const info = infoOf(p.motif);
  const fit = height === undefined ? "unknown" : fitFor(info, height);
  const sample = info?.source === "contoh";

  return (
    <div className="info">
      <p className="kicker">{p.series}</p>
      <Heading className="info__name">{p.name}</Heading>
      <p className="info__sub">Mukena dua potong · kilap {p.finish === "Satin" ? "satin" : "katun"}</p>
      <p className="info__price">{info?.priceIdr ? formatIdr(info.priceIdr) : "Tanya toko"}</p>
      {info?.priceIdr && <p className="fineprint fineprint--left">Harga sesuai Shopee (14 Des 2026), bisa berubah.</p>}
      <p className="info__lede">{p.tagline}</p>

      <div className="info__row">
        <span className="info__label">Warna</span>
        <span className="info__value">{p.name}</span>
      </div>
      <div className="swatches" role="group" aria-label={`Warna ${p.series}`}>
        {colours.map((x) => (
          <button key={x.id} type="button" className="swatch" title={x.name} aria-label={x.name} aria-pressed={x.id === p.id} onClick={() => onChange(x.id)}>
            <span style={{ background: x.swatch }} />
          </button>
        ))}
      </div>

      {onShape && (
        <>
          <div className="info__row">
            <span className="info__label">Pose</span>
            <span className="info__value">{SHAPES.find((x) => x.id === shape)?.label}</span>
          </div>
          <div className="poses" role="group" aria-label="Pose">
            {SHAPES.map((x) => (
              <button key={x.id} type="button" className="chip" aria-pressed={x.id === shape} onClick={() => onShape(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
        </>
      )}

      {onHeight && height !== undefined && (
        <>
          <div className="info__row">
            <span className="info__label">Tinggi manekin</span>
            <span className="info__value">{height} cm</span>
          </div>
          <div className="poses" role="group" aria-label="Tinggi manekin">
            {HEIGHT_OPTIONS.map((h) => (
              <button key={h} type="button" className="chip" aria-pressed={h === height} onClick={() => onHeight(h)}>
                {h} cm
              </button>
            ))}
          </div>
          <p className="fineprint fineprint--left" role="status">
            {fit === "fits" && info?.fitTB && `Sesuai rentang tinggi badan seri ini (${info.fitTB[0]}–${info.fitTB[1]} cm).`}
            {fit === "outside" && info?.fitTB && `Di luar rentang seri ini (${info.fitTB[0]}–${info.fitTB[1]} cm), kemungkinan kurang pas.`}
            {fit === "unknown" && "Rentang tinggi badan seri ini belum tersedia."}
          </p>
        </>
      )}

      <button type="button" className="btn btn--dark btn--block info__cta" aria-pressed={chosen} onClick={() => (chosen ? setOpen(true) : toggle(p.id))}>
        {chosen ? "Ada di pilihanmu · lihat" : "Tambah ke pilihan"}
        <span aria-hidden="true">{chosen ? "✓" : "+"}</span>
      </button>
      <p className="fineprint">Pilihanmu dikirim sebagai pertanyaan, bukan pesanan.</p>

      <details className="acc" open>
        <summary>Detail</summary>
        <ul>
          <li>Telekung selutut dan rok panjang</li>
          {p.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </details>
      {info && (
        <details className="acc">
          <summary>Ukuran &amp; kecocokan</summary>
          <ul>
            <li>{info.model}{info.fabric ? ` · ${info.fabric}` : ""}</li>
            {info.measurements?.map((m) => (
              <li key={m}>{m}</li>
            ))}
            {info.fitBB && <li>Berat badan sekitar {info.fitBB[0]}–{info.fitBB[1]} kg</li>}
            {info.fitTB && <li>Tinggi badan sekitar {info.fitTB[0]}–{info.fitTB[1]} cm</li>}
            {info.note && <li>{info.note}</li>}
            <li className="acc__source">{sample ? "Data contoh, belum dikonfirmasi toko." : "Dari keterangan produk di Shopee."}</li>
          </ul>
        </details>
      )}
      {info && (
        <details className="acc">
          <summary>Bahan &amp; perawatan</summary>
          <ul>
            <li>{SHOP.qualities.join(" · ")}</li>
            {info.features.map((x) => (
              <li key={x}>{x}</li>
            ))}
            {SHOP.care.map((x) => (
              <li key={x}>{x}</li>
            ))}
            <li>{SHOP.colourNote}</li>
          </ul>
        </details>
      )}
      <details className="acc">
        <summary>Cara memesan</summary>
        <ol>
          <li>Tambahkan mukena yang kamu suka ke pilihan.</li>
          <li>Kirim dari halaman Kontak, lalu kami cek stok dan ukurannya.</li>
          <li>Bayar dan kirim lewat mukena.nayyara di Shopee.</li>
          <li>Masih ragu? Lihat <Link href="/kontak#faq">pertanyaan umum</Link>.</li>
        </ol>
      </details>
      {pageLink && (
        <Link className="link-arrow" href={`/produk/${p.id}`}>
          Lihat halaman produk <span aria-hidden="true">↗</span>
        </Link>
      )}
    </div>
  );
}
