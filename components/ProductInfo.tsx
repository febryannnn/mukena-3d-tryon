"use client";

import Link from "next/link";
import { useSelection } from "@/components/Selection";
import { SHAPES } from "@/lib/motifs";
import { coloursOf, findProduct, PRODUCTS } from "@/lib/products";

// Isi panel produk (dipakai di jendela produk butik dan halaman produk): nama, warna, tombol pilihan, rincian.
// Bulatan warna hanya berisi warna dari motif yang sedang dibuka, jadi berpindah warna tidak mengganti motif.
export default function ProductInfo({ id, onChange, shape, onShape, headingTag = "h2", pageLink = true }: { id: string; onChange: (id: string) => void; shape?: string; onShape?: (shape: string) => void; headingTag?: "h1" | "h2"; pageLink?: boolean }) {
  const p = findProduct(id) ?? PRODUCTS[0];
  const colours = coloursOf(p.id);
  const { has, toggle, setOpen } = useSelection();
  const chosen = has(p.id);
  const Heading = headingTag;

  return (
    <div className="info">
      <p className="kicker">{p.series}</p>
      <Heading className="info__name">{p.name}</Heading>
      <p className="info__sub">Two-piece mukena · {p.finish.toLowerCase()} finish</p>
      <p className="info__price">Price on request</p>
      <p className="info__lede">{p.tagline}</p>

      <div className="info__row">
        <span className="info__label">Colour</span>
        <span className="info__value">{p.name}</span>
      </div>
      <div className="swatches" role="group" aria-label={`${p.series} colours`}>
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
          <div className="poses" role="group" aria-label="Poses">
            {SHAPES.map((x) => (
              <button key={x.id} type="button" className="chip" aria-pressed={x.id === shape} onClick={() => onShape(x.id)}>
                {x.label}
              </button>
            ))}
          </div>
        </>
      )}

      <button type="button" className="btn btn--dark btn--block info__cta" aria-pressed={chosen} onClick={() => (chosen ? setOpen(true) : toggle(p.id))}>
        {chosen ? "In your selection · view" : "Add to selection"}
        <span aria-hidden="true">{chosen ? "✓" : "+"}</span>
      </button>
      <p className="fineprint">Your selection is sent as an enquiry, not an order.</p>

      <details className="acc" open>
        <summary>Details</summary>
        <ul>
          <li>Knee-length telekung and full-length skirt</li>
          {p.details.map((d) => (
            <li key={d}>{d}</li>
          ))}
        </ul>
      </details>
      <details className="acc">
        <summary>How to order</summary>
        <ol>
          <li>Add the pieces you like to your selection.</li>
          <li>Send it from the Contact page and we’ll check stock and size.</li>
          <li>Pay and ship through mukena.nayyara on Shopee.</li>
        </ol>
      </details>
      {pageLink && (
        <Link className="link-arrow" href={`/produk/${p.id}`}>
          View product page <span aria-hidden="true">↗</span>
        </Link>
      )}
    </div>
  );
}
