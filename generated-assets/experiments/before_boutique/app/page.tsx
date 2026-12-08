/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages */
import HeroStory from "@/components/HeroStory";
import { PRODUCTS } from "@/lib/products";

// komposisi "tinggi besar + dua kecil"; memakai sudut "samping" supaya tidak ada gambar yang tampil dua kali
const FEATURED = [
  { id: "pita-abu", span: "span-6" },
  { id: "border-taupe", span: "span-3" },
  { id: "maroon", span: "span-3" },
];

export default function Home() {
  return (
    <>
      <HeroStory />

      <section className="section" id="koleksi" aria-labelledby="koleksi-h">
        <div className="wrap">
          <div className="section-head section-head--row">
            <div><h2 id="koleksi-h">Pilihan mukena</h2></div>
            <a className="link" href="/produk">Lihat semua mukena</a>
          </div>
          <div className="grid">
            {FEATURED.map(({ id, span }) => {
              const p = PRODUCTS.find((x) => x.id === id)!;
              return (
                <a key={id} className={`tile featured ${span}`} href={`/produk/${id}`}>
                  <div className="tile__media">
                    <img src={`/stills/${id}-samping.webp`} alt={`Mukena ${p.name}, tampak samping`} width={900} height={1200} loading="lazy" />
                  </div>
                  <div className="tile__head"><h3>Mukena {p.name}</h3></div>
                  <p>{p.tagline}</p>
                </a>
              );
            })}
          </div>
        </div>
      </section>
    </>
  );
}
